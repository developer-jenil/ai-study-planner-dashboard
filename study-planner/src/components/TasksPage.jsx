import { memo } from "react";
import {
  Zap,
  Check,
  Clock,
  Edit3,
  Trash2,
  Repeat,
  StickyNote,
  Plus,
} from "lucide-react";
import { useTheme } from "./ThemeContext";
import {
  extractDateStr,
  getTaskId,
  isDailyTask,
  getDailyCompletionCount,
  isDailyCompletedOn,
  isTaskVisibleOnTasksPage,
  isTaskCompletedForDate,
  countInclusiveDays,
  formatDisplayDate,
  formatShortDate,
  diffDays,
  getTaskNote,
  getDailyNoteCount,
} from "../dailyTaskUtils";

export function Tasks({
  tasks,
  currentDate,
  filter,
  setFilter,
  toggleTask,
  deleteTask,
  setEditTask,
  setShowAddModal,
  onOpenTask,
}) {
  const { theme } = useTheme();
  const visibleTasks = (tasks || []).filter(isTaskVisibleOnTasksPage);
  const dynamicSubjects = Array.from(
    new Set(
      visibleTasks
        .map((t) => (typeof t.subject === "string" ? t.subject.trim() : ""))
        .filter(Boolean)
    )
  ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  const activeSubjectFilter =
    filter.subject === "all" || dynamicSubjects.includes(filter.subject)
      ? filter.subject
      : "all";

  const filtered = visibleTasks.filter((t) => {
    if (filter.priority !== "all" && t.priority !== filter.priority) return false;
    const taskSubject = typeof t.subject === "string" ? t.subject.trim() : "";
    if (activeSubjectFilter !== "all" && taskSubject !== activeSubjectFilter) return false;
    const isDone = isTaskCompletedForDate(t, currentDate);
    if (filter.status === "completed" && !isDone) return false;
    if (filter.status === "pending" && isDone) return false;
    return true;
  });

  const pending = filtered.filter((t) => !isTaskCompletedForDate(t, currentDate));
  const completed = filtered.filter((t) => isTaskCompletedForDate(t, currentDate));

  const selStyle = {
    background: theme.surfaceSoft,
    border: `1px solid ${theme.borderStrong}`,
    borderRadius: 999,
    color: theme.text,
    padding: "7px 14px",
    fontSize: 13,
    fontWeight: 600,
    cursor: "pointer",
    maxWidth: "100%",
    minWidth: 0,
  };

  return (
    <div style={{ minWidth: 0 }}>
      {/* Spatial Glass Filter Bar */}
      <div
        className="afu s1 theme-surface spatial-glass-card"
        style={{
          borderRadius: 18,
          padding: "13px 18px",
          marginBottom: 22,
          display: "flex",
          gap: 10,
          flexWrap: "wrap",
          alignItems: "center",
          minWidth: 0,
        }}
      >
        <div
          style={{
            width: 30,
            height: 30,
            borderRadius: "50%",
            background: `rgba(${theme.primaryRgb},0.16)`,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexShrink: 0,
          }}
        >
          <Zap size={14} color={theme.primarySoft} />
        </div>
        <span
          style={{
            fontSize: 12.5,
            color: theme.textSubtle,
            fontWeight: 700,
            letterSpacing: 0.5,
          }}
        >
          FILTER
        </span>
        <div style={{ width: 1, height: 18, background: theme.border }} />

        {[
          { key: "status", opts: ["all", "pending", "completed"] },
          { key: "priority", opts: ["all", "low", "medium", "high"] },
          { key: "subject", opts: ["all", ...dynamicSubjects] },
        ].map((f) => (
          <select
            key={f.key}
            aria-label={`Filter by ${f.key}`}
            value={f.key === "subject" ? activeSubjectFilter : filter[f.key]}
            onChange={(e) => setFilter((p) => ({ ...p, [f.key]: e.target.value }))}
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

        {(filter.status !== "all" || filter.priority !== "all" || activeSubjectFilter !== "all") && (
          <button
            type="button"
            onClick={() => setFilter({ status: "all", priority: "all", subject: "all" })}
            style={{
              padding: "6px 12px",
              borderRadius: 999,
              border: `1px solid ${theme.borderStrong}`,
              background: "transparent",
              color: theme.primarySoft,
              fontSize: 12,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            Clear
          </button>
        )}

        <div
          style={{
            marginLeft: "auto",
            display: "flex",
            alignItems: "center",
            gap: 10,
          }}
        >
          <span
            style={{
              fontSize: 12.5,
              fontWeight: 600,
              color: theme.textFaint,
              padding: "5px 11px",
              borderRadius: 999,
              background: theme.surfaceSubtle,
              border: `1px solid ${theme.borderSubtle}`,
            }}
          >
            {filtered.length} task{filtered.length !== 1 ? "s" : ""}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div
          className="afu s1 spatial-glass-card"
          style={{
            borderRadius: 24,
            textAlign: "center",
            padding: "64px 20px",
            color: theme.textFaint,
          }}
        >
          <div style={{ fontSize: 44, marginBottom: 14 }}>📭</div>
          <div style={{ fontSize: 17, fontWeight: 700, color: theme.text }}>
            No tasks found
          </div>
          <div style={{ fontSize: 13.5, marginTop: 6, color: theme.textSubtle }}>
            Try adjusting filters or add a new study task
          </div>
          {setShowAddModal && (
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="gb"
              style={{
                marginTop: 18,
                padding: "10px 18px",
                borderRadius: 999,
                border: "none",
                background: theme.btnGrad,
                color: theme.onPrimary,
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 6,
              }}
            >
              <Plus size={15} />
              Add Task
            </button>
          )}
        </div>
      ) : (
        <>
          {pending.length > 0 && (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  color: theme.textSubtle,
                  letterSpacing: 0.7,
                  marginBottom: 12,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: theme.primary,
                    boxShadow: `0 0 8px ${theme.primary}`,
                  }}
                />
                <span>PENDING — {pending.length}</span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,290px),1fr))",
                  gap: 14,
                  marginBottom: 26,
                }}
              >
                {pending.map((t, i) => (
                  <TaskCard
                    key={getTaskId(t)}
                    task={t}
                    currentDate={currentDate}
                    index={i}
                    toggleTask={toggleTask}
                    deleteTask={deleteTask}
                    setEditTask={setEditTask}
                    setShowAddModal={setShowAddModal}
                    onOpenTask={onOpenTask}
                  />
                ))}
              </div>
            </>
          )}
          {completed.length > 0 && (
            <>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  fontSize: 12,
                  fontWeight: 700,
                  color: theme.textFaint,
                  letterSpacing: 0.7,
                  marginBottom: 12,
                }}
              >
                <span
                  aria-hidden="true"
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: theme.statColors.completed,
                  }}
                />
                <span>COMPLETED — {completed.length}</span>
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill,minmax(min(100%,290px),1fr))",
                  gap: 14,
                }}
              >
                {completed.map((t, i) => (
                  <TaskCard
                    key={getTaskId(t)}
                    task={t}
                    currentDate={currentDate}
                    index={i}
                    toggleTask={toggleTask}
                    deleteTask={deleteTask}
                    setEditTask={setEditTask}
                    setShowAddModal={setShowAddModal}
                    onOpenTask={onOpenTask}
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

export const TaskCard = memo(function TaskCard({
  task,
  currentDate,
  index,
  toggleTask,
  deleteTask,
  setEditTask,
  setShowAddModal,
  onOpenTask,
}) {
  const { theme, glass } = useTheme();
  const isDaily = isDailyTask(task);
  const taskId = getTaskId(task);
  const isCompletedToday = isDaily ? isDailyCompletedOn(task, currentDate) : Boolean(task.completed);
  const isBeforeStart = isDaily && currentDate < task.startDate;
  const isEnded = isDaily && currentDate > task.endDate;
  const isDisplayCompleted = isDaily ? (isEnded || isCompletedToday) : isCompletedToday;
  const completionCount = isDaily ? getDailyCompletionCount(task) : 0;
  const totalScheduledDays = isDaily ? countInclusiveDays(task.startDate, task.endDate) : 0;
  const currentNote = getTaskNote(task, currentDate);
  const dailyNoteCount = isDaily ? getDailyNoteCount(task) : 0;
  const dueDateStr = !isDaily ? extractDateStr(task.deadline) : "";
  const daysLeft = !isDaily && dueDateStr ? diffDays(currentDate, dueDateStr) : 0;
  const isOverdue = !isDaily && Boolean(dueDateStr) && daysLeft < 0 && !isCompletedToday;
  const pc = theme.priority[task.priority] || theme.priority.medium;
  const canToggleToday = !isDaily || (!isBeforeStart && !isEnded);

  return (
    <div
      className={`afu s${Math.min(index + 1, 6)} task-card spatial-glass-card${
        isDisplayCompleted ? " task-card-completed" : ""
      }`}
      role="button"
      tabIndex={0}
      onClick={() => onOpenTask && onOpenTask(task, currentDate)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onOpenTask && onOpenTask(task, currentDate);
        }
      }}
      style={{
        ...glass,
        borderRadius: 20,
        padding: "17px 18px",
        border: `1px solid ${
          isOverdue ? `rgba(${theme.dangerRgb},0.38)` : theme.border
        }`,
        boxShadow: theme.glassCardShadow,
        opacity: isDisplayCompleted ? 0.72 : 1,
        position: "relative",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
      }}
    >
      {/* Left priority strip */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          bottom: 0,
          width: 3.5,
          background: pc,
          borderRadius: "20px 0 0 20px",
        }}
      />

      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, flex: 1, minWidth: 0 }}>
        {/* Checkbox */}
        <button
          type="button"
          disabled={!canToggleToday}
          onClick={(e) => {
            e.stopPropagation();
            if (canToggleToday) toggleTask(taskId, currentDate, { openNote: true });
          }}
          title={
            isBeforeStart
              ? `Starts on ${formatDisplayDate(task.startDate)}`
              : isEnded
              ? `Daily schedule ended on ${formatDisplayDate(task.endDate)}`
              : isDisplayCompleted
              ? "Mark incomplete"
              : "Mark complete"
          }
          aria-label={
            isBeforeStart
              ? "Scheduled for a future date"
              : isEnded
              ? "Daily schedule ended"
              : isDisplayCompleted
              ? "Mark incomplete"
              : "Mark complete"
          }
          style={{
            width: 24,
            height: 24,
            borderRadius: 8,
            flexShrink: 0,
            marginTop: 1,
            border: isDisplayCompleted ? "none" : `2px solid ${pc}`,
            background: isDisplayCompleted ? pc : "transparent",
            cursor: canToggleToday ? "pointer" : "not-allowed",
            opacity: canToggleToday ? 1 : 0.55,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            transition: "background-color .15s ease",
          }}
        >
          {isDisplayCompleted && <Check size={13} color={theme.onPrimary} strokeWidth={3} />}
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div
            className="wrap-anywhere"
            style={{
              fontWeight: 700,
              fontSize: 14.5,
              marginBottom: 6,
              textDecoration: isDisplayCompleted ? "line-through" : "none",
              color: isDisplayCompleted ? theme.textFaint : theme.textStrong,
              lineHeight: 1.4,
              overflowWrap: "anywhere",
            }}
          >
            {task.title}
          </div>
          {task.description && (
            <div
              className="wrap-anywhere"
              style={{
                fontSize: 12.5,
                color: theme.textSubtle,
                marginBottom: 8,
                whiteSpace: "pre-wrap",
                lineHeight: 1.45,
                overflowWrap: "anywhere",
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
                overflow: "hidden",
              }}
            >
              {task.description}
            </div>
          )}
          {currentNote && (
            <div
              title={currentNote}
              style={{
                fontSize: 11.5,
                color: isCompletedToday ? theme.statColors.completed : theme.textMuted,
                background: isCompletedToday
                  ? "rgba(34,197,94,0.10)"
                  : `rgba(${theme.primaryRgb},0.09)`,
                border: `1px solid ${
                  isCompletedToday
                    ? "rgba(34,197,94,0.28)"
                    : `rgba(${theme.primaryRgb},0.22)`
                }`,
                borderRadius: 9,
                padding: "6px 9px",
                marginBottom: 9,
                display: "flex",
                alignItems: "flex-start",
                gap: 6,
                lineHeight: 1.35,
              }}
            >
              <StickyNote size={12} style={{ flexShrink: 0, marginTop: 2 }} />
              <span
                className="wrap-anywhere"
                style={{
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                  display: "-webkit-box",
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: "vertical",
                  overflow: "hidden",
                  minWidth: 0,
                }}
              >
                <strong style={{ fontWeight: 700 }}>
                  {isCompletedToday ? "Learned: " : "Note: "}
                </strong>
                {currentNote}
              </span>
            </div>
          )}
          <div
            style={{
              display: "flex",
              gap: 6,
              flexWrap: "wrap",
              marginBottom: 12,
            }}
          >
            <span
              style={{
                padding: "3px 9px",
                borderRadius: 999,
                fontSize: 11,
                fontWeight: 700,
                background: pc + "24",
                color: pc,
              }}
            >
              {task.priority}
            </span>
            {task.subject && task.subject.trim() && (
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: 999,
                  fontSize: 11,
                  background: theme.surfaceSoft,
                  color: theme.textMuted,
                  fontWeight: 600,
                  maxWidth: "100%",
                  overflowWrap: "anywhere",
                }}
              >
                {task.subject.trim()}
              </span>
            )}
            {isDaily && (
              <span
                style={{
                  padding: "3px 9px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 700,
                  background: `rgba(${theme.primaryRgb},0.16)`,
                  color: theme.primarySoft,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <Repeat size={10} />
                Daily · {formatShortDate(task.startDate)}–{formatShortDate(task.endDate)}
              </span>
            )}
            {isDaily && dailyNoteCount > (currentNote ? 1 : 0) && (
              <span
                title={`This daily task has ${dailyNoteCount} saved note${dailyNoteCount === 1 ? "" : "s"}`}
                style={{
                  padding: "3px 9px",
                  borderRadius: 999,
                  fontSize: 11,
                  fontWeight: 600,
                  background: theme.surfaceSoft,
                  color: theme.textMuted,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                }}
              >
                <StickyNote size={10} />
                {dailyNoteCount} note{dailyNoteCount === 1 ? "" : "s"}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom bar: status left, daily completion count dead center, actions right */}
      <div
        style={{
          display: isDaily ? "grid" : "flex",
          gridTemplateColumns: isDaily ? "minmax(0, 1fr) auto minmax(0, 1fr)" : undefined,
          alignItems: "center",
          justifyContent: isDaily ? undefined : "space-between",
          gap: 8,
          marginTop: "auto",
          paddingLeft: isDaily ? 0 : 36,
        }}
      >
        <div
          style={{
            fontSize: 12,
            color: isOverdue
              ? theme.dangerText
              : isDisplayCompleted
              ? theme.primarySoft
              : theme.textSubtle,
            display: "flex",
            alignItems: "center",
            gap: 4,
            minWidth: 0,
          }}
        >
          <Clock size={12} style={{ flexShrink: 0 }} />
          <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {isDaily
              ? isEnded
                ? "✓ Ended"
                : isCompletedToday
                ? "✓ Done today"
                : isBeforeStart
                ? `Starts ${formatShortDate(task.startDate)}`
                : "⚡ Due today"
              : isCompletedToday
              ? "✓ Done"
              : isOverdue
              ? `Overdue by ${Math.abs(daysLeft)}d`
              : daysLeft === 0
              ? "⚡ Due today!"
              : `${daysLeft}d left`}
          </span>
        </div>

        {isDaily && (
          <div
            title={`Completed ${completionCount} day${completionCount === 1 ? "" : "s"} out of ${totalScheduledDays}`}
            aria-label={`Completed ${completionCount} times`}
            style={{
              minWidth: 28,
              height: 24,
              padding: "0 9px",
              borderRadius: 999,
              background:
                completionCount > 0 ? "rgba(34,197,94,0.18)" : theme.surfaceSoft,
              border: `1px solid ${
                completionCount > 0 ? "rgba(34,197,94,0.45)" : theme.borderStrong
              }`,
              color:
                completionCount > 0
                  ? theme.mode === "light"
                    ? "#15803d"
                    : "#4ade80"
                  : theme.textMuted,
              fontSize: 12,
              fontWeight: 800,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              justifySelf: "center",
              fontVariantNumeric: "tabular-nums",
            }}
          >
            {completionCount}
          </div>
        )}

        <div
          className="task-card-actions"
          style={{
            display: "flex",
            gap: 6,
            justifySelf: isDaily ? "end" : undefined,
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setEditTask(task);
              setShowAddModal(true);
            }}
            aria-label="Edit task"
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              border: `1px solid rgba(${theme.primaryRgb},0.28)`,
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
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              deleteTask(taskId);
            }}
            aria-label="Delete task"
            style={{
              width: 30,
              height: 30,
              borderRadius: "50%",
              border: `1px solid rgba(${theme.dangerRgb},0.28)`,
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
  );
});
