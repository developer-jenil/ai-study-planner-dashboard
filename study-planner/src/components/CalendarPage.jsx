import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Check,
  Repeat,
  StickyNote,
} from "lucide-react";
import { useTheme } from "./ThemeContext";
import {
  getLocalToday,
  getTaskId,
  isDailyTask,
  getDailyCalendarStatus,
  getTasksForCalendarDate,
  getTaskNote,
} from "../dailyTaskUtils";

export const DAILY_DOT_COLORS = {
  completed: "#22c55e",
  missed: "#ef4444",
  upcoming: "#94a3b8",
};

export function CalendarPage({ tasks, currentDate, onOpenTask }) {
  const { theme, glass } = useTheme();
  const [cur, setCur] = useState(new Date());
  const [selectedDay, setSelectedDay] = useState(null);
  const yr = cur.getFullYear(),
    mo = cur.getMonth();
  const firstDay = new Date(yr, mo, 1).getDay();
  const daysInMonth = new Date(yr, mo + 1, 0).getDate();
  const todayStr = currentDate || getLocalToday();

  const getDay = (d) => {
    const ds = `${yr}-${String(mo + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const dayTasks = getTasksForCalendarDate(tasks, ds);
    return { ds, dayTasks };
  };

  const cells = [];
  for (let i = 0; i < firstDay; i++) cells.push(null);
  for (let i = 1; i <= daysInMonth; i++) cells.push(i);

  return (
    <div
      className="afu s1"
      style={{ display: "flex", flexDirection: "column", gap: 18, width: "100%", minWidth: 0 }}
    >
      <div
        className="theme-surface calendar-card spatial-glass-card"
        style={{ ...glass, borderRadius: 24 }}
      >
        {/* Header */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginBottom: 20,
          }}
        >
          <button
            type="button"
            className="icon-btn"
            onClick={() => setCur(new Date(yr, mo - 1, 1))}
            aria-label="Previous month"
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: `1px solid ${theme.borderStrong}`,
              background: theme.surfaceSoft,
              color: theme.text,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <ChevronLeft size={18} />
          </button>
          <h2
            style={{
              margin: 0,
              fontSize: 20,
              fontWeight: 800,
              textAlign: "center",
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
            type="button"
            className="icon-btn"
            onClick={() => setCur(new Date(yr, mo + 1, 1))}
            aria-label="Next month"
            style={{
              width: 38,
              height: 38,
              borderRadius: "50%",
              border: `1px solid ${theme.borderStrong}`,
              background: theme.surfaceSoft,
              color: theme.text,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <ChevronRight size={18} />
          </button>
        </div>

        {/* Day headers */}
        <div className="calendar-day-headers">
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
                minWidth: 0,
                overflow: "hidden",
              }}
            >
              {d}
            </div>
          ))}
        </div>

        {/* Grid */}
        <div className="calendar-grid">
          {cells.map((day, i) => {
            if (!day) return <div key={i} style={{ minWidth: 0 }} />;
            const { ds, dayTasks } = getDay(day);
            const isToday = ds === todayStr;
            const isSelected = selectedDay === ds;
            return (
              <div
                key={i}
                className="cal-day-cell"
                onClick={() => setSelectedDay(isSelected ? null : ds)}
                style={{
                  minHeight: 82,
                  minWidth: 0,
                  overflow: "hidden",
                  borderRadius: 14,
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
                <div style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, width: "100%" }}>
                  {/* Desktop Title indicators */}
                  <div
                    className="calendar-task-titles"
                    style={{ display: "flex", flexDirection: "column", gap: 2, minWidth: 0, width: "100%" }}
                  >
                    {dayTasks.slice(0, 2).map((t) => {
                      const isDaily = isDailyTask(t);
                      const dailyStatus = isDaily ? getDailyCalendarStatus(t, ds, todayStr) : null;
                      const dotColor = isDaily ? DAILY_DOT_COLORS[dailyStatus] : null;
                      const pc = theme.priority[t.priority] || theme.priority.medium;
                      return (
                        <div
                          key={getTaskId(t)}
                          title={
                            isDaily
                              ? `${t.title} — ${
                                  dailyStatus === "completed"
                                    ? "Completed"
                                    : dailyStatus === "missed"
                                    ? "Not completed"
                                    : "Upcoming"
                                }${t.dismissed ? " (Dismissed)" : ""}`
                              : t.title
                          }
                          style={{
                            fontSize: 10,
                            padding: "2px 6px",
                            borderRadius: 6,
                            background: pc + "26",
                            color: pc,
                            fontWeight: 600,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 4,
                            minWidth: 0,
                            maxWidth: "100%",
                            overflow: "hidden",
                          }}
                        >
                          <span
                            style={{
                              flex: 1,
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                              minWidth: 0,
                            }}
                          >
                            {t.title}
                          </span>
                          {isDaily && (
                            <span
                              aria-label={dailyStatus}
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: "50%",
                                background: dotColor,
                                flexShrink: 0,
                                boxShadow:
                                  dailyStatus === "upcoming" ? "none" : `0 0 4px ${dotColor}99`,
                              }}
                            />
                          )}
                        </div>
                      );
                    })}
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
                    {dayTasks.map((t) => {
                      const isDaily = isDailyTask(t);
                      const dotColor = isDaily
                        ? DAILY_DOT_COLORS[getDailyCalendarStatus(t, ds, todayStr)]
                        : theme.priority[t.priority] || theme.priority.medium;
                      return (
                        <div
                          key={getTaskId(t)}
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: "50%",
                            background: dotColor,
                          }}
                        />
                      );
                    })}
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
            { c: theme.priority.high, l: "High priority", round: false },
            { c: theme.priority.medium, l: "Medium priority", round: false },
            { c: theme.priority.low, l: "Low priority", round: false },
            { c: DAILY_DOT_COLORS.completed, l: "Daily completed", round: true },
            { c: DAILY_DOT_COLORS.missed, l: "Daily not completed", round: true },
            { c: DAILY_DOT_COLORS.upcoming, l: "Daily upcoming", round: true },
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
                  borderRadius: x.round ? "50%" : 2,
                  background: x.c,
                }}
              />
              {x.l}
            </div>
          ))}
        </div>
      </div>

      {/* Selected day detail */}
      {selectedDay &&
        (() => {
          const dayTasks = getTasksForCalendarDate(tasks, selectedDay);
          return (
            <div
              className="afu s1 theme-surface spatial-glass-card"
              style={{
                ...glass,
                borderRadius: 20,
                padding: 20,
                border: `1px solid rgba(${theme.primaryRgb},0.25)`,
              }}
            >
              <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 14, color: theme.text }}>
                Tasks for{" "}
                {new Date(selectedDay + "T12:00:00").toLocaleDateString("en-US", {
                  weekday: "long",
                  month: "long",
                  day: "numeric",
                })}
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
                dayTasks.map((t) => {
                  const isDaily = isDailyTask(t);
                  const dailyStatus = isDaily
                    ? getDailyCalendarStatus(t, selectedDay, todayStr)
                    : null;
                  const dailyDotColor = isDaily ? DAILY_DOT_COLORS[dailyStatus] : null;
                  const isDone = isDaily ? dailyStatus === "completed" : Boolean(t.completed);
                  const pc = theme.priority[t.priority] || theme.priority.medium;
                  const dayNote = getTaskNote(t, selectedDay);
                  return (
                    <button
                      type="button"
                      key={getTaskId(t)}
                      className="cal-task-row-btn"
                      onClick={() => onOpenTask && onOpenTask(t, selectedDay)}
                      style={{
                        width: "100%",
                        textAlign: "left",
                        cursor: onOpenTask ? "pointer" : "default",
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 10,
                        padding: "11px 13px",
                        borderRadius: 14,
                        background: theme.surfaceSubtle,
                        marginBottom: 8,
                        border: `1px solid ${theme.borderSubtle}`,
                        minWidth: 0,
                      }}
                    >
                      <div
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: "50%",
                          background: pc,
                          flexShrink: 0,
                          marginTop: 5,
                        }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 7,
                            flexWrap: "wrap",
                          }}
                        >
                          <span
                            className="wrap-anywhere"
                            style={{
                              fontSize: 13.5,
                              fontWeight: 600,
                              textDecoration: isDone ? "line-through" : "none",
                              color: isDone ? theme.textFaint : theme.text,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {t.title}
                          </span>
                          {isDaily && (
                            <span
                              aria-label={`Daily task ${dailyStatus}`}
                              title={
                                dailyStatus === "completed"
                                  ? "Completed on this date"
                                  : dailyStatus === "missed"
                                  ? "Not completed on this date"
                                  : "Upcoming scheduled day"
                              }
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: dailyDotColor,
                                display: "inline-block",
                                flexShrink: 0,
                                boxShadow:
                                  dailyStatus === "upcoming"
                                    ? "none"
                                    : `0 0 6px ${dailyDotColor}99`,
                              }}
                            />
                          )}
                          {isDaily && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: "1px 7px",
                                borderRadius: 999,
                                background: `rgba(${theme.primaryRgb},0.14)`,
                                color: theme.primarySoft,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: 3,
                              }}
                            >
                              <Repeat size={9} />
                              Daily
                            </span>
                          )}
                          {isDaily && t.dismissed && (
                            <span
                              style={{
                                fontSize: 10,
                                fontWeight: 700,
                                padding: "1px 7px",
                                borderRadius: 999,
                                background: `rgba(${theme.dangerRgb},0.14)`,
                                color: theme.dangerText,
                              }}
                            >
                              Dismissed
                            </span>
                          )}
                        </div>
                        {t.description && (
                          <div
                            className="wrap-anywhere"
                            style={{
                              fontSize: 12,
                              color: theme.textSubtle,
                              marginTop: 4,
                              whiteSpace: "pre-wrap",
                              lineHeight: 1.4,
                              overflowWrap: "anywhere",
                            }}
                          >
                            {t.description}
                          </div>
                        )}
                        {dayNote && (
                          <div
                            className="wrap-anywhere"
                            style={{
                              fontSize: 11.5,
                              color: isDone ? theme.statColors.completed : theme.textMuted,
                              marginTop: 5,
                              display: "inline-flex",
                              alignItems: "flex-start",
                              gap: 5,
                              padding: "4px 8px",
                              borderRadius: 8,
                              background: isDone
                                ? "rgba(34,197,94,0.10)"
                                : `rgba(${theme.primaryRgb},0.08)`,
                              border: `1px solid ${
                                isDone
                                  ? "rgba(34,197,94,0.25)"
                                  : `rgba(${theme.primaryRgb},0.20)`
                              }`,
                              lineHeight: 1.35,
                              whiteSpace: "pre-wrap",
                              overflowWrap: "anywhere",
                              maxWidth: "100%",
                            }}
                          >
                            <StickyNote size={11} style={{ flexShrink: 0, marginTop: 2 }} />
                            <span>
                              <strong>{isDone ? "Learned: " : "Note: "}</strong>
                              {dayNote}
                            </span>
                          </div>
                        )}
                      </div>
                      {t.subject && t.subject.trim() && (
                        <span
                          style={{
                            fontSize: 11,
                            padding: "2px 8px",
                            borderRadius: 999,
                            background: theme.surfaceSoft,
                            color: theme.textMuted,
                            flexShrink: 0,
                          }}
                        >
                          {t.subject.trim()}
                        </span>
                      )}
                      {isDaily ? (
                        <span
                          style={{
                            fontSize: 11,
                            fontWeight: 700,
                            color: dailyDotColor,
                            flexShrink: 0,
                            marginTop: 2,
                          }}
                        >
                          {dailyStatus === "completed"
                            ? "Completed"
                            : dailyStatus === "missed"
                            ? "Missed"
                            : "Upcoming"}
                        </span>
                      ) : (
                        t.completed && (
                          <Check
                            size={13}
                            color={theme.priority.low}
                            style={{ flexShrink: 0, marginTop: 3 }}
                          />
                        )
                      )}
                    </button>
                  );
                })
              )}
            </div>
          );
        })()}
    </div>
  );
}
