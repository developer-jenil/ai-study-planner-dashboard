import { useState, useEffect, useRef, useMemo, useCallback, memo, createContext, useContext } from "react";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  CartesianGrid,
} from "recharts";
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Bell,
  Plus,
  Trash2,
  Edit3,
  X,
  Clock,
  Timer,
  Brain,
  Target,
  ChevronLeft,
  ChevronRight,
  Check,
  BookOpen,
  TrendingUp,
  AlertCircle,
  Zap,
  Flame,
  Award,
  Sun,
  Leaf,
  Sunset,
  Terminal,
} from "lucide-react";
import {
  THEMES,
  THEME_ORDER,
  DEFAULT_THEME_ID,
  THEME_STORAGE_KEY,
  getNextThemeId,
} from "./themes";

// ─── Constants ───────────────────────────────────────────────────────────────
const PRIORITIES = ["low", "medium", "high"];
const SUBJECTS = [
  "Math",
  "Science",
  "English",
  "History",
  "Programming",
  "Programming Revision",
  "Art",
  "Other",
];
const POMODORO_DURATIONS = { work: 25 * 60, break: 5 * 60 };

const ThemeContext = createContext(null);
const useTheme = () => useContext(ThemeContext);

const getGlass = (theme) => ({
  background: theme.glassBg,
  border: `1px solid ${theme.border}`,
  boxShadow: theme.glassCardShadow,
});

const THEME_ICONS = {
  sunset: Sunset,
  emerald: Leaf,
  lime: Terminal,
  ivory: Sun,
};

function ThemeSwitcher({ compact = false }) {
  const { theme, cycleTheme } = useTheme();
  const nextTheme = THEMES[getNextThemeId(theme.id)];
  const Icon = THEME_ICONS[theme.id] || Sunset;

  return (
    <button
      type="button"
      onClick={cycleTheme}
      className="theme-switcher-btn"
      title={`Theme: ${theme.fullName} — click to switch to ${nextTheme.fullName}`}
      aria-label={`Switch theme from ${theme.fullName} to ${nextTheme.fullName}`}
      style={{
        height: 40,
        padding: compact ? "0 11px" : "0 13px",
        borderRadius: 10,
        border: `1px solid ${theme.borderStrong}`,
        background: theme.surfaceSoft,
        color: theme.text,
        cursor: "pointer",
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontSize: 13,
        fontWeight: 600,
        flexShrink: 0,
        whiteSpace: "nowrap",
      }}
    >
      <span
        aria-hidden="true"
        style={{
          width: 12,
          height: 12,
          borderRadius: "50%",
          background: theme.logoGrad,
          boxShadow: `0 0 0 2px ${theme.border}`,
          flexShrink: 0,
        }}
      />
      <Icon size={16} color={theme.primarySoft} style={{ flexShrink: 0 }} />
      {!compact && <span className="theme-label">{theme.label}</span>}
    </button>
  );
}

const today = () => new Date().toISOString().split("T")[0];
const daysFromNow = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return d.toISOString().split("T")[0];
};

const DEFAULT_TASKS = [
  {
    id: "1",
    title: "Complete Calculus Assignment",
    priority: "high",
    deadline: daysFromNow(1),
    subject: "Math",
    completed: false,
    createdAt: Date.now() - 50000,
  },
  {
    id: "2",
    title: "Read Chapter 5 – Organic Chemistry",
    priority: "medium",
    deadline: daysFromNow(2),
    subject: "Science",
    completed: false,
    createdAt: Date.now() - 80000,
  },
  {
    id: "3",
    title: "Essay Draft – Shakespeare",
    priority: "high",
    deadline: daysFromNow(3),
    subject: "English",
    completed: false,
    createdAt: Date.now() - 100000,
  },
  {
    id: "4",
    title: "Practice Binary Search Trees",
    priority: "medium",
    deadline: daysFromNow(5),
    subject: "Programming",
    completed: true,
    createdAt: Date.now() - 200000,
  },
  {
    id: "5",
    title: "History Quiz Preparation",
    priority: "low",
    deadline: daysFromNow(7),
    subject: "History",
    completed: false,
    createdAt: Date.now() - 30000,
  },
  {
    id: "6",
    title: "Art Portfolio Sketches",
    priority: "low",
    deadline: daysFromNow(10),
    subject: "Art",
    completed: true,
    createdAt: Date.now() - 400000,
  },
];

// ─── AI Study Plan Logic ─────────────────────────────────────────────────────
function generateStudyPlan(tasks) {
  const score = (t) => {
    const priorityW = { high: 30, medium: 20, low: 10 }[t.priority];
    const daysLeft = Math.ceil((new Date(t.deadline) - new Date()) / 86400000);
    return priorityW - Math.max(daysLeft, 0) * 2;
  };
  return tasks
    .filter((t) => !t.completed)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3)
    .map((t) => ({
      ...t,
      suggestedHours:
        t.priority === "high" ? 2 : t.priority === "medium" ? 1.5 : 1,
      daysLeft: Math.ceil((new Date(t.deadline) - new Date()) / 86400000),
    }));
}

