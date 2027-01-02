import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { ThemeProvider } from "./components/ThemeContext";
import { SpatialShell } from "./components/SpatialShell";
import { Dashboard } from "./components/Dashboard";
import { Tasks } from "./components/TasksPage";
import { CalendarPage } from "./components/CalendarPage";
import { TaskModal, TaskDetailModal, PomodoroModal } from "./components/Modals";
import { AuthScreen } from "./components/AuthScreen";
import {
  getLocalToday,
  extractDateStr,
  getTaskId,
  isDailyTask,
  isDailyCompletedOn,
  isDailyActiveOn,
  isTaskVisibleOnTasksPage,
  isIncludedInDailyProgress,
  isTaskCompletedForDate,
  buildDailyTogglePatch,
  msUntilNextMidnight,
  diffDays,
  buildTaskNotePatch,
} from "./dailyTaskUtils";

const POMODORO_DURATIONS = { work: 25 * 60, break: 5 * 60 };

function AppContent() {
  const [page, setPage] = useState("dashboard");
  const [tasks, setTasks] = useState([]);
  const tasksRef = useRef([]);
  const [currentDate, setCurrentDate] = useState(() => getLocalToday());
  const [showAddModal, setShowAddModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [detailTaskState, setDetailTaskState] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
  const wasDesktopRef = useRef(window.innerWidth > 768);
  const [showPomodoro, setShowPomodoro] = useState(false);
  const [pomodoroSettings, setPomodoroSettings] = useState(POMODORO_DURATIONS);
  const [notifications, setNotifications] = useState([]);
  const [filter, setFilter] = useState({
    priority: "all",
    subject: "all",
    status: "all",
  });

  const [token, setToken] = useState(sessionStorage.getItem("token") || "");
  const [user, setUser] = useState(
    sessionStorage.getItem("user") ? JSON.parse(sessionStorage.getItem("user")) : null
  );
  const [authView, setAuthView] = useState("login");

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/dashboard`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });
        if (!res.ok) throw new Error("Failed to fetch dashboard");
        const data = await res.json();
        const loadedTasks = data.tasks || [];
        tasksRef.current = loadedTasks;
        setTasks(loadedTasks);
        const ps = data.pomodoroSettings;
        if (ps && typeof ps.workDuration === "number" && typeof ps.breakDuration === "number") {
          setPomodoroSettings({
            work: Math.min(180 * 60, Math.max(60, Math.round(ps.workDuration))),
            break: Math.min(60 * 60, Math.max(60, Math.round(ps.breakDuration))),
          });
        }
      } catch (e) {
        console.error("Could not load tasks from server", e);
        tasksRef.current = [];
        setTasks([]);
      }
    };
    load();
  }, [token, API_URL]);

  // Auto-adapt sidebar when resizing or zooming across the 768px mobile breakpoint
  useEffect(() => {
    const onResize = () => {
      const isDesktop = window.innerWidth > 768;
      if (isDesktop !== wasDesktopRef.current) {
        wasDesktopRef.current = isDesktop;
        setSidebarOpen(isDesktop);
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Automatically refresh currentDate right after local midnight (12:00 AM)
  useEffect(() => {
    let midnightTimer = null;
    const syncDate = () => {
      const nextDate = getLocalToday();
      setCurrentDate((prev) => (prev === nextDate ? prev : nextDate));
    };
    const scheduleMidnightTick = () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      midnightTimer = setTimeout(() => {
        syncDate();
        scheduleMidnightTick();
      }, msUntilNextMidnight());
    };
    scheduleMidnightTick();
    const intervalId = setInterval(syncDate, 60000);
    const onVisibility = () => {
      if (document.visibilityState === "visible") syncDate();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("focus", syncDate);
    return () => {
      if (midnightTimer) clearTimeout(midnightTimer);
      clearInterval(intervalId);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("focus", syncDate);
    };
  }, []);

  useEffect(() => {
    const urgent = tasks.filter((t) => {
      if (!isTaskVisibleOnTasksPage(t)) return false;
      if (isDailyTask(t)) {
        return isDailyActiveOn(t, currentDate) && !isDailyCompletedOn(t, currentDate);
      }
      if (t.completed) return false;
      const due = extractDateStr(t.deadline);
      if (!due) return false;
      const d = diffDays(currentDate, due);
      return d <= 1 && d >= 0;
    });
    setNotifications(
      urgent.map((t) => {
        if (isDailyTask(t)) {
          return {
            id: getTaskId(t),
            msg: `"${t.title.slice(0, 28)}${t.title.length > 28 ? "…" : ""}" due today (daily)!`,
          };
        }
        const due = extractDateStr(t.deadline);
        const isDueToday = due === currentDate;
        return {
          id: getTaskId(t),
          msg: `"${t.title.slice(0, 28)}${t.title.length > 28 ? "…" : ""}" due ${
            isDueToday ? "today" : "tomorrow"
          }!`,
        };
      })
    );
  }, [tasks, currentDate]);

  const syncDashboard = async (updatedTasks, updatedSettings = pomodoroSettings) => {
    if (!token) return;
    try {
      const res = await fetch(`${API_URL}/dashboard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          tasks: updatedTasks,
          pomodoroSettings: {
            workDuration: updatedSettings.work,
            breakDuration: updatedSettings.break,
          },
        }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.msg || "Failed to sync dashboard");
      }
    } catch (e) {
      console.error("Failed to sync dashboard to server", e);
    }
  };

  const updatePomodoroSettings = async (nextSettings) => {
    setPomodoroSettings(nextSettings);
    await syncDashboard(tasks, nextSettings);
  };

  const addTask = async (t) => {
    const local = {
      ...t,
      id: Date.now().toString(),
      completed: false,
      note: "",
      dailyNotes: t.isDaily ? {} : undefined,
      completedDates: t.isDaily ? [] : undefined,
      dismissed: false,
      createdAt: Date.now(),
    };
    const updated = [local, ...tasksRef.current];
    tasksRef.current = updated;
    setTasks(updated);
    await syncDashboard(updated);
    return local;
  };

  const updateTask = async (id, u) => {
    const targetId = String(id || "");
    const updated = tasksRef.current.map((t) =>
      getTaskId(t) === targetId ? { ...t, ...u } : t
    );
    tasksRef.current = updated;
    setTasks(updated);
    await syncDashboard(updated);
  };

  const deleteTask = async (id) => {
    const targetId = String(id || "");
    const updated = tasksRef.current.filter((t) => getTaskId(t) !== targetId);
    tasksRef.current = updated;
    setTasks(updated);
    setDetailTaskState((prev) => (prev && prev.id === targetId ? null : prev));
    await syncDashboard(updated);
  };

  const toggleTask = async (id, dateStr = currentDate, options = {}) => {
    const targetId = String(id || "");
    const t = tasksRef.current.find((x) => getTaskId(x) === targetId);
    if (!t) return;
    let isNowCompleted = false;
    if (isDailyTask(t)) {
      const patch = buildDailyTogglePatch(t, dateStr, currentDate);
      isNowCompleted = !isDailyCompletedOn(t, dateStr);
      await updateTask(targetId, patch);
    } else {
      isNowCompleted = !t.completed;
      await updateTask(targetId, {
        completed: isNowCompleted,
        completedAt: isNowCompleted ? new Date().toISOString() : null,
      });
    }
    if (options.openNote) {
      setDetailTaskState({
        id: targetId,
        focusDate: dateStr,
        notePrompt: isNowCompleted ? "completed" : "incomplete",
        openSeq: Date.now(),
      });
    }
  };

  const saveTaskNote = async (id, dateStr, noteText) => {
    const targetId = String(id || "");
    const t = tasksRef.current.find((x) => getTaskId(x) === targetId);
    if (!t) return;
    const patch = buildTaskNotePatch(t, dateStr, noteText);
    await updateTask(targetId, patch);
  };

  const toggleDismissDailyTask = async (id) => {
    const targetId = String(id || "");
    const t = tasksRef.current.find((x) => getTaskId(x) === targetId);
    if (!t || !isDailyTask(t)) return;
    const nextDismissed = !t.dismissed;
    await updateTask(targetId, {
      dismissed: nextDismissed,
      dismissedAt: nextDismissed ? currentDate : undefined,
    });
  };

  const openTaskDetail = useCallback(
    (task, focusDate) => {
      const id = getTaskId(task);
      if (!id) return;
      setDetailTaskState({
        id,
        focusDate: focusDate || currentDate,
        openSeq: Date.now(),
      });
    },
    [currentDate]
  );

  const activeDetailTask = useMemo(() => {
    if (!detailTaskState) return null;
    return tasks.find((t) => getTaskId(t) === detailTaskState.id) || null;
  }, [detailTaskState, tasks]);

  const existingSubjects = useMemo(() => {
    return Array.from(
      new Set(
        tasks
          .filter(isTaskVisibleOnTasksPage)
          .map((t) => (typeof t.subject === "string" ? t.subject.trim() : ""))
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  }, [tasks]);

  const { pendingCount, dailyTasks, dailyDone } = useMemo(() => {
    const visible = tasks.filter(isTaskVisibleOnTasksPage);
    const done = visible.filter((t) => isTaskCompletedForDate(t, currentDate)).length;
    const dTasks = visible.filter((t) => isIncludedInDailyProgress(t, currentDate));
    const dDone = dTasks.filter((t) => isTaskCompletedForDate(t, currentDate)).length;
    return {
      pendingCount: visible.length - done,
      dailyTasks: dTasks,
      dailyDone: dDone,
    };
  }, [tasks, currentDate]);

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    setToken("");
    setUser(null);
    tasksRef.current = [];
    setTasks([]);
    setDetailTaskState(null);
    setPomodoroSettings(POMODORO_DURATIONS);
  };

  return (
    <div style={{ minWidth: 0, width: "100%" }}>
      {!token ? (
        <AuthScreen
          API_URL={API_URL}
          authView={authView}
          setAuthView={setAuthView}
          onLogin={(nextToken, nextUser) => {
            sessionStorage.setItem("token", nextToken);
            sessionStorage.setItem("user", JSON.stringify(nextUser));
            setToken(nextToken);
            setUser(nextUser);
          }}
        />
      ) : (
        <SpatialShell
          page={page}
          setPage={setPage}
          currentDate={currentDate}
          pendingCount={pendingCount}
          dailyTasks={dailyTasks}
          dailyDone={dailyDone}
          tasks={tasks}
          onOpenTask={openTaskDetail}
          setFilter={setFilter}
          onAddTask={() => setShowAddModal(true)}
          onOpenPomodoro={() => setShowPomodoro(true)}
          notifications={notifications}
          setNotifications={setNotifications}
          user={user}
          onLogout={handleLogout}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        >
          {page === "dashboard" && (
            <Dashboard
              tasks={tasks}
              currentDate={currentDate}
              setPage={setPage}
              onOpenTask={openTaskDetail}
              setShowPomodoro={setShowPomodoro}
              setFilter={setFilter}
              setShowAddModal={setShowAddModal}
            />
          )}
          {page === "tasks" && (
            <Tasks
              tasks={tasks}
              currentDate={currentDate}
              filter={filter}
              setFilter={setFilter}
              toggleTask={toggleTask}
              deleteTask={deleteTask}
              setEditTask={setEditTask}
              setShowAddModal={setShowAddModal}
              onOpenTask={openTaskDetail}
            />
          )}
          {page === "calendar" && (
            <CalendarPage
              tasks={tasks}
              currentDate={currentDate}
              onOpenTask={openTaskDetail}
            />
          )}
        </SpatialShell>
      )}

      {(showAddModal || editTask) && token && (
        <TaskModal
          task={editTask}
          currentDate={currentDate}
          existingSubjects={existingSubjects}
          onClose={() => {
            setShowAddModal(false);
            setEditTask(null);
          }}
          onSave={(t) => {
            editTask ? updateTask(getTaskId(editTask), t) : addTask(t);
            setShowAddModal(false);
            setEditTask(null);
          }}
        />
      )}

      {activeDetailTask && token && (
        <TaskDetailModal
          key={`${getTaskId(activeDetailTask)}:${detailTaskState?.focusDate || currentDate}:${
            detailTaskState?.openSeq || 0
          }`}
          task={activeDetailTask}
          focusDate={detailTaskState?.focusDate || currentDate}
          currentDate={currentDate}
          notePrompt={detailTaskState?.notePrompt || null}
          onClose={() => setDetailTaskState(null)}
          onToggleComplete={(dateStr) => toggleTask(getTaskId(activeDetailTask), dateStr)}
          onSaveNote={(dateStr, noteText) =>
            saveTaskNote(getTaskId(activeDetailTask), dateStr, noteText)
          }
          onToggleDismiss={() => toggleDismissDailyTask(getTaskId(activeDetailTask))}
          onEdit={() => {
            setEditTask(activeDetailTask);
            setShowAddModal(true);
            setDetailTaskState(null);
          }}
        />
      )}

      {showPomodoro && token && (
        <PomodoroModal
          durations={pomodoroSettings}
          onSaveDurations={updatePomodoroSettings}
          onClose={() => setShowPomodoro(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
