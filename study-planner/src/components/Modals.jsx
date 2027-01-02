import { useState, useEffect, useRef, useMemo } from "react";
import {
  X,
  Timer,
  Edit3,
  Repeat,
  Ban,
  StickyNote,
} from "lucide-react";
import { useTheme } from "./ThemeContext";
import {
  getLocalToday,
  localDaysFromNow,
  extractDateStr,
  isDailyTask,
  getDailyCompletionCount,
  isDailyCompletedOn,
  getDailyLastCalendarDate,
  getDailyCalendarStatus,
  countInclusiveDays,
  enumerateDates,
  formatDisplayDate,
  formatShortDate,
  getTaskNote,
} from "../dailyTaskUtils";
import { DAILY_DOT_COLORS } from "./CalendarPage";

const PRIORITIES = ["low", "medium", "high"];

// ─── Task Modal ───────────────────────────────────────────────────────────────
export function TaskModal({ task, currentDate, existingSubjects = [], onClose, onSave }) {
  const { theme, glass } = useTheme();
  const todayStr = currentDate || getLocalToday();
  const existingDeadline = extractDateStr(task?.deadline) || todayStr;
  const existingStartDate = task?.startDate || todayStr;
  const existingEndDate = task?.endDate || localDaysFromNow(6);

  const [form, setForm] = useState({
    title: task?.title || "",
    priority: task?.priority || "medium",
    deadline: existingDeadline,
    subject: task?.subject || "",
    description: task?.description || "",
    isDaily: Boolean(task?.isDaily),
    startDate: existingStartDate,
    endDate: existingEndDate < existingStartDate ? existingStartDate : existingEndDate,
  });
  const [error, setError] = useState("");
  const [dateError, setDateError] = useState("");

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const scheduleDays = form.isDaily
    ? countInclusiveDays(form.startDate, form.endDate)
    : 0;

  const handleSave = () => {
    if (!form.title.trim()) {
      setError("Task title is required.");
      return;
    }
    if (form.isDaily) {
      if (!form.startDate || !form.endDate) {
        setDateError("Please choose both starting and ending dates.");
        return;
      }
      if (form.endDate < form.startDate) {
        setDateError("Ending date cannot be earlier than starting date.");
        return;
      }
      onSave({
        title: form.title.trim(),
        priority: form.priority,
        subject: form.subject.trim(),
        description: form.description,
        isDaily: true,
        startDate: form.startDate,
        endDate: form.endDate,
        deadline: form.endDate,
      });
      return;
    }
    onSave({
      title: form.title.trim(),
      priority: form.priority,
      subject: form.subject.trim(),
      description: form.description,
      isDaily: false,
      deadline: form.deadline || todayStr,
    });
  };

  const inputStyle = {
    width: "100%",
    padding: "11px 14px",
    borderRadius: 12,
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
      onClick={onClose}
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
        onClick={(e) => e.stopPropagation()}
        style={{
          ...glass,
          background: theme.modalBg,
          backdropFilter: theme.glassBlur || "blur(10px)",
          WebkitBackdropFilter: theme.glassBlur || "blur(10px)",
          borderRadius: 24,
          padding: "28px 30px",
          width: "100%",
          maxWidth: 468,
          maxHeight: "90vh",
          overflowY: "auto",
          border: `1px solid ${theme.borderStrong}`,
          boxShadow: theme.modalShadow,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 24,
            flexWrap: "wrap",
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
              {form.isDaily
                ? "Repeats every day after 12:00 AM"
                : task
                ? "Update task details"
                : "Add a new study task"}
            </div>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <label
              className="daily-checkbox-pill"
              title="Enable daily schedule from a starting date to an ending date"
              style={{
                borderRadius: 999,
                border: `1px solid ${
                  form.isDaily ? theme.primary : theme.borderStrong
                }`,
                background: form.isDaily
                  ? `rgba(${theme.primaryRgb},0.16)`
                  : theme.surfaceSoft,
                color: form.isDaily ? theme.primarySoft : theme.textMuted,
              }}
            >
              <input
                type="checkbox"
                checked={form.isDaily}
                onChange={(e) => {
                  const checked = e.target.checked;
                  setDateError("");
                  setForm((p) => ({
                    ...p,
                    isDaily: checked,
                    startDate: p.startDate || todayStr,
                    endDate:
                      p.endDate && p.endDate >= (p.startDate || todayStr)
                        ? p.endDate
                        : p.startDate || todayStr,
                  }));
                }}
                style={{ accentColor: theme.primary }}
              />
              <span>Daily Schedule</span>
            </label>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close modal"
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSoft,
                color: theme.textMuted,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <X size={16} />
            </button>
          </div>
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
              placeholder={
                form.isDaily
                  ? "e.g. Solve 2 DSA problems"
                  : "e.g. Complete calculus assignment"
              }
              style={inputStyle}
            />
            {error && (
              <div style={{ fontSize: 12, color: theme.dangerText, marginTop: 5 }}>
                ⚠ {error}
              </div>
            )}
          </div>

          <div className="modal-two-col">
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
                list={existingSubjects.length > 0 ? "subjects-datalist" : undefined}
                value={form.subject}
                onChange={(e) =>
                  setForm((p) => ({ ...p, subject: e.target.value }))
                }
                placeholder="Enter subject name"
                style={inputStyle}
              />
              {existingSubjects.length > 0 && (
                <datalist id="subjects-datalist">
                  {existingSubjects.map((s) => (
                    <option key={s} value={s} />
                  ))}
                </datalist>
              )}
            </div>
          </div>

          {form.isDaily ? (
            <div>
              <div className="modal-two-col">
                <div>
                  <label style={labelStyle}>Starting Date</label>
                  <input
                    type="date"
                    value={form.startDate}
                    min={task?.startDate && task.startDate < todayStr ? task.startDate : todayStr}
                    onChange={(e) => {
                      const nextStart = e.target.value;
                      setDateError("");
                      setForm((p) => ({
                        ...p,
                        startDate: nextStart,
                        endDate: p.endDate && p.endDate < nextStart ? nextStart : p.endDate,
                      }));
                    }}
                    style={inputStyle}
                  />
                </div>
                <div>
                  <label style={labelStyle}>Ending Date</label>
                  <input
                    type="date"
                    value={form.endDate}
                    min={form.startDate || todayStr}
                    onChange={(e) => {
                      setDateError("");
                      setForm((p) => ({ ...p, endDate: e.target.value }));
                    }}
                    style={inputStyle}
                  />
                </div>
              </div>
              {dateError && (
                <div style={{ fontSize: 12, color: theme.dangerText, marginTop: 6 }}>
                  ⚠ {dateError}
                </div>
              )}
            </div>
          ) : (
            <div>
              <label style={labelStyle}>Deadline</label>
              <input
                type="date"
                value={form.deadline}
                min={task && existingDeadline < todayStr ? existingDeadline : todayStr}
                onChange={(e) =>
                  setForm((p) => ({ ...p, deadline: e.target.value }))
                }
                style={inputStyle}
              />
            </div>
          )}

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

          {/* Priority / Schedule preview */}
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              background: `${theme.priority[form.priority]}15`,
              border: `1px solid ${theme.priority[form.priority]}35`,
              display: "flex",
              alignItems: "center",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <div
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: theme.priority[form.priority],
                flexShrink: 0,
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
              priority
              {form.subject.trim() ? ` · ${form.subject.trim()}` : ""}
              {form.isDaily && scheduleDays > 0
                ? ` · Daily: ${formatShortDate(form.startDate)} – ${formatShortDate(
                    form.endDate
                  )} (${scheduleDays} day${scheduleDays === 1 ? "" : "s"})`
                : ""}
            </span>
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 6 }}>
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              style={{
                flex: 1,
                padding: "12px",
                borderRadius: 999,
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
              type="button"
              onClick={handleSave}
              className="gb"
              style={{
                flex: 2,
                padding: "12px",
                borderRadius: 999,
                border: "none",
                background: theme.btnGrad,
                color: theme.onPrimary,
                cursor: "pointer",
                fontSize: 14,
                fontWeight: 800,
                boxShadow: `0 4px 18px rgba(${theme.primaryRgb},0.35)`,
              }}
            >
              {task
                ? "Update Task"
                : form.isDaily
                ? "Add Daily Task ✨"
                : "Add Task ✨"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Task Detail Modal ("Taskbox") ───────────────────────────────────────────
export function TaskDetailModal({
  task,
  focusDate,
  currentDate,
  notePrompt,
  onClose,
  onToggleComplete,
  onSaveNote,
  onToggleDismiss,
  onEdit,
}) {
  const { theme, glass } = useTheme();
  const isDaily = isDailyTask(task);
  const pc = theme.priority[task.priority] || theme.priority.medium;
  const targetDate = focusDate || currentDate;
  const isFutureDate = isDaily && targetDate > currentDate;
  const isCompletedForTarget = isDaily
    ? isDailyCompletedOn(task, targetDate)
    : Boolean(task.completed);
  const completionCount = isDaily ? getDailyCompletionCount(task) : 0;
  const totalDays = isDaily ? countInclusiveDays(task.startDate, task.endDate) : 0;
  const isBeforeStart = isDaily && targetDate < task.startDate;
  const canToggleDate = !isDaily || (!task.dismissed && !isFutureDate && !isBeforeStart);

  const savedNote = getTaskNote(task, targetDate);
  const [noteEnabled, setNoteEnabled] = useState(
    () => Boolean(savedNote) || Boolean(notePrompt)
  );
  const [noteDraft, setNoteDraft] = useState(() => savedNote);
  const [noteSavedFlash, setNoteSavedFlash] = useState(false);
  const noteInputRef = useRef(null);
  const noteSavedTimerRef = useRef(null);

  const effectiveNoteValue = noteEnabled ? noteDraft.trim() : "";
  const isNoteDirty = effectiveNoteValue !== savedNote.trim();

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    if (notePrompt && noteInputRef.current) {
      noteInputRef.current.focus();
    }
  }, [notePrompt]);

  useEffect(() => {
    return () => {
      if (noteSavedTimerRef.current) clearTimeout(noteSavedTimerRef.current);
    };
  }, []);

  const handleSaveNote = async (overrideValue) => {
    if (!onSaveNote) return;
    const valueToSave =
      overrideValue !== undefined ? overrideValue : effectiveNoteValue;
    await onSaveNote(targetDate, valueToSave);
    setNoteDraft(valueToSave);
    if (!valueToSave) {
      setNoteEnabled(false);
    }
    setNoteSavedFlash(true);
    if (noteSavedTimerRef.current) clearTimeout(noteSavedTimerRef.current);
    noteSavedTimerRef.current = setTimeout(() => setNoteSavedFlash(false), 2000);
  };

  const handlePrimaryClose = async () => {
    if (isNoteDirty) {
      await handleSaveNote();
    }
    onClose();
  };

  const scheduleStatus = useMemo(() => {
    if (!isDaily) return task.completed ? "Completed" : "Pending";
    if (task.dismissed) return "Permanently Dismissed";
    if (currentDate < task.startDate) return "Upcoming";
    if (currentDate > task.endDate) return "Schedule Ended";
    return isDailyCompletedOn(task, currentDate) ? "Completed Today" : "Active Today";
  }, [isDaily, task, currentDate]);

  const historyDates = useMemo(() => {
    if (!isDaily) return [];
    const lastCalendarDate = getDailyLastCalendarDate(task);
    if (!lastCalendarDate) return [];
    return enumerateDates(task.startDate, lastCalendarDate, 90);
  }, [isDaily, task]);

  return (
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 520,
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
        onClick={(e) => e.stopPropagation()}
        style={{
          ...glass,
          background: theme.modalBg,
          backdropFilter: theme.glassBlur || "blur(10px)",
          WebkitBackdropFilter: theme.glassBlur || "blur(10px)",
          borderRadius: 24,
          padding: "26px 28px",
          width: "100%",
          maxWidth: 508,
          maxHeight: "90vh",
          overflowY: "auto",
          border: `1px solid ${theme.borderStrong}`,
          boxShadow: theme.modalShadow,
        }}
      >
        {/* Header with top-right Permanent Dismiss checkbox for daily tasks */}
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 18,
            flexWrap: "wrap",
          }}
        >
          <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                marginBottom: 6,
                flexWrap: "wrap",
              }}
            >
              {isDaily ? (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 9px",
                    borderRadius: 999,
                    background: `rgba(${theme.primaryRgb},0.16)`,
                    color: theme.primarySoft,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4,
                  }}
                >
                  <Repeat size={11} /> Daily Scheduled Task
                </span>
              ) : (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "2px 9px",
                    borderRadius: 999,
                    background: theme.surfaceSoft,
                    color: theme.textMuted,
                  }}
                >
                  Study Task
                </span>
              )}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  padding: "2px 9px",
                  borderRadius: 999,
                  background: pc + "24",
                  color: pc,
                }}
              >
                {task.priority}
              </span>
              {task.subject && task.subject.trim() && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: "2px 9px",
                    borderRadius: 999,
                    background: theme.surfaceSoft,
                    color: theme.textMuted,
                  }}
                >
                  {task.subject.trim()}
                </span>
              )}
            </div>
            <h2
              className="wrap-anywhere"
              style={{
                margin: 0,
                fontSize: 19,
                fontWeight: 800,
                color: theme.text,
                lineHeight: 1.3,
                overflowWrap: "anywhere",
              }}
            >
              {task.title}
            </h2>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            {isDaily && (
              <label
                className="daily-checkbox-pill"
                title="Permanently stop this daily task from repeating while keeping calendar records"
                style={{
                  borderRadius: 999,
                  border: `1px solid ${
                    task.dismissed ? theme.danger : `rgba(${theme.dangerRgb},0.35)`
                  }`,
                  background: task.dismissed
                    ? `rgba(${theme.dangerRgb},0.18)`
                    : `rgba(${theme.dangerRgb},0.08)`,
                  color: theme.dangerText,
                }}
              >
                <input
                  type="checkbox"
                  checked={Boolean(task.dismissed)}
                  onChange={() => onToggleDismiss()}
                  style={{ accentColor: theme.danger }}
                />
                <span>Permanent Dismiss</span>
              </label>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close task details"
              style={{
                width: 34,
                height: 34,
                borderRadius: "50%",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSoft,
                color: theme.textMuted,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
              }}
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Post-toggle note prompt banner */}
        {notePrompt && (
          <div
            style={{
              padding: "10px 13px",
              borderRadius: 12,
              background:
                notePrompt === "completed"
                  ? "rgba(34,197,94,0.12)"
                  : `rgba(${theme.primaryRgb},0.10)`,
              border: `1px solid ${
                notePrompt === "completed"
                  ? "rgba(34,197,94,0.34)"
                  : `rgba(${theme.primaryRgb},0.30)`
              }`,
              color:
                notePrompt === "completed"
                  ? theme.statColors.completed
                  : theme.primarySoft,
              fontSize: 12.5,
              fontWeight: 600,
              lineHeight: 1.4,
              display: "flex",
              alignItems: "center",
              gap: 8,
              marginBottom: 16,
            }}
          >
            <StickyNote size={15} style={{ flexShrink: 0 }} />
            <span>
              {notePrompt === "completed"
                ? "Marked complete! Add a note below about what you learned, or click Close to skip."
                : "Marked incomplete. You can add a note below about why it wasn't completed."}
            </span>
          </div>
        )}

        {/* Dismissed notice */}
        {isDaily && task.dismissed && (
          <div
            style={{
              padding: "11px 13px",
              borderRadius: 12,
              background: `rgba(${theme.dangerRgb},0.12)`,
              border: `1px solid rgba(${theme.dangerRgb},0.32)`,
              color: theme.dangerText,
              fontSize: 12.5,
              lineHeight: 1.45,
              display: "flex",
              alignItems: "flex-start",
              gap: 9,
              marginBottom: 16,
            }}
          >
            <Ban size={16} style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              Permanently dismissed
              {task.dismissedAt ? ` on ${formatDisplayDate(task.dismissedAt)}` : ""}. This task
              is removed from your daily Tasks list, and all past records stay saved in the
              Calendar. Uncheck <strong>Permanent Dismiss</strong> above to restore it.
            </div>
          </div>
        )}

        {/* Description */}
        <div
          style={{
            padding: "13px 15px",
            borderRadius: 14,
            background: theme.surfaceSubtle,
            border: `1px solid ${theme.borderSubtle}`,
            marginBottom: 16,
          }}
        >
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: theme.textFaint,
              textTransform: "uppercase",
              letterSpacing: 0.5,
              marginBottom: 6,
            }}
          >
            Details
          </div>
          <div
            className="wrap-anywhere"
            style={{
              fontSize: 13.5,
              color: task.description ? theme.textMuted : theme.textFaint,
              whiteSpace: "pre-wrap",
              overflowWrap: "anywhere",
              lineHeight: 1.5,
            }}
          >
            {task.description || "No additional description provided."}
          </div>
        </div>

        {/* Schedule / Deadline grid */}
        {isDaily ? (
          <div
            className="modal-two-col"
            style={{
              gap: 10,
              marginBottom: 16,
            }}
          >
            {[
              { label: "Start Date", value: formatDisplayDate(task.startDate) },
              { label: "End Date", value: formatDisplayDate(task.endDate) },
              {
                label: "Times Completed",
                value: `${completionCount} / ${totalDays} day${totalDays === 1 ? "" : "s"}`,
              },
              { label: "Status", value: scheduleStatus },
            ].map((item) => (
              <div
                key={item.label}
                style={{
                  padding: "10px 13px",
                  borderRadius: 12,
                  background: theme.surfaceSoft,
                  border: `1px solid ${theme.borderSubtle}`,
                }}
              >
                <div style={{ fontSize: 11, color: theme.textFaint, fontWeight: 600 }}>
                  {item.label}
                </div>
                <div style={{ fontSize: 13.5, color: theme.text, fontWeight: 700, marginTop: 3 }}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div
            style={{
              padding: "10px 14px",
              borderRadius: 12,
              background: theme.surfaceSoft,
              border: `1px solid ${theme.borderSubtle}`,
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <span style={{ fontSize: 12.5, color: theme.textSubtle, fontWeight: 600 }}>
              Deadline
            </span>
            <span style={{ fontSize: 13.5, color: theme.text, fontWeight: 700 }}>
              {formatDisplayDate(extractDateStr(task.deadline))}
            </span>
          </div>
        )}

        {/* Completion checkbox */}
        <label
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "14px 16px",
            borderRadius: 14,
            background: isCompletedForTarget
              ? "rgba(34,197,94,0.14)"
              : theme.surfaceSoft,
            border: `1px solid ${
              isCompletedForTarget
                ? "rgba(34,197,94,0.42)"
                : theme.borderStrong
            }`,
            cursor: canToggleDate ? "pointer" : "not-allowed",
            opacity: canToggleDate ? 1 : 0.65,
            marginBottom: 14,
            userSelect: "none",
          }}
        >
          <input
            type="checkbox"
            checked={isCompletedForTarget}
            disabled={!canToggleDate}
            onChange={() => {
              if (canToggleDate) onToggleComplete(targetDate);
            }}
            style={{
              width: 18,
              height: 18,
              accentColor: "#22c55e",
              cursor: canToggleDate ? "pointer" : "not-allowed",
              margin: 0,
              flexShrink: 0,
            }}
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: theme.text }}>
              {isDaily
                ? `Completed for ${
                    targetDate === currentDate
                      ? "Today"
                      : formatDisplayDate(targetDate)
                  }`
                : "Mark task as completed"}
            </div>
            <div style={{ fontSize: 12, color: theme.textSubtle, marginTop: 2 }}>
              {isDaily
                ? task.dismissed
                  ? "Uncheck Permanent Dismiss above to update completion records."
                  : isFutureDate
                  ? `Appears automatically after 12:00 AM on ${formatDisplayDate(targetDate)}.`
                  : isBeforeStart
                  ? `This daily schedule starts on ${formatDisplayDate(task.startDate)}.`
                  : `Showing ${formatDisplayDate(targetDate)} · Total recorded: ${completionCount} day${
                      completionCount === 1 ? "" : "s"
                    }`
                : isCompletedForTarget
                ? "Checked off and recorded."
                : "Check to mark this task done."}
            </div>
          </div>
        </label>

        {/* Task Note Checkbox & Editor */}
        <div
          style={{
            borderRadius: 14,
            background: noteEnabled
              ? isCompletedForTarget
                ? "rgba(34,197,94,0.08)"
                : `rgba(${theme.primaryRgb},0.07)`
              : theme.surfaceSubtle,
            border: `1px solid ${
              noteEnabled
                ? isCompletedForTarget
                  ? "rgba(34,197,94,0.34)"
                  : `rgba(${theme.primaryRgb},0.32)`
                : theme.borderStrong
            }`,
            padding: "13px 16px",
            marginBottom: isDaily && historyDates.length > 0 ? 16 : 20,
            transition: "border-color 0.16s ease, background-color 0.16s ease",
          }}
        >
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 12,
              cursor: "pointer",
              userSelect: "none",
            }}
          >
            <input
              type="checkbox"
              checked={noteEnabled}
              onChange={(e) => {
                const checked = e.target.checked;
                setNoteEnabled(checked);
                setNoteSavedFlash(false);
                if (checked) {
                  setTimeout(() => noteInputRef.current?.focus(), 0);
                }
              }}
              style={{
                width: 17,
                height: 17,
                accentColor: isCompletedForTarget ? "#22c55e" : theme.primary,
                cursor: "pointer",
                margin: 0,
                flexShrink: 0,
              }}
            />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div
                style={{
                  fontSize: 13.5,
                  fontWeight: 700,
                  color: theme.text,
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  flexWrap: "wrap",
                }}
              >
                <StickyNote
                  size={14}
                  color={
                    isCompletedForTarget
                      ? theme.statColors.completed
                      : theme.primarySoft
                  }
                />
                <span>
                  {isDaily
                    ? `Add note for ${
                        targetDate === currentDate
                          ? "Today"
                          : formatDisplayDate(targetDate)
                      }`
                    : "Add note"}
                </span>
              </div>
              <div style={{ fontSize: 12, color: theme.textSubtle, marginTop: 2 }}>
                {isCompletedForTarget
                  ? "Write what you learned or key takeaways from this task."
                  : "Write the reason it wasn't completed, blockers, or notes."}
              </div>
            </div>
          </label>

          {noteEnabled ? (
            <div style={{ marginTop: 12 }}>
              <div
                style={{
                  fontSize: 11,
                  fontWeight: 700,
                  color: isCompletedForTarget
                    ? theme.statColors.completed
                    : theme.primarySoft,
                  textTransform: "uppercase",
                  letterSpacing: 0.5,
                  marginBottom: 6,
                }}
              >
                {isCompletedForTarget
                  ? "What I learned"
                  : "Reason not completed / Notes"}
              </div>
              <textarea
                ref={noteInputRef}
                value={noteDraft}
                onChange={(e) => {
                  setNoteDraft(e.target.value);
                  setNoteSavedFlash(false);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && isNoteDirty) {
                    e.preventDefault();
                    handleSaveNote();
                  }
                }}
                rows={3}
                placeholder={
                  isCompletedForTarget
                    ? "e.g. Understood recursion base cases and memoization; solved 3 practice problems..."
                    : "e.g. Ran out of time due to exam prep; will finish sections 2–3 tomorrow..."
                }
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  borderRadius: 12,
                  border: `1px solid ${theme.borderStrong}`,
                  background: theme.surfaceSoft,
                  color: theme.text,
                  fontSize: 13.5,
                  lineHeight: 1.45,
                  resize: "vertical",
                  fontFamily: "inherit",
                  boxSizing: "border-box",
                }}
              />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  marginTop: 9,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontSize: 11.5,
                    fontWeight: 600,
                    color: noteSavedFlash
                      ? theme.statColors.completed
                      : isNoteDirty
                      ? theme.statColors.pending
                      : theme.textFaint,
                  }}
                >
                  {noteSavedFlash
                    ? "✓ Note saved"
                    : isNoteDirty
                    ? "Unsaved changes"
                    : savedNote
                    ? "Saved"
                    : "Optional · Ctrl+Enter to save"}
                </span>
                <button
                  type="button"
                  disabled={!isNoteDirty}
                  onClick={() => handleSaveNote()}
                  style={{
                    padding: "7px 14px",
                    borderRadius: 999,
                    border: "none",
                    background: isNoteDirty
                      ? isCompletedForTarget
                        ? "#16a34a"
                        : theme.btnGrad
                      : theme.surfaceStrong,
                    color: isNoteDirty
                      ? isCompletedForTarget
                        ? "#ffffff"
                        : theme.onPrimary
                      : theme.textFaint,
                    cursor: isNoteDirty ? "pointer" : "not-allowed",
                    fontSize: 12.5,
                    fontWeight: 700,
                  }}
                >
                  Save Note
                </button>
              </div>
            </div>
          ) : savedNote ? (
            <div
              style={{
                marginTop: 10,
                paddingTop: 10,
                borderTop: `1px solid ${theme.borderSubtle}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <span style={{ fontSize: 12, color: theme.dangerText }}>
                Unchecked — your saved note will be removed on save.
              </span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => {
                    setNoteEnabled(true);
                    setNoteDraft(savedNote);
                  }}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 999,
                    border: `1px solid ${theme.borderStrong}`,
                    background: theme.surfaceSoft,
                    color: theme.text,
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                  }}
                >
                  Keep Note
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveNote("")}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 999,
                    border: "none",
                    background: `rgba(${theme.dangerRgb},0.18)`,
                    color: theme.dangerText,
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 700,
                  }}
                >
                  Remove Note
                </button>
              </div>
            </div>
          ) : null}
        </div>

        {/* Daily history dots */}
        {isDaily && historyDates.length > 0 && (
          <div style={{ marginBottom: 20 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: theme.textFaint,
                textTransform: "uppercase",
                letterSpacing: 0.5,
                marginBottom: 8,
              }}
            >
              Daily Completion Record
            </div>
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                maxHeight: 116,
                overflowY: "auto",
                padding: 2,
              }}
            >
              {historyDates.map((ds) => {
                const status = getDailyCalendarStatus(task, ds, currentDate);
                const dotColor = DAILY_DOT_COLORS[status];
                const dsNote = getTaskNote(task, ds);
                return (
                  <div
                    key={ds}
                    title={`${formatDisplayDate(ds)} — ${
                      status === "completed"
                        ? "Completed"
                        : status === "missed"
                        ? "Not completed"
                        : "Upcoming"
                    }${dsNote ? `\nNote: ${dsNote}` : ""}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      padding: "4px 8px",
                      borderRadius: 999,
                      fontSize: 11,
                      fontWeight: 600,
                      background: theme.surfaceSubtle,
                      border: `1px solid ${
                        ds === targetDate ? theme.primary : theme.borderSubtle
                      }`,
                      color: theme.textMuted,
                    }}
                  >
                    <span>{formatShortDate(ds)}</span>
                    {dsNote && (
                      <StickyNote
                        size={10}
                        color={
                          status === "completed"
                            ? theme.statColors.completed
                            : theme.primarySoft
                        }
                      />
                    )}
                    <span
                      style={{
                        width: 7,
                        height: 7,
                        borderRadius: "50%",
                        background: dotColor,
                        display: "inline-block",
                      }}
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Footer */}
        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            className="icon-btn"
            onClick={onEdit}
            style={{
              flex: 1,
              padding: "11px",
              borderRadius: 999,
              border: `1px solid ${theme.borderStrong}`,
              background: theme.surfaceSoft,
              color: theme.text,
              cursor: "pointer",
              fontSize: 13.5,
              fontWeight: 700,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Edit3 size={14} /> Edit Task
          </button>
          <button
            type="button"
            onClick={handlePrimaryClose}
            className="gb"
            style={{
              flex: 1,
              padding: "11px",
              borderRadius: 999,
              border: "none",
              background: theme.btnGrad,
              color: theme.onPrimary,
              cursor: "pointer",
              fontSize: 13.5,
              fontWeight: 800,
            }}
          >
            {isNoteDirty ? "Save & Close" : "Close"}
          </button>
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

export function PomodoroModal({ durations, onSaveDurations, onClose }) {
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
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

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
  const R = 74,
    C = 2 * Math.PI * R;
  const accent = mode === "work" ? theme.primary : theme.breakAccent;

  const numInputStyle = {
    width: "100%",
    padding: "8px 10px",
    borderRadius: 10,
    border: `1px solid ${theme.borderStrong}`,
    background: theme.surfaceSoft,
    color: theme.text,
    fontSize: 14,
    fontWeight: 700,
    textAlign: "center",
  };

  return (
    <div
      onClick={onClose}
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
        onClick={(e) => e.stopPropagation()}
        style={{
          ...glass,
          background: theme.modalBg,
          backdropFilter: theme.glassBlur || "blur(10px)",
          WebkitBackdropFilter: theme.glassBlur || "blur(10px)",
          borderRadius: 26,
          padding: "28px 32px",
          width: 372,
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
                padding: "0 11px",
                borderRadius: 999,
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
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close Pomodoro timer"
              style={{
                width: 32,
                height: 32,
                borderRadius: "50%",
                border: `1px solid ${theme.border}`,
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
            borderRadius: 999,
            padding: 4,
            border: `1px solid ${theme.border}`,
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
                type="button"
                onClick={() => switchMode(m.id)}
                style={{
                  flex: 1,
                  padding: "8px 10px",
                  borderRadius: 999,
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
              borderRadius: 16,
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
                      borderRadius: 999,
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
            <div className="modal-two-col" style={{ gap: 10, marginBottom: 10 }}>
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
                borderRadius: 999,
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
          <svg width={186} height={186} style={{ transform: "rotate(-90deg)" }}>
            <circle
              cx={93}
              cy={93}
              r={R}
              fill="none"
              stroke={theme.ringTrack}
              strokeWidth={9}
            />
            <circle
              cx={93}
              cy={93}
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
            type="button"
            className="icon-btn"
            onClick={reset}
            style={{
              flex: 1,
              padding: "11px",
              borderRadius: 999,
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
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="gb"
            style={{
              flex: 2,
              padding: "11px",
              borderRadius: 999,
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