// ─── Root App ────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dashboard");
  const [tasks, setTasks] = useState([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editTask, setEditTask] = useState(null);
  const [sidebarOpen, setSidebarOpen] = useState(window.innerWidth > 768);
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
  const [themeId, setThemeId] = useState(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved && THEME_ORDER.includes(saved)) return saved;
    } catch {
      // ignore storage errors
    }
    return DEFAULT_THEME_ID;
  });
  const theme = THEMES[themeId] || THEMES[DEFAULT_THEME_ID];
  const glass = useMemo(() => getGlass(theme), [theme]);
  const cycleTheme = useCallback(() => setThemeId((prev) => getNextThemeId(prev)), []);
  const themeContextValue = useMemo(
    () => ({ theme, glass, cycleTheme }),
    [theme, glass, cycleTheme]
  );

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme.id);
    document.documentElement.style.colorScheme = theme.mode;
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme.id);
    } catch {
      // ignore storage errors
    }
  }, [theme.id, theme.mode]);

  const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

  useEffect(() => {
    if (!token) return;
    const load = async () => {
      try {
        const res = await fetch(`${API_URL}/dashboard`, {
          headers: {
            "Authorization": `Bearer ${token}`
          }
        });
        if (!res.ok) throw new Error("Failed to fetch dashboard");
        const data = await res.json();
        setTasks(data.tasks || []);
        const ps = data.pomodoroSettings;
        if (ps && typeof ps.workDuration === "number" && typeof ps.breakDuration === "number") {
          setPomodoroSettings({
            work: Math.min(180 * 60, Math.max(60, Math.round(ps.workDuration))),
            break: Math.min(60 * 60, Math.max(60, Math.round(ps.breakDuration))),
          });
        }
      } catch (e) {
        console.error("Could not load tasks from server", e);
        setTasks([]);
      }
    };
    load();
  }, [token]);

  useEffect(() => {
    const urgent = tasks.filter((t) => {
      if (t.completed) return false;
      const d = Math.ceil((new Date(t.deadline) - new Date()) / 86400000);
      return d <= 1 && d >= 0;
    });
    setNotifications(
      urgent.map((t) => ({
        id: t.id || t._id,
        msg: `"${t.title.slice(0, 28)}…" due ${
          new Date(t.deadline).toDateString() === new Date().toDateString()
            ? "today"
            : "tomorrow"
        }!`,
      }))
    );
  }, [tasks]);

  const syncDashboard = async (updatedTasks, updatedSettings = pomodoroSettings) => {
    if (!token) return;
    try {
      await fetch(`${API_URL}/dashboard`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          tasks: updatedTasks,
          pomodoroSettings: {
            workDuration: updatedSettings.work,
            breakDuration: updatedSettings.break,
          },
        })
      });
    } catch (e) {
      console.error("Failed to sync dashboard to server", e);
    }
  };

  const updatePomodoroSettings = async (nextSettings) => {
    setPomodoroSettings(nextSettings);
    await syncDashboard(tasks, nextSettings);
  };

  const addTask = async (t) => {
    const local = { ...t, id: Date.now().toString(), completed: false, createdAt: Date.now() };
    const updated = [local, ...tasks];
    setTasks(updated);
    await syncDashboard(updated);
    return local;
  };

  const updateTask = async (id, u) => {
    const updated = tasks.map((t) => (t.id === id || t._id === id ? { ...t, ...u } : t));
    setTasks(updated);
    await syncDashboard(updated);
  };

  const deleteTask = async (id) => {
    const updated = tasks.filter((t) => t.id !== id && t._id !== id);
    setTasks(updated);
    await syncDashboard(updated);
  };

  const toggleTask = async (id) => {
    const t = tasks.find((x) => x.id === id || x._id === id);
    if (!t) return;
    const isCompleted = !t.completed;
    await updateTask(id, {
      completed: isCompleted,
      completedAt: isCompleted ? new Date().toISOString() : null
    });
  };

  const handleLogout = () => {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");
    setToken("");
    setUser(null);
    setTasks([]);
    setPomodoroSettings(POMODORO_DURATIONS);
  };

  return (
    <ThemeContext.Provider value={themeContextValue}>
      <div
        className="theme-surface"
        style={{
          minHeight: "100vh",
          background: theme.bg,
          color: theme.text,
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
          display: "flex",
          position: "relative",
          overflowX: "clip",
        }}
      >
        {/* Ambient background glows (isolated static layer, zero animation repaints) */}
        <div
          style={{
            position: "fixed",
            inset: 0,
            pointerEvents: "none",
            zIndex: 0,
            contain: "strict",
          }}
        >
          <div
            style={{
              position: "absolute",
              top: "-15%",
              left: "-5%",
              width: "55%",
              height: "55%",
              background: `radial-gradient(ellipse, ${theme.orb1} 0%, transparent 65%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              bottom: "-15%",
              right: "-5%",
              width: "55%",
              height: "55%",
              background: `radial-gradient(ellipse, ${theme.orb2} 0%, transparent 65%)`,
            }}
          />
          <div
            style={{
              position: "absolute",
              top: "40%",
              left: "40%",
              width: "40%",
              height: "40%",
              background: `radial-gradient(ellipse, ${theme.orb3} 0%, transparent 60%)`,
            }}
          />
        </div>

        {!token ? (
          <AuthScreen
            API_URL={API_URL}
            authView={authView}
            setAuthView={setAuthView}
            onLogin={(token, user) => {
              sessionStorage.setItem("token", token);
              sessionStorage.setItem("user", JSON.stringify(user));
              setToken(token);
              setUser(user);
            }}
          />
        ) : (
          <>
            <Sidebar
              page={page}
              setPage={setPage}
              sidebarOpen={sidebarOpen}
              setSidebarOpen={setSidebarOpen}
              tasks={tasks}
              setShowPomodoro={setShowPomodoro}
              onLogout={handleLogout}
            />

            {sidebarOpen && (
              <div
                className="sidebar-backdrop"
                onClick={() => setSidebarOpen(false)}
                style={{
                  position: "fixed",
                  inset: 0,
                  background: theme.overlayBg,
                  zIndex: 90,
                  display: "none",
                }}
              />
            )}

            <main
              className="app-main"
              style={{
                flex: 1,
                marginLeft: sidebarOpen ? 248 : 74,
                transition: "margin-left 0.24s cubic-bezier(.22,1,.36,1)",
                position: "relative",
                zIndex: 1,
                minHeight: "100vh",
              }}
            >
              <Navbar
                page={page}
                notifications={notifications}
                setNotifications={setNotifications}
                setShowAddModal={setShowAddModal}
                sidebarOpen={sidebarOpen}
                setSidebarOpen={setSidebarOpen}
                user={user}
                onLogout={handleLogout}
              />
              <div className="main-content-container" style={{ padding: "28px 28px 48px", maxWidth: 1400 }}>
                {page === "dashboard" && (
                  <Dashboard tasks={tasks} setPage={setPage} />
                )}
                {page === "tasks" && (
                  <Tasks
                    tasks={tasks}
                    filter={filter}
                    setFilter={setFilter}
                    toggleTask={toggleTask}
                    deleteTask={deleteTask}
                    setEditTask={setEditTask}
                    setShowAddModal={setShowAddModal}
                  />
                )}
                {page === "calendar" && <CalendarPage tasks={tasks} />}
              </div>
            </main>
          </>
        )}

        {(showAddModal || editTask) && token && (
          <TaskModal
            task={editTask}
            onClose={() => {
              setShowAddModal(false);
              setEditTask(null);
            }}
            onSave={(t) => {
              editTask ? updateTask(editTask.id, t) : addTask(t);
              setShowAddModal(false);
              setEditTask(null);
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
    </ThemeContext.Provider>
  );
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────
function Sidebar({
  page,
  setPage,
  sidebarOpen,
  setSidebarOpen,
  tasks,
  setShowPomodoro,
  onLogout,
}) {
  const { theme, glass } = useTheme();
  const nav = [
    { id: "dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { id: "tasks", icon: CheckSquare, label: "Tasks" },
    { id: "calendar", icon: Calendar, label: "Calendar" },
  ];
  const done = tasks.filter((t) => t.completed).length;
  const pending = tasks.filter((t) => !t.completed).length;
  const pct = tasks.length ? Math.round((done / tasks.length) * 100) : 0;

  return (
    <aside
      className={`app-sidebar ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        height: "100dvh",
        width: sidebarOpen ? 248 : 74,
        background: theme.sidebar,
        borderRight: `1px solid ${theme.borderSubtle}`,
        display: "flex",
        flexDirection: "column",
        zIndex: 100,
        overflow: "hidden",
        paddingBottom: "env(safe-area-inset-bottom, 14px)",
      }}
    >
      {/* Logo */}
      <div
        style={{
          padding: "20px 16px 18px",
          display: "flex",
          alignItems: "center",
          gap: 12,
          borderBottom: `1px solid ${theme.borderSubtle}`,
          flexShrink: 0,
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 13,
            flexShrink: 0,
            background: theme.logoGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 22,
            boxShadow: `0 4px 18px rgba(${theme.primaryRgb},0.35)`,
          }}
        >
          📚
        </div>
        {sidebarOpen && (
          <div style={{ overflow: "hidden" }}>
            <div
              style={{
                fontWeight: 800,
                fontSize: 17,
                background: theme.brandGrad,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                whiteSpace: "nowrap",
              }}
            >
              StudyFlow
            </div>
            <div
              style={{
                fontSize: 11,
                color: theme.textFaint,
                marginTop: 1,
              }}
            >
              AI-Powered Planner
            </div>
          </div>
        )}
      </div>

      {/* Toggle button */}
      <button
        onClick={() => setSidebarOpen((p) => !p)}
        style={{
          position: "absolute",
          top: 26,
          right: -12,
          width: 24,
          height: 24,
          borderRadius: "50%",
          background: theme.btnGrad,
          border: "none",
          cursor: "pointer",
          color: theme.onPrimary,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 14,
          boxShadow: `0 2px 12px rgba(${theme.primaryRgb},0.45)`,
          zIndex: 10,
        }}
      >
        {sidebarOpen ? "‹" : "›"}
      </button>

      {/* Nav items */}
      <nav
        style={{
          flex: 1,
          padding: "18px 10px 12px",
          display: "flex",
          flexDirection: "column",
          gap: 4,
          overflowY: "auto",
        }}
      >
        {nav.map((item) => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              className={!active ? "nav-item-btn" : undefined}
              onClick={() => {
                setPage(item.id);
                if (window.innerWidth <= 768) {
                  setSidebarOpen(false);
                }
              }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 12,
                padding: "11px 12px",
                borderRadius: 12,
                border: "none",
                cursor: "pointer",
                textAlign: "left",
                width: "100%",
                background: active ? theme.navActiveBg : "transparent",
                color: active ? theme.primarySoft : theme.textMuted,
                borderLeft: `2px solid ${active ? theme.primary : "transparent"}`,
                transition: "background-color .15s ease, color .15s ease, border-color .15s ease",
                position: "relative",
              }}
            >
              <item.icon size={20} style={{ flexShrink: 0 }} />
              {sidebarOpen && (
                <span
                  style={{
                    fontSize: 14,
                    fontWeight: active ? 700 : 500,
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.label}
                </span>
              )}
              {sidebarOpen && item.id === "tasks" && pending > 0 && (
                <span
                  style={{
                    marginLeft: "auto",
                    background: theme.danger,
                    borderRadius: 10,
                    fontSize: 11,
                    padding: "1px 7px",
                    color: "#ffffff",
                    fontWeight: 700,
                  }}
                >
                  {pending}
                </span>
              )}
            </button>
          );
        })}

        <div
          style={{
            margin: "14px 4px",
            borderTop: `1px solid ${theme.borderSubtle}`,
          }}
        />

        <button
          className="nav-item-btn"
          onClick={() => {
            setShowPomodoro(true);
            if (window.innerWidth <= 768) {
              setSidebarOpen(false);
            }
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "11px 12px",
            borderRadius: 12,
            border: "none",
            cursor: "pointer",
            textAlign: "left",
            width: "100%",
            background: "transparent",
            color: theme.textMuted,
            borderLeft: "2px solid transparent",
            transition: "background-color .15s ease, color .15s ease",
          }}
        >
          <Timer size={20} style={{ flexShrink: 0 }} />
          {sidebarOpen && (
            <span style={{ fontSize: 14, fontWeight: 500, whiteSpace: "nowrap" }}>Pomodoro</span>
          )}
        </button>
      </nav>

      {/* Goal widget */}
      {sidebarOpen && (
        <div
          className="sidebar-goal-widget"
          style={{
            padding: 14,
            borderTop: `1px solid ${theme.borderSubtle}`,
            flexShrink: 0,
          }}
        >
          <div style={{ ...glass, borderRadius: 14, padding: "14px 16px" }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                marginBottom: 10,
              }}
            >
              <span
                style={{
                  fontSize: 13,
                  color: theme.textSubtle,
                  fontWeight: 600,
                }}
              >
                Daily Progress
              </span>
              <Flame size={15} color={theme.secondary} />
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                gap: 4,
                marginBottom: 10,
              }}
            >
              <span style={{ fontSize: 26, fontWeight: 800, color: theme.primarySoft }}>
                {done}
              </span>
              <span style={{ fontSize: 14, color: theme.textFaint }}>
                / {tasks.length} tasks
              </span>
            </div>
            <div
              style={{
                height: 6,
                borderRadius: 999,
                background: theme.surfaceStrong,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  width: `${pct}%`,
                  background: theme.progressGrad,
                  transition: "width .6s ease",
                  borderRadius: 999,
                }}
              />
            </div>
            <div
              style={{
                marginTop: 6,
                fontSize: 12,
                color: theme.textFaint,
                textAlign: "right",
              }}
            >
              {pct}% complete
            </div>
          </div>
        </div>
      )}

      {/* Logout button */}
      <div
        style={{
          padding: "0 14px 14px",
          flexShrink: 0,
          marginTop: sidebarOpen ? 0 : "auto",
        }}
      >
        <button
          onClick={() => {
            onLogout();
            if (window.innerWidth <= 768) {
              setSidebarOpen(false);
            }
          }}
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "11px 12px",
            borderRadius: 12,
            border: "none",
            cursor: "pointer",
            textAlign: "left",
            width: "100%",
            background: `rgba(${theme.dangerRgb}, 0.12)`,
            color: theme.dangerText,
            transition: "background-color .15s ease",
            borderLeft: "2px solid transparent",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = `rgba(${theme.dangerRgb}, 0.22)`;
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = `rgba(${theme.dangerRgb}, 0.12)`;
          }}
        >
          <span style={{ flexShrink: 0, fontSize: 18 }}>🚪</span>
          {sidebarOpen && (
            <span style={{ fontSize: 14, fontWeight: 600, whiteSpace: "nowrap" }}>
              Logout
            </span>
          )}
        </button>
      </div>
    </aside>
  );
}

// ─── Navbar ──────────────────────────────────────────────────────────────────
function Navbar({ page, notifications, setNotifications, setShowAddModal, sidebarOpen, setSidebarOpen, user, onLogout }) {
  const { theme, glass } = useTheme();
  const [showN, setShowN] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const titles = {
    dashboard: "Dashboard Overview",
    tasks: "My Tasks",
    calendar: "Calendar",
  };

  return (
    <div
      className="navbar-container theme-surface"
      style={{
        padding: "16px 28px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        borderBottom: `1px solid ${theme.borderSubtle}`,
        position: "sticky",
        top: 0,
        zIndex: 60,
        background: theme.navbarBg,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <button
          className="menu-toggle-btn"
          onClick={() => setSidebarOpen((p) => !p)}
          style={{
            background: "none",
            border: "none",
            color: theme.textMuted,
            cursor: "pointer",
            display: "none",
            alignItems: "center",
            justifyContent: "center",
            padding: 4,
          }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="12" x2="20" y2="12"></line><line x1="4" y1="6" x2="20" y2="6"></line><line x1="4" y1="18" x2="20" y2="18"></line></svg>
        </button>
        <div>
          <h1
            style={{
              fontSize: 21,
              fontWeight: 800,
              margin: 0,
              background: theme.headingGrad,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {titles[page]}
          </h1>
          <p
            style={{
              margin: 0,
              fontSize: 12,
              color: theme.textFaint,
              marginTop: 2,
            }}
          >
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        {/* Single-click theme switcher (directly left of notification button) */}
        <ThemeSwitcher />

        {/* Notification bell */}
        <div style={{ position: "relative" }}>
          <button
            className="icon-btn"
            onClick={() => setShowN((p) => !p)}
            aria-label="Notifications"
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              border: `1px solid ${theme.borderStrong}`,
              background: theme.surfaceSoft,
              cursor: "pointer",
              color: theme.textMuted,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
            }}
          >
            <Bell size={18} />
            {notifications.length > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: 7,
                  right: 7,
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: theme.danger,
                  boxShadow: `0 0 6px ${theme.danger}`,
                }}
              />
            )}
          </button>
          {showN && (
            <div
              className="asi"
              style={{
                position: "absolute",
                top: 48,
                right: 0,
                width: 290,
                ...glass,
                background: theme.modalBg,
                borderRadius: 14,
                padding: 12,
                zIndex: 200,
                border: `1px solid ${theme.borderStrong}`,
                boxShadow: theme.dropdownShadow,
              }}
            >
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: theme.textSubtle,
                  marginBottom: 8,
                  letterSpacing: 0.5,
                }}
              >
                NOTIFICATIONS
              </div>
              {notifications.length === 0 ? (
                <div
                  style={{
                    padding: "14px 0",
                    textAlign: "center",
                    fontSize: 13,
                    color: theme.textFaint,
                  }}
                >
                  No urgent deadlines 🎉
                </div>
              ) : (
                notifications.map((n) => (
                  <div
                    key={n.id}
                    style={{
                      padding: "9px 11px",
                      borderRadius: 9,
                      background: `rgba(${theme.dangerRgb},0.11)`,
                      marginBottom: 6,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      border: `1px solid rgba(${theme.dangerRgb},0.24)`,
                    }}
                  >
                    <AlertCircle
                      size={14}
                      color={theme.danger}
                      style={{ marginTop: 1, flexShrink: 0 }}
                    />
                    <span
                      style={{
                        fontSize: 12.5,
                        color: theme.dangerText,
                        lineHeight: 1.45,
                      }}
                    >
                      {n.msg}
                    </span>
                  </div>
                ))
              )}
              {notifications.length > 0 && (
                <button
                  onClick={() => {
                    setNotifications([]);
                    setShowN(false);
                  }}
                  style={{
                    marginTop: 4,
                    width: "100%",
                    padding: "7px",
                    borderRadius: 8,
                    border: "none",
                    background: theme.surfaceSoft,
                    color: theme.textMuted,
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Clear all
                </button>
              )}
            </div>
          )}
        </div>

        {/* Add task CTA */}
        <button
          onClick={() => setShowAddModal(true)}
          className="gb add-task-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            padding: "9px 18px",
            borderRadius: 11,
            border: "none",
            background: theme.btnGrad,
            color: theme.onPrimary,
            cursor: "pointer",
            fontWeight: 700,
            fontSize: 14,
            boxShadow: `0 4px 16px rgba(${theme.primaryRgb},0.32)`,
          }}
        >
          <Plus size={16} />
          <span className="add-task-text">Add Task</span>
        </button>

        {/* User profile avatar and dropdown */}
        {user && (
          <div style={{ position: "relative" }}>
            <button
              onClick={() => setShowProfileDropdown((p) => !p)}
              style={{
                width: 40,
                height: 40,
                borderRadius: "50%",
                border: `1px solid ${theme.borderStrong}`,
                background: theme.avatarGrad,
                cursor: "pointer",
                color: theme.onPrimary,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 700,
                fontSize: 16,
                boxShadow: `0 2px 10px rgba(${theme.primaryRgb},0.25)`,
                transition: "transform 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              {user.email ? user.email.charAt(0).toUpperCase() : "U"}
            </button>
            {showProfileDropdown && (
              <div
                className="asi"
                style={{
                  position: "absolute",
                  top: 48,
                  right: 0,
                  width: 220,
                  ...glass,
                  background: theme.modalBg,
                  borderRadius: 14,
                  padding: 12,
                  zIndex: 200,
                  border: `1px solid ${theme.borderStrong}`,
                  boxShadow: theme.dropdownShadow,
                }}
              >
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: theme.textSubtle,
                    marginBottom: 4,
                    letterSpacing: 0.5,
                  }}
                >
                  SIGNED IN AS
                </div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 600,
                    color: theme.text,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                    marginBottom: 12,
                  }}
                >
                  {user.email}
                </div>
                <div
                  style={{
                    borderTop: `1px solid ${theme.border}`,
                    marginBottom: 8,
                  }}
                />
                <button
                  onClick={() => {
                    onLogout();
                    setShowProfileDropdown(false);
                  }}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: 9,
                    border: "none",
                    background: `rgba(${theme.dangerRgb}, 0.14)`,
                    color: theme.dangerText,
                    cursor: "pointer",
                    fontSize: 13,
                    fontWeight: 700,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    transition: "background-color 0.15s ease",
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.background = `rgba(${theme.dangerRgb}, 0.24)`)}
                  onMouseLeave={(e) => (e.currentTarget.style.background = `rgba(${theme.dangerRgb}, 0.14)`)}
                >
                  🚪 Logout
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Dashboard ───────────────────────────────────────────────────────────────
function Dashboard({ tasks, setPage }) {
  const { theme, glass } = useTheme();
  const { completed, pending, overdue, pct, plan, weeklyData, priorityData, subjectData } = useMemo(() => {
    const comp = tasks.filter((t) => t.completed).length;
    const pend = tasks.filter((t) => !t.completed).length;
    const now = new Date();
    const ov = tasks.filter(
      (t) => !t.completed && new Date(t.deadline) < now
    ).length;
    const rate = tasks.length ? Math.round((comp / tasks.length) * 100) : 0;

    // Weekly chart data (last 7 days)
    const wk = Array.from({ length: 7 }, (_, i) => {
      const d = new Date();
      d.setDate(d.getDate() - 6 + i);
      const ds = d.toISOString().split("T")[0];
      const c = tasks.filter((t) => {
        if (!t.completed) return false;
        const dateSource = t.completedAt || t.updatedAt || t.deadline;
        if (!dateSource) return false;
        const tDate = typeof dateSource === "string" ? dateSource.split("T")[0] : new Date(dateSource).toISOString().split("T")[0];
        return tDate === ds;
      }).length;
      return {
        day: d.toLocaleDateString("en", { weekday: "short" }),
        Completed: c,
        Target: 3,
      };
    });

    // Priority distribution
    const prio = PRIORITIES.map((p) => ({
      name: p.charAt(0).toUpperCase() + p.slice(1),
      value: tasks.filter((t) => t.priority === p).length,
      color: theme.priority[p],
    })).filter((d) => d.value > 0);

    // Subject data
    const uniqueSubjectsInTasks = Array.from(new Set(tasks.map((t) => t.subject).filter(Boolean)));
    const subj = uniqueSubjectsInTasks.map((s, i) => ({
      subject: s.length > 7 ? s.slice(0, 7) : s,
      Tasks: tasks.filter((t) => t.subject === s).length,
      color: theme.subjectColors[i % theme.subjectColors.length],
    })).filter((d) => d.Tasks > 0);

    return {
      completed: comp,
      pending: pend,
      overdue: ov,
      pct: rate,
      plan: generateStudyPlan(tasks),
      weeklyData: wk,
      priorityData: prio,
      subjectData: subj,
    };
  }, [tasks, theme.priority, theme.subjectColors]);

  const stats = [
    {
      label: "Total Tasks",
      value: tasks.length,
      icon: "📋",
      color: theme.statColors.total,
      bg: `rgba(${theme.primaryRgb},0.13)`,
      sub: "All subjects",
    },
    {
      label: "Completed",
      value: completed,
      icon: "✅",
      color: theme.statColors.completed,
      bg: `${theme.statColors.completed}1f`,
      sub: `${pct}% rate`,
    },
    {
      label: "Pending",
      value: pending,
      icon: "⏳",
      color: theme.statColors.pending,
      bg: `${theme.statColors.pending}1f`,
      sub: "To do",
    },
    {
      label: "Overdue",
      value: overdue,
      icon: "🚨",
      color: theme.statColors.overdue,
      bg: `rgba(${theme.dangerRgb},0.13)`,
      sub: "Needs attention",
    },
  ];

  const tooltipStyle = {
    background: theme.tooltipBg,
    border: `1px solid ${theme.borderStrong}`,
    borderRadius: 10,
    color: theme.text,
    fontSize: 13,
    boxShadow: theme.dropdownShadow,
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 }}>
      {/* Stat cards */}
      <div className="stats-grid">
        {stats.map((s, i) => (
          <div
            key={s.label}
            className={`afu s${i + 1} hl`}
            style={{
              ...glass,
              borderRadius: 18,
              padding: "20px 22px",
              borderTop: `2px solid ${s.color}66`,
              cursor: "default",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 12.5,
                    color: theme.textSubtle,
                    marginBottom: 8,
                    fontWeight: 600,
                    letterSpacing: 0.3,
                  }}
                >
                  {s.label.toUpperCase()}
                </div>
                <div
                  style={{
                    fontSize: 34,
                    fontWeight: 900,
                    color: s.color,
                    lineHeight: 1,
                    letterSpacing: -1,
                  }}
                >
                  {s.value}
                </div>
                <div
                  style={{
                    fontSize: 12,
                    color: theme.textFaint,
                    marginTop: 7,
                  }}
                >
                  {s.sub}
                </div>
              </div>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: s.bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: 22,
                }}
              >
                {s.icon}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts row */}
      <div className="charts-grid">
        {/* Weekly area chart */}
        <div
          className="afu s2 theme-surface"
          style={{ ...glass, borderRadius: 18, padding: "20px 20px 14px", minWidth: 0, overflow: "hidden" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: theme.text }}>
                Weekly Progress
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: theme.textFaint,
                  marginTop: 2,
                }}
              >
                Tasks completed per day
              </div>
            </div>
            <TrendingUp size={18} color={theme.primary} />
          </div>
          <ResponsiveContainer width="100%" height={190}>
            <AreaChart
              data={weeklyData}
              margin={{ top: 5, right: 5, bottom: 0, left: -20 }}
            >
              <defs>
                <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={theme.primary} stopOpacity={0.35} />
                  <stop offset="95%" stopColor={theme.primary} stopOpacity={0} />
                </linearGradient>
                <linearGradient id="gt" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={theme.secondary} stopOpacity={0.22} />
                  <stop offset="95%" stopColor={theme.secondary} stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={theme.gridStroke}
              />
              <XAxis
                dataKey="day"
                tick={{ fill: theme.textSubtle, fontSize: 12 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: theme.textSubtle, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                itemStyle={{ color: theme.text }}
                labelStyle={{ color: theme.textMuted }}
              />
              <Area
                type="monotone"
                dataKey="Target"
                stroke={theme.secondary}
                strokeWidth={1.5}
                fill="url(#gt)"
                strokeDasharray="5 5"
                dot={false}
                isAnimationActive={false}
              />
              <Area
                type="monotone"
                dataKey="Completed"
                stroke={theme.primary}
                strokeWidth={2.5}
                fill="url(#gc)"
                dot={{ fill: theme.primary, r: 4, strokeWidth: 0 }}
                activeDot={{ r: 6 }}
                isAnimationActive={false}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        {/* Priority pie */}
        <div
          className="afu s3 theme-surface"
          style={{ ...glass, borderRadius: 18, padding: "20px 20px 14px", minWidth: 0, overflow: "hidden" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: theme.text }}>
                Priority Split
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: theme.textFaint,
                  marginTop: 2,
                }}
              >
                Task breakdown
              </div>
            </div>
            <Target size={18} color={theme.secondary} />
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
            <div style={{ width: 150, height: 150, flexShrink: 0 }}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={priorityData}
                    cx="50%"
                    cy="50%"
                    innerRadius={44}
                    outerRadius={68}
                    paddingAngle={4}
                    dataKey="value"
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    {priorityData.map((d, i) => (
                      <Cell key={i} fill={d.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={tooltipStyle}
                    itemStyle={{ color: theme.text }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div style={{ flex: "1 1 120px", minWidth: 120 }}>
              {priorityData.map((d) => (
                <div
                  key={d.name}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 11,
                  }}
                >
                  <div
                    style={{
                      width: 10,
                      height: 10,
                      borderRadius: "50%",
                      background: d.color,
                      flexShrink: 0,
                    }}
                  />
                  <span
                    style={{
                      fontSize: 13,
                      color: theme.textMuted,
                      flex: 1,
                    }}
                  >
                    {d.name}
                  </span>
                  <span
                    style={{ fontSize: 15, fontWeight: 800, color: d.color }}
                  >
                    {d.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Subject bar chart */}
      {subjectData.length > 0 && (
        <div
          className="afu s4 theme-surface"
          style={{ ...glass, borderRadius: 18, padding: "20px 20px 14px", minWidth: 0, overflow: "hidden" }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            <div>
              <div style={{ fontWeight: 700, fontSize: 15, color: theme.text }}>
                Subject Overview
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: theme.textFaint,
                  marginTop: 2,
                }}
              >
                Tasks per subject
              </div>
            </div>
            <BookOpen size={18} color={theme.priority.low} />
          </div>
          <ResponsiveContainer width="100%" height={150}>
            <BarChart
              data={subjectData}
              margin={{ top: 4, right: 4, bottom: 0, left: -20 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                stroke={theme.gridStroke}
              />
              <XAxis
                dataKey="subject"
                tick={{ fill: theme.textSubtle, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                tick={{ fill: theme.textSubtle, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
                allowDecimals={false}
              />
              <Tooltip
                contentStyle={tooltipStyle}
                itemStyle={{ color: theme.text }}
                labelStyle={{ color: theme.textMuted }}
              />
              <Bar dataKey="Tasks" radius={[7, 7, 0, 0]} isAnimationActive={false}>
                {subjectData.map((d, i) => (
                  <Cell key={i} fill={d.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* AI Study Plan */}
      <div
        className="afu s5 theme-surface"
        style={{
          ...glass,
          borderRadius: 18,
          padding: 22,
          border: `1px solid rgba(${theme.primaryRgb},0.25)`,
          minWidth: 0,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            marginBottom: 18,
            flexWrap: "wrap",
          }}
        >
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: theme.btnGrad,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: `0 4px 16px rgba(${theme.primaryRgb},0.35)`,
              flexShrink: 0,
            }}
          >
            <Brain size={20} color={theme.onPrimary} />
          </div>
          <div style={{ flex: 1, minWidth: 140 }}>
            <div style={{ fontWeight: 800, fontSize: 16, color: theme.text }}>
              AI Study Plan — Today
            </div>
            <div
              style={{
                fontSize: 12,
                color: theme.textFaint,
                marginTop: 2,
              }}
            >
              Ranked by deadline urgency & priority
            </div>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginLeft: "auto",
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                padding: "5px 12px",
                borderRadius: 20,
                background: `rgba(${theme.primaryRgb},0.15)`,
                fontSize: 12,
                color: theme.primarySoft,
                fontWeight: 700,
                border: `1px solid rgba(${theme.primaryRgb},0.3)`,
                whiteSpace: "nowrap",
              }}
            >
              ✨ AI Generated
            </div>
            <button
              className="icon-btn"
              onClick={() => setPage("tasks")}
              style={{
                padding: "5px 12px",
                borderRadius: 20,
                background: "transparent",
                border: `1px solid ${theme.borderStrong}`,
                color: theme.textMuted,
                cursor: "pointer",
                fontSize: 12,
                fontWeight: 600,
                whiteSpace: "nowrap",
              }}
            >
              View all →
            </button>
          </div>
        </div>

        {plan.length === 0 ? (
          <div
            style={{
              textAlign: "center",
              padding: "30px 0",
              color: theme.textSubtle,
            }}
          >
            <div style={{ fontSize: 36, marginBottom: 10 }}>🎉</div>
            <div style={{ fontSize: 15, fontWeight: 600, color: theme.text }}>
              All tasks completed!
            </div>
            <div style={{ fontSize: 13, marginTop: 4 }}>
              You're on top of everything. Great work!
            </div>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {plan.map((task, i) => {
              const accent =
                i === 0
                  ? [theme.primaryRgb, theme.primarySoft]
                  : i === 1
                  ? [theme.secondaryRgb, theme.secondarySoft]
                  : [theme.tertiaryRgb, theme.tertiarySoft];
              return (
                <div
                  key={task.id}
                  className="plan-row"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "13px 16px",
                    borderRadius: 13,
                    background: `rgba(${accent[0]},0.10)`,
                    border: `1px solid rgba(${accent[0]},0.24)`,
                  }}
                >
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: "50%",
                      flexShrink: 0,
                      background: `rgba(${accent[0]},0.24)`,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 900,
                      fontSize: 15,
                      color: accent[1],
                    }}
                  >
                    {i + 1}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 14,
                        color: theme.text,
                        marginBottom: 4,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {task.title}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        flexWrap: "wrap",
                        fontSize: 12,
                        color: theme.textSubtle,
                      }}
                    >
                      <span>{task.subject}</span>
                      <span>·</span>
                      <span>
                        {task.daysLeft <= 0
                          ? "⚠️ Overdue!"
                          : task.daysLeft === 1
                          ? "Due tomorrow"
                          : `${task.daysLeft} days left`}
                      </span>
                      <span>·</span>
                      <span style={{ color: accent[1], fontWeight: 700 }}>
                        {task.suggestedHours}h suggested
                      </span>
                      <span>·</span>
                      <span
                        style={{
                          padding: "2px 6px",
                          borderRadius: 5,
                          fontSize: 10,
                          fontWeight: 700,
                          background: theme.priority[task.priority] + "24",
                          color: theme.priority[task.priority],
                          whiteSpace: "nowrap",
                        }}
                      >
                        {task.priority}
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Tasks Page ───────────────────────────────────────────────────────────────
function Tasks({
  tasks,
  filter,
  setFilter,
  toggleTask,
  deleteTask,
  setEditTask,
  setShowAddModal,
}) {
  const { theme, glass } = useTheme();
  const dynamicSubjects = Array.from(
    new Set([...SUBJECTS, ...tasks.map((t) => t.subject).filter(Boolean)])
  ).sort();

  const filtered = tasks.filter((t) => {
    if (filter.priority !== "all" && t.priority !== filter.priority)
      return false;
    if (filter.subject !== "all" && t.subject !== filter.subject) return false;
    if (filter.status === "completed" && !t.completed) return false;
    if (filter.status === "pending" && t.completed) return false;
    return true;
  });

  const pending = filtered.filter((t) => !t.completed);
  const completed = filtered.filter((t) => t.completed);

  const selStyle = {
    background: theme.surfaceSoft,
    border: `1px solid ${theme.borderStrong}`,
    borderRadius: 9,
    color: theme.text,
    padding: "7px 13px",
    fontSize: 13,
    cursor: "pointer",
  };

  return (
    <div>
      {/* Filter bar */}
      <div
        className="afu s1 theme-surface"
        style={{
          ...glass,
          borderRadius: 13,
          padding: "12px 18px",
          marginBottom: 22,
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
        }}
      >
        <Zap size={15} color={theme.primary} />
        <span
          style={{
            fontSize: 13,
            color: theme.textSubtle,
            fontWeight: 600,
          }}
        >
          FILTER
        </span>
        <div
          style={{ width: 1, height: 18, background: theme.border }}
        />
        {[
          { key: "status", opts: ["all", "pending", "completed"] },
          { key: "priority", opts: ["all", "low", "medium", "high"] },
          { key: "subject", opts: ["all", ...dynamicSubjects] },
        ].map((f) => (
          <select
            key={f.key}
            value={filter[f.key]}
            onChange={(e) =>
              setFilter((p) => ({ ...p, [f.key]: e.target.value }))
            }
            style={selStyle}
          >
            {f.opts.map((o) => (
              <option
                key={o}
                value={o}
                style={{ background: theme.selectOptionBg, color: theme.text }}
              >
                {o === "all"
                  ? `All ${f.key}s`
                  : o.charAt(0).toUpperCase() + o.slice(1)}
              </option>
            ))}
          </select>
        ))}
        <span
          style={{
            marginLeft: "auto",
            fontSize: 13,
            color: theme.textFaint,
          }}
        >
          {filtered.length} task{filtered.length !== 1 ? "s" : ""}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "70px 0",
            color: theme.textFaint,
          }}
        >
          <div style={{ fontSize: 44, marginBottom: 14 }}>📭</div>
          <div style={{ fontSize: 16, fontWeight: 600, color: theme.textMuted }}>No tasks found</div>
          <div style={{ fontSize: 13, marginTop: 4 }}>
            Try adjusting filters or add a new task
          </div>
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: theme.textFaint,
                  letterSpacing: 0.6,
                  marginBottom: 12,
                }}
              >
                PENDING — {pending.length}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,280px),1fr))",
                  gap: 14,
                  marginBottom: 24,
                }}
              >
                {pending.map((t, i) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    index={i}
                    toggleTask={toggleTask}
                    deleteTask={deleteTask}
                    setEditTask={setEditTask}
                    setShowAddModal={setShowAddModal}
                  />
                ))}
              </div>
            </>
          )}
          {completed.length > 0 && (
            <>
              <div
                style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: theme.textFaint,
                  letterSpacing: 0.6,
                  marginBottom: 12,
                }}
              >
                COMPLETED — {completed.length}
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,280px),1fr))",
                  gap: 14,
                }}
              >
                {completed.map((t, i) => (
                  <TaskCard
                    key={t.id}
                    task={t}
                    index={i}
                    toggleTask={toggleTask}
                    deleteTask={deleteTask}
                    setEditTask={setEditTask}
                    setShowAddModal={setShowAddModal}
                  />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}

const TaskCard = memo(function TaskCard({
  task,
  index,
  toggleTask,
  deleteTask,
  setEditTask,
  setShowAddModal,
}) {
  const { theme, glass } = useTheme();
  const daysLeft = Math.ceil((new Date(task.deadline) - new Date()) / 86400000);
  const isOverdue = daysLeft < 0 && !task.completed;
  const pc = theme.priority[task.priority];

  return (
    <div
      className={`afu s${Math.min(index + 1, 6)} task-card${task.completed ? " task-card-completed" : ""}`}
      style={{
        ...glass,
        borderRadius: 16,
        padding: "16px 18px",
        border: `1px solid ${
          isOverdue
            ? `rgba(${theme.dangerRgb},0.38)`
            : theme.border
        }`,
        boxShadow: theme.glassCardShadow,
        opacity: task.completed ? 0.65 : 1,
        position: "relative",
        overflow: "hidden",
      }}
    >
      {/* Left priority strip */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 3,
          background: pc,
          borderRadius: "16px 0 0 16px",
        }}
      />

      <div style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
        {/* Checkbox */}
        <button
          onClick={() => toggleTask(task.id)}
          aria-label={task.completed ? "Mark incomplete" : "Mark complete"}
          style={{
            width: 24,
            height: 24,
            borderRadius: 7,
            flexShrink: 0,
            marginTop: 1,
            border: task.completed ? "none" : `2px solid ${pc}`,
            background: task.completed ? pc : "transparent",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "background-color .15s ease",
          }}
        >
          {task.completed && <Check size={13} color={theme.onPrimary} strokeWidth={3} />}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            style={{
              fontWeight: 700,
              fontSize: 14,
              marginBottom: 6,
              textDecoration: task.completed ? "line-through" : "none",
              color: task.completed ? theme.textFaint : theme.text,
              lineHeight: 1.4,
            }}
          >
            {task.title}
          </div>
          {task.description && (
            <div
              style={{
                fontSize: 12,
                color: theme.textSubtle,
                marginBottom: 8,
                whiteSpace: "pre-wrap",
                lineHeight: 1.4,
              }}
            >
              {task.description}
            </div>
          )}
          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 10,
            }}
          >
            <span
              style={{
                padding: "3px 9px",
                borderRadius: 6,
                fontSize: 11,
                fontWeight: 700,
                background: pc + "24",
                color: pc,
              }}
            >
              {task.priority}
            </span>
            <span
              style={{
                padding: "3px 9px",
                borderRadius: 6,
                fontSize: 11,
                background: theme.surfaceSoft,
                color: theme.textMuted,
                fontWeight: 600,
              }}
            >
              {task.subject}
            </span>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div
              style={{
                fontSize: 12,
                color: isOverdue
                  ? theme.dangerText
                  : task.completed
                  ? theme.primarySoft
                  : theme.textSubtle,
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <Clock size={12} />
              {task.completed
                ? "✓ Done"
                : isOverdue
                ? `Overdue by ${Math.abs(daysLeft)}d`
                : daysLeft === 0
                ? "⚡ Due today!"
                : `${daysLeft}d left`}
            </div>
            <div
              className="task-card-actions"
              style={{
                display: "flex",
                gap: 6,
              }}
            >
              <button
                onClick={() => {
                  setEditTask(task);
                  setShowAddModal(true);
                }}
                aria-label="Edit task"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: "none",
                  background: `rgba(${theme.primaryRgb},0.18)`,
                  color: theme.primarySoft,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Edit3 size={13} />
              </button>
              <button
                onClick={() => deleteTask(task.id)}
                aria-label="Delete task"
                style={{
                  width: 30,
                  height: 30,
                  borderRadius: 8,
                  border: "none",
                  background: `rgba(${theme.dangerRgb},0.18)`,
                  color: theme.dangerText,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

// ─── Calendar ─────────────────────────────────────────────────────────────────
function CalendarPage({ tasks }) {
  const { theme, glass } = useTheme();
  const [cur, setCur] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);
  const yr = cur.getFullYear(),
    mo = cur.getMonth();
  const firstDay = new Date(yr, mo, 1).getDay();
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  const todayStr = today();

  const getDay = (d) => {
    const ds = `${yr}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(
      2,
      "0"
    )}`;
    const dayTasks = tasks.filter((t) => {
      if (!t.deadline) return false;
      const tDate = typeof t.deadline === "string" ? t.deadline.split("T")[0] : new Date(t.deadline).toISOString().split("T")[0];
      return tDate === ds;
    });
    return { ds, dayTasks };
  };

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let i = 1; i <= daysInMonth; i++) cells.push(i);

  return (
    <div
      className="afu s1"
      style={{ display: "flex", flexDirection: "column", gap: 16 }}
    >
      <div className="theme-surface" style={{ ...glass, borderRadius: 18, padding: 26 }}>
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 24,
          }}
        >
          <button
            className="icon-btn"
            onClick={() => setCur(new Date(yr, mo - 1, 1))}
            aria-label="Previous month"
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              border: `1px solid ${theme.borderStrong}`,
              background: theme.surfaceSoft,
              color: theme.text,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <h2
            style={{
              margin: 0,
              fontSize: 19,
              fontWeight: 800,
              background: theme.brandGrad,
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
            }}
          >
            {cur.toLocaleDateString("en-US", {
              month: "long",
              year: "numeric",
            })}
          </h2>
          <button
            className="icon-btn"
            onClick={() => setCur(new Date(yr, mo + 1, 1))}
            aria-label="Next month"
            style={{
              width: 38,
              height: 38,
              borderRadius: 10,
              border: `1px solid ${theme.borderStrong}`,
              background: theme.surfaceSoft,
              color: theme.text,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Day headers */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7,1fr)",
            marginBottom: 6,
          }}
        >
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((d) => (
            <div
              key={d}
              style={{
                textAlign: "center",
                fontSize: 12,
                color: theme.textFaint,
                fontWeight: 700,
                padding: "8px 0",
                letterSpacing: 0.4,
              }}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(7,1fr)",
            gap: 5,
          }}
        >
          {cells.map((day, i) => {
            if (!day) return <div key={i} />;
            const { ds, dayTasks } = getDay(day);
            const isToday = ds === todayStr;
            const isSelected = selectedDay === ds;
            return (
              <div
                key={i}
                className="cal-day-cell"
                onClick={() => setSelectedDay(isSelected ? null : ds)}
                style={{
                  minHeight: 80,
                  borderRadius: 12,
                  padding: "8px 7px",
                  background: isToday
                    ? `rgba(${theme.primaryRgb},0.18)`
                    : isSelected
                    ? `rgba(${theme.primaryRgb},0.10)`
                    : theme.surfaceSubtle,
                  border: `1px solid ${
                    isToday
                      ? `rgba(${theme.primaryRgb},0.55)`
                      : isSelected
                      ? `rgba(${theme.primaryRgb},0.35)`
                      : theme.borderSubtle
                  }`,
                  cursor: "pointer",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: isToday ? 800 : 500,
                    color: isToday ? theme.primarySoft : theme.textMuted,
                    textAlign: "right",
                    marginBottom: 4,
                  }}
                >
                  {day}
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                  {/* Desktop Title indicators */}
                  <div className="calendar-task-titles" style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    {dayTasks.slice(0, 2).map((t) => (
                      <div
                        key={t.id}
                        style={{
                          fontSize: 10,
                          padding: "2px 5px",
                          borderRadius: 4,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                          background: theme.priority[t.priority] + "26",
                          color: theme.priority[t.priority],
                          fontWeight: 600,
                        }}
                      >
                        {t.title}
                      </div>
                    ))}
                    {dayTasks.length > 2 && (
                      <div
                        style={{
                          fontSize: 10,
                          color: theme.textFaint,
                          textAlign: "center",
                          marginTop: 1,
                        }}
                      >
                        +{dayTasks.length - 2} more
                      </div>
                    )}
                  </div>

                  {/* Mobile Dot indicators */}
                  <div
                    className="calendar-task-dots"
                    style={{
                      display: "none",
                      flexWrap: "wrap",
                      gap: 3,
                      justifyContent: "center",
                      marginTop: 4,
                    }}
                  >
                    {dayTasks.map((t) => (
                      <div
                        key={t.id}
                        style={{
                          width: 6,
                          height: 6,
                          borderRadius: "50%",
                          background: theme.priority[t.priority],
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Legend */}
        <div
          style={{
            marginTop: 18,
            display: "flex",
            gap: 16,
            justifyContent: "center",
            flexWrap: "wrap",
          }}
        >
          {[
            { c: theme.priority.high, l: "High" },
            { c: theme.priority.medium, l: "Medium" },
            { c: theme.priority.low, l: "Low" },
          ].map((x) => (
            <div
              key={x.l}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 12,
                color: theme.textSubtle,
              }}
            >
              <div
                style={{
                  width: 9,
                  height: 9,
                  borderRadius: 2,
                  background: x.c,
                }}
              />
              {x.l} priority
            </div>
          ))}
        </div>
      </div>

      {/* Selected day detail */}
      {selectedDay &&
        (() => {
          const dayTasks = tasks.filter((t) => {
            if (!t.deadline) return false;
            const tDate = typeof t.deadline === "string" ? t.deadline.split("T")[0] : new Date(t.deadline).toISOString().split("T")[0];
            return tDate === selectedDay;
          });
          return (
            <div
              className="afu s1 theme-surface"
              style={{
                ...glass,
                borderRadius: 16,
                padding: 20,
                border: `1px solid rgba(${theme.primaryRgb},0.25)`,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, color: theme.text }}>
                Tasks for{" "}
                {new Date(selectedDay + "T12:00:00").toLocaleDateString(
                  "en-US",
                  { weekday: "long", month: "long", day: "numeric" }
                )}
              </div>
              {dayTasks.length === 0 ? (
                <div
                  style={{
                    color: theme.textFaint,
                    fontSize: 13,
                    padding: "10px 0",
                  }}
                >
                  No tasks scheduled for this day.
                </div>
              ) : (
                dayTasks.map((t) => (
                  <div
                    key={t.id}
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 10,
                      background: theme.surfaceSubtle,
                      marginBottom: 7,
                      border: `1px solid ${theme.borderSubtle}`,
                    }}
                  >
                    <div
                      style={{
                        width: 9,
                        height: 9,
                        borderRadius: "50%",
                        background: theme.priority[t.priority],
                        flexShrink: 0,
                        marginTop: 5,
                      }}
                    />
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13.5,
                          fontWeight: 600,
                          textDecoration: t.completed ? "line-through" : "none",
                          color: t.completed ? theme.textFaint : theme.text,
                        }}
                      >
                        {t.title}
                      </div>
                      {t.description && (
                        <div
                          style={{
                            fontSize: 12,
                            color: theme.textSubtle,
                            marginTop: 4,
                            whiteSpace: "pre-wrap",
                            lineHeight: 1.4,
                          }}
                        >
                          {t.description}
                        </div>
                      )}
                    </div>
                    <span
                      style={{
                        fontSize: 11,
                        padding: "2px 7px",
                        borderRadius: 5,
                        background: theme.surfaceSoft,
                        color: theme.textMuted,
                        flexShrink: 0,
                      }}
                    >
                      {t.subject}
                    </span>
                    {t.completed && <Check size={13} color={theme.priority.low} style={{ flexShrink: 0, marginTop: 3 }} />}
                  </div>
                ))
              )}
            </div>
          );
        })()}
    </div>
  );
}

// ─── Task Modal ───────────────────────────────────────────────────────────────
function TaskModal({ task, onClose, onSave }) {
  const { theme, glass } = useTheme();
  const [form, setForm] = useState({
    title: task?.title || "",
    priority: task?.priority || "medium",
    deadline: task?.deadline || today(),
    subject: task?.subject || "Other",
    description: task?.description || "",
  });
  const [error, setError] = useState("");

  const handleSave = () => {
    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }
    onSave(form);
  };

  const inputStyle = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 10,
    border: `1px solid ${theme.borderStrong}`,
    background: theme.surfaceSoft,
    color: theme.text,
    fontSize: 14,
    boxSizing: "border-box",
    transition: "border-color .2s, box-shadow .2s",
  };
  const labelStyle = {
    fontSize: 13,
    color: theme.textMuted,
    display: "block",
    marginBottom: 6,
    fontWeight: 600,
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 500,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: theme.overlayBg,
        animation: "fadeIn 0.16s ease",
        padding: 16,
      }}
    >
      <div
        className="asi theme-surface"
        style={{
          ...glass,
          background: theme.modalBg,
          borderRadius: 22,
          padding: "28px 30px",
          width: "100%",
          maxWidth: 450,
          border: `1px solid ${theme.borderStrong}`,
          boxShadow: theme.modalShadow,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 24,
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: 18, color: theme.text }}>
              {task ? "Edit Task" : "New Task"}
            </div>
            <div
              style={{
                fontSize: 12,
                color: theme.textFaint,
                marginTop: 2,
              }}
            >
              {task ? "Update task details" : "Add a new study task"}
            </div>
          </div>
          <button
            className="icon-btn"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: 34,
              height: 34,
              borderRadius: 9,
              border: `1px solid transparent`,
              background: theme.surfaceSoft,
              color: theme.textMuted,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <X size={16} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div>
            <label style={labelStyle}>Task Title</label>
            <input
              value={form.title}
              onChange={(e) => {
                setForm((p) => ({ ...p, title: e.target.value }));
                setError("");
              }}
              placeholder="e.g. Complete calculus assignment"
              style={inputStyle}
            />
            {error && (
              <div style={{ fontSize: 12, color: theme.dangerText, marginTop: 5 }}>
                ⚠ {error}
              </div>
            )}
          </div>

          <div
            style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}
          >
            <div>
              <label style={labelStyle}>Priority</label>
              <select
                value={form.priority}
                onChange={(e) =>
                  setForm((p) => ({ ...p, priority: e.target.value }))
                }
                style={{ ...inputStyle, cursor: "pointer" }}
              >
                {PRIORITIES.map((p) => (
                  <option
                    key={p}
                    value={p}
                    style={{ background: theme.selectOptionBg, color: theme.text }}
                  >
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label style={labelStyle}>Subject</label>
              <input
                list="subjects-datalist"
                value={form.subject}
                onChange={(e) =>
                  setForm((p) => ({ ...p, subject: e.target.value }))
                }
                placeholder="e.g. Chemistry, Art"
                style={inputStyle}
              />
              <datalist id="subjects-datalist">
                {SUBJECTS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label style={labelStyle}>Deadline</label>
            <input
              type="date"
              value={form.deadline}
              min={today()}
              onChange={(e) =>
                setForm((p) => ({ ...p, deadline: e.target.value }))
              }
              style={inputStyle}
            />
          </div>

          <div>
            <label style={labelStyle}>Description</label>
            <textarea
              value={form.description}
              onChange={(e) =>
                setForm((p) => ({ ...p, description: e.target.value }))
              }
              placeholder="Provide more details about the task..."
              rows={3}
              style={{ ...inputStyle, resize: "vertical", fontFamily: "inherit" }}
            />
          </div>

          {/* Priority preview */}
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 10,
              background: `${theme.priority[form.priority]}15`,
              border: `1px solid ${theme.priority[form.priority]}35`,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: theme.priority[form.priority],
              }}
            />
            <span
              style={{
                fontSize: 12.5,
                color: theme.priority[form.priority],
                fontWeight: 600,
              }}
            >
              {form.priority.charAt(0).toUpperCase() + form.priority.slice(1)}{" "}
              priority &nbsp;·&nbsp; {form.subject}
            </span>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            <button
              className="icon-btn"
              onClick={onClose}
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: 11,
                border: `1px solid ${theme.borderStrong}`,
                background: "transparent",
                color: theme.textMuted,
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 600,
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              className="gb"
              style={{
                flex: 2,
                padding: "12px",
                borderRadius: 11,
                border: "none",
                background: theme.btnGrad,
                color: theme.onPrimary,
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 800,
                boxShadow: `0 4px 18px rgba(${theme.primaryRgb},0.35)`,
              }}
            >
              {task ? "Update Task" : "Add Task ✨"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Pomodoro Timer ───────────────────────────────────────────────────────────
const POMODORO_PRESETS = [
  { label: "15 / 5", workMin: 15, breakMin: 5 },
  { label: "25 / 5", workMin: 25, breakMin: 5 },
  { label: "45 / 10", workMin: 45, breakMin: 10 },
  { label: "50 / 10", workMin: 50, breakMin: 10 },
];

function PomodoroModal({ durations, onSaveDurations, onClose }) {
  const { theme, glass } = useTheme();
  const [mode, setMode] = useState("work");
  const [timeLeft, setTimeLeft] = useState(durations.work);
  const [running, setRunning] = useState(false);
  const [sessions, setSessions] = useState(0);
  const [focusMinutes, setFocusMinutes] = useState(0);
  const [showSettings, setShowSettings] = useState(false);
  const [workInput, setWorkInput] = useState(String(Math.round(durations.work / 60)));
  const [breakInput, setBreakInput] = useState(String(Math.round(durations.break / 60)));
  const [settingsError, setSettingsError] = useState("");
  const modeRef = useRef(mode);
  const durationsRef = useRef(durations);
  modeRef.current = mode;
  durationsRef.current = durations;

  useEffect(() => {
    setWorkInput(String(Math.round(durations.work / 60)));
    setBreakInput(String(Math.round(durations.break / 60)));
  }, [durations.work, durations.break]);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          clearInterval(id);
          setRunning(false);
          const finishedMode = modeRef.current;
          const next = finishedMode === "work" ? "break" : "work";
          if (finishedMode === "work") {
            setSessions((s) => s + 1);
            setFocusMinutes((m) => m + Math.round(durationsRef.current.work / 60));
          }
          setMode(next);
          return durationsRef.current[next];
        }
        return t - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const switchMode = (m) => {
    setMode(m);
    setRunning(false);
    setTimeLeft(durations[m]);
  };
  const reset = () => {
    setRunning(false);
    setTimeLeft(durations[mode]);
  };

  const applyDurations = (workMin, breakMin) => {
    const next = { work: workMin * 60, break: breakMin * 60 };
    onSaveDurations(next);
    setRunning(false);
    setTimeLeft(next[mode]);
    setSettingsError("");
    setShowSettings(false);
  };

  const handleSaveCustom = (e) => {
    e.preventDefault();
    const w = parseInt(workInput, 10);
    const b = parseInt(breakInput, 10);
    if (isNaN(w) || w < 1 || w > 180) {
      setSettingsError("Focus must be between 1 and 180 min.");
      return;
    }
    if (isNaN(b) || b < 1 || b > 60) {
      setSettingsError("Break must be between 1 and 60 min.");
      return;
    }
    applyDurations(w, b);
  };

  const workMinsLabel = Math.round(durations.work / 60);
  const breakMinsLabel = Math.round(durations.break / 60);
  const activeDuration = durations[mode] || 1;
  const mins = String(Math.floor(timeLeft / 60)).padStart(2, "0");
  const secs = String(timeLeft % 60).padStart(2, "0");
  const progress = Math.min(1, Math.max(0, 1 - timeLeft / activeDuration));
  const R = 72,
    C = 2 * Math.PI * R;
  const accent = mode === "work" ? theme.primary : theme.breakAccent;

  const numInputStyle = {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 8,
    border: `1px solid ${theme.borderStrong}`,
    background: theme.surfaceSoft,
    color: theme.text,
    fontSize: 14,
    fontWeight: 700,
    textAlign: "center",
  };

  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 600,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: theme.overlayBg,
        animation: "fadeIn 0.16s ease",
        padding: 16,
      }}
    >
      <div
        className="asi theme-surface"
        style={{
          ...glass,
          background: theme.modalBg,
          borderRadius: 24,
          padding: "28px 32px",
          width: 360,
          maxWidth: "100%",
          border: `1px solid ${theme.borderStrong}`,
          textAlign: "center",
          boxShadow: theme.modalShadow,
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 18,
          }}
        >
          <div
            style={{
              fontWeight: 800,
              fontSize: 17,
              color: theme.text,
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Timer size={18} color={accent} /> Pomodoro
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={() => {
                setShowSettings((s) => !s);
                setSettingsError("");
              }}
              aria-label="Set custom timer duration"
              style={{
                height: 32,
                padding: "0 10px",
                borderRadius: 8,
                border: `1px solid ${showSettings ? theme.primary : theme.border}`,
                background: showSettings ? `rgba(${theme.primaryRgb},0.16)` : theme.surfaceSoft,
                color: showSettings ? theme.primarySoft : theme.textMuted,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: 12,
                fontWeight: 600,
              }}
            >
              <Edit3 size={13} /> Set Time
            </button>
            <button
              className="icon-btn"
              onClick={onClose}
              aria-label="Close Pomodoro timer"
              style={{
                width: 32,
                height: 32,
                borderRadius: 8,
                border: "1px solid transparent",
                background: theme.surfaceSoft,
                color: theme.textMuted,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={15} />
            </button>
          </div>
        </div>

        {/* Mode tabs */}
        <div
          style={{
            display: "flex",
            gap: 6,
            marginBottom: showSettings ? 14 : 22,
            background: theme.surfaceSoft,
            borderRadius: 11,
            padding: 4,
          }}
        >
          {[
            { id: "work", label: "🎯 Focus", dur: `${workMinsLabel} min` },
            { id: "break", label: "☕ Break", dur: `${breakMinsLabel} min` },
          ].map((m) => {
            const isActive = mode === m.id;
            return (
              <button
                key={m.id}
                onClick={() => switchMode(m.id)}
                style={{
                  flex: 1,
                  padding: "9px",
                  borderRadius: 9,
                  border: "none",
                  background: isActive ? theme.btnGrad : "transparent",
                  color: isActive ? theme.onPrimary : theme.textMuted,
                  cursor: "pointer",
                  fontSize: 13,
                  fontWeight: 700,
                  transition: "background-color .15s ease, color .15s ease",
                }}
              >
                {m.label}
                <br />
                <span style={{ fontSize: 10, opacity: isActive ? 0.85 : 0.7 }}>{m.dur}</span>
              </button>
            );
          })}
        </div>

        {/* Custom timer panel */}
        {showSettings && (
          <form
            onSubmit={handleSaveCustom}
            style={{
              marginBottom: 18,
              padding: 12,
              borderRadius: 14,
              background: theme.surfaceSubtle,
              border: `1px solid ${theme.border}`,
              textAlign: "left",
            }}
          >
            <div style={{ display: "flex", gap: 6, marginBottom: 10, flexWrap: "wrap" }}>
              {POMODORO_PRESETS.map((p) => {
                const selected = workMinsLabel === p.workMin && breakMinsLabel === p.breakMin;
                return (
                  <button
                    key={p.label}
                    type="button"
                    className="icon-btn"
                    onClick={() => applyDurations(p.workMin, p.breakMin)}
                    style={{
                      flex: 1,
                      minWidth: 56,
                      padding: "5px 6px",
                      borderRadius: 7,
                      border: `1px solid ${selected ? theme.primary : theme.border}`,
                      background: selected ? `rgba(${theme.primaryRgb},0.16)` : theme.surfaceSoft,
                      color: selected ? theme.primarySoft : theme.textMuted,
                      cursor: "pointer",
                      fontSize: 11,
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: theme.textSubtle, marginBottom: 4 }}>
                  Focus (min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={workInput}
                  onChange={(e) => {
                    setWorkInput(e.target.value);
                    setSettingsError("");
                  }}
                  style={numInputStyle}
                />
              </div>
              <div>
                <label style={{ display: "block", fontSize: 11, fontWeight: 600, color: theme.textSubtle, marginBottom: 4 }}>
                  Break (min)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={breakInput}
                  onChange={(e) => {
                    setBreakInput(e.target.value);
                    setSettingsError("");
                  }}
                  style={numInputStyle}
                />
              </div>
            </div>
            {settingsError && (
              <div style={{ fontSize: 11.5, color: theme.dangerText, marginBottom: 8 }}>
                ⚠ {settingsError}
              </div>
            )}
            <button
              type="submit"
              className="gb"
              style={{
                width: "100%",
                padding: "8px",
                borderRadius: 9,
                border: "none",
                background: theme.btnGrad,
                color: theme.onPrimary,
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 700,
              }}
            >
              Apply Timer
            </button>
          </form>
        )}

        {/* Ring */}
        <div
          style={{
            position: "relative",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 22,
          }}
        >
          <svg width={180} height={180} style={{ transform: "rotate(-90deg)" }}>
            <circle
              cx={90}
              cy={90}
              r={R}
              fill="none"
              stroke={theme.ringTrack}
              strokeWidth={9}
            />
            <circle
              cx={90}
              cy={90}
              r={R}
              fill="none"
              stroke={accent}
              strokeWidth={9}
              strokeLinecap="round"
              strokeDasharray={C}
              strokeDashoffset={C * (1 - progress)}
              style={{
                transition: "stroke-dashoffset 1s linear, stroke .4s ease",
              }}
            />
          </svg>
          <div style={{ position: "absolute", textAlign: "center" }}>
            <div
              style={{
                fontSize: 38,
                fontWeight: 900,
                letterSpacing: -2,
                color: theme.text,
              }}
            >
              {mins}:{secs}
            </div>
            <div
              style={{
                fontSize: 12,
                color: theme.textFaint,
                marginTop: 2,
              }}
            >
              {mode === "work" ? "Stay focused!" : "Take a rest"}
            </div>
          </div>
        </div>

        {/* Controls */}
        <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
          <button
            className="icon-btn"
            onClick={reset}
            style={{
              flex: 1,
              padding: "11px",
              borderRadius: 11,
              border: `1px solid ${theme.borderStrong}`,
              background: "transparent",
              color: theme.textMuted,
              cursor: "pointer",
              fontSize: 14,
              fontWeight: 600,
            }}
          >
            Reset
          </button>
          <button
            onClick={() => setRunning((r) => !r)}
            className="gb"
            style={{
              flex: 2,
              padding: "11px",
              borderRadius: 11,
              border: "none",
              background: running
                ? `linear-gradient(135deg,${theme.danger},#b91c1c)`
                : mode === "work"
                ? theme.btnGrad
                : `linear-gradient(135deg,${theme.breakAccent},${theme.breakEnd})`,
              color: running ? "#ffffff" : theme.onPrimary,
              cursor: "pointer",
              fontSize: 15,
              fontWeight: 800,
              boxShadow: `0 4px 18px ${accent}55`,
            }}
          >
            {running ? "⏸ Pause" : "▶ Start"}
          </button>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 18,
            fontSize: 13,
          }}
        >
          <div style={{ color: theme.textFaint }}>
            Sessions:{" "}
            <span style={{ color: theme.primarySoft, fontWeight: 800 }}>
              {sessions}
            </span>
          </div>
          <div style={{ color: theme.textFaint }}>
            Focus:{" "}
            <span style={{ color: theme.secondarySoft, fontWeight: 800 }}>
              {focusMinutes}m
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── AuthScreen ─────────────────────────────────────────────────────────────
function AuthScreen({ API_URL, authView, setAuthView, onLogin }) {
  const { theme, glass } = useTheme();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setError("Please fill in all fields.");
      return;
    }

    setError("");
    setLoading(true);

    try {
      const endpoint = authView === "login" ? "/auth/login" : "/auth/register";
      const res = await fetch(`${API_URL}${endpoint}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.msg || "Authentication failed");
      }

      onLogin(data.token, data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="afu"
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        width: "100%",
        minHeight: "100vh",
        padding: 20,
        zIndex: 10,
        position: "relative",
      }}
    >
      <div style={{ position: "fixed", top: 20, right: 20, zIndex: 50 }}>
        <ThemeSwitcher />
      </div>

      <div
        className="asi theme-surface"
        style={{
          ...glass,
          width: "100%",
          maxWidth: 420,
          borderRadius: 24,
          padding: "40px 32px",
          boxShadow: theme.modalShadow,
          textAlign: "center",
          border: `1px solid ${theme.borderStrong}`,
        }}
      >
        {/* Logo/Icon */}
        <div
          style={{
            width: 60,
            height: 60,
            borderRadius: 18,
            margin: "0 auto 20px",
            background: theme.logoGrad,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 32,
            boxShadow: `0 8px 24px rgba(${theme.primaryRgb},0.32)`,
          }}
        >
          📚
        </div>

        <h2
          style={{
            fontSize: 26,
            fontWeight: 800,
            margin: "0 0 8px",
            background: theme.headingGrad,
            WebkitBackgroundClip: "text",
            WebkitTextFillColor: "transparent",
          }}
        >
          {authView === "login" ? "Welcome back" : "Create your account"}
        </h2>
        <p
          style={{
            fontSize: 14,
            color: theme.textSubtle,
            margin: "0 0 32px",
          }}
        >
          {authView === "login"
            ? "Sign in to access your StudyFlow dashboard"
            : "Get started with your AI-powered study planner"}
        </p>

        {error && (
          <div
            style={{
              padding: "12px 16px",
              borderRadius: 12,
              background: `rgba(${theme.dangerRgb}, 0.12)`,
              border: `1px solid rgba(${theme.dangerRgb}, 0.28)`,
              color: theme.dangerText,
              fontSize: 13,
              textAlign: "left",
              marginBottom: 20,
              display: "flex",
              alignItems: "center",
              gap: 10,
              animation: "fadeIn 0.25s ease",
            }}
          >
            <span style={{ fontSize: 16 }}>⚠️</span>
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div style={{ textAlign: "left" }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: theme.textMuted,
                display: "block",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Email Address
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              style={{
                width: "100%",
                padding: "14px 16px",
                borderRadius: 12,
                border: `1px solid ${theme.borderStrong}`,
                background: theme.surfaceSoft,
                color: theme.text,
                fontSize: 15,
              }}
            />
          </div>

          <div style={{ textAlign: "left" }}>
            <label
              style={{
                fontSize: 12,
                fontWeight: 600,
                color: theme.textMuted,
                display: "block",
                marginBottom: 8,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
              }}
            >
              Password
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              style={{
                width: "100%",
                padding: "14px 16px",
                borderRadius: 12,
                border: `1px solid ${theme.borderStrong}`,
                background: theme.surfaceSoft,
                color: theme.text,
                fontSize: 15,
              }}
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="gb"
            style={{
              width: "100%",
              padding: 15,
              borderRadius: 12,
              border: "none",
              background: theme.btnGrad,
              color: theme.onPrimary,
              fontSize: 16,
              fontWeight: 700,
              cursor: "pointer",
              boxShadow: `0 4px 15px rgba(${theme.primaryRgb},0.32)`,
              marginTop: 10,
            }}
          >
            {loading ? "Please wait..." : authView === "login" ? "Sign In" : "Register"}
          </button>
        </form>

        <div style={{ marginTop: 28, fontSize: 14, color: theme.textSubtle }}>
          {authView === "login" ? (
            <>
              Don't have an account?{" "}
              <button
                onClick={() => {
                  setAuthView("register");
                  setError("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: theme.primarySoft,
                  cursor: "pointer",
                  fontWeight: 600,
                  padding: 0,
                  textDecoration: "underline",
                }}
              >
                Sign up free
              </button>
            </>
          ) : (
            <>
              Already have an account?{" "}
              <button
                onClick={() => {
                  setAuthView("login");
                  setError("");
                }}
                style={{
                  background: "none",
                  border: "none",
                  color: theme.primarySoft,
                  cursor: "pointer",
                  fontWeight: 600,
                  padding: 0,
                  textDecoration: "underline",
                }}
              >
                Sign in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
