import { useState, useMemo, useRef } from "react";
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
  Brain,
  Target,
  BookOpen,
  TrendingUp,
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Timer,
  CheckSquare,
  Calendar,
  Plus,
  Sparkles,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ListTodo,
} from "lucide-react";
import { useTheme } from "./ThemeContext";
import {
  getLocalToday,
  localDaysFromNow,
  extractDateStr,
  getTaskId,
  isDailyTask,
  isDailyCompletedOn,
  isDailyActiveOn,
  isTaskVisibleOnTasksPage,
  isIncludedInDailyProgress,
  isTaskCompletedForDate,
  isTaskOverdue,
  formatDisplayDate,
  formatShortDate,
  diffDays,
  getEarliestTrackedDate,
  buildProgressChartData,
} from "../dailyTaskUtils";

const PRIORITIES = ["low", "medium", "high"];

// ─── AI Study Plan Logic ─────────────────────────────────────────────────────
export function generateStudyPlan(tasks, todayStr = getLocalToday()) {
  const getDaysLeft = (t) => {
    if (isDailyTask(t)) return 0;
    const due = extractDateStr(t.deadline);
    return due ? diffDays(todayStr, due) : 0;
  };
  const score = (t) => {
    const priorityW = { high: 30, medium: 20, low: 10 }[t.priority] || 10;
    const daysLeft = getDaysLeft(t);
    return priorityW - Math.max(daysLeft, 0) * 2;
  };
  return (tasks || [])
    .filter((t) => {
      if (!isTaskVisibleOnTasksPage(t)) return false;
      if (isDailyTask(t)) {
        return isDailyActiveOn(t, todayStr) && !isDailyCompletedOn(t, todayStr);
      }
      return !t.completed;
    })
    .sort((a, b) => score(b) - score(a))
    .slice(0, 3)
    .map((t) => ({
      ...t,
      suggestedHours:
        t.priority === "high" ? 2 : t.priority === "medium" ? 1.5 : 1,
      daysLeft: getDaysLeft(t),
    }));
}

function MiniTelemetrySparkline({ variant, color, secondaryColor }) {
  if (variant === "bars") {
    const heights = [45, 78, 56, 92, 68, 84, 52, 74];
    return (
      <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" style={{ flexShrink: 0 }}>
        {heights.map((h, idx) => {
          const barH = Math.round((h / 100) * 26);
          return (
            <rect
              key={idx}
              x={idx * 10 + 1}
              y={29 - barH}
              width="5"
              height={barH}
              rx="2.5"
              fill={idx % 2 === 0 ? color : secondaryColor || color}
              opacity={idx % 2 === 0 ? 0.85 : 0.45}
            />
          );
        })}
      </svg>
    );
  }
  if (variant === "pulse") {
    return (
      <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" style={{ flexShrink: 0 }}>
        <path
          d="M2 20 L14 20 L20 11 L26 26 L33 6 L40 23 L48 15 L56 21 L64 13 L76 19"
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === "area") {
    return (
      <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" style={{ flexShrink: 0 }}>
        <defs>
          <linearGradient id="miniAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.45" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M2 26 C12 20, 20 24, 30 14 C40 6, 52 17, 62 9 L76 5 L76 30 L2 30 Z"
          fill="url(#miniAreaGrad)"
        />
        <path
          d="M2 26 C12 20, 20 24, 30 14 C40 6, 52 17, 62 9 L76 5"
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
    );
  }
  return (
    <svg width="78" height="32" viewBox="0 0 78 32" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        d="M2 21 C14 8, 26 28, 39 16 C52 5, 64 24, 76 13"
        fill="none"
        stroke={color}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function Dashboard({
  tasks = [],
  currentDate,
  setPage,
  onOpenTask,
  setShowPomodoro,
  setFilter,
  setShowAddModal,
}) {
  const { theme, glass } = useTheme();
  const stripRef = useRef(null);
  const [scheduleTab, setScheduleTab] = useState("ai"); // "ai" | "upcoming"
  const [rangeMode, setRangeMode] = useState("7d"); // "7d" | "30d" | "all" | "custom"
  const [showRangeFilter, setShowRangeFilter] = useState(false);
  const [customStart, setCustomStart] = useState(() => {
    const [cy, cm, cd] = currentDate.split("-").map(Number);
    return localDaysFromNow(-6, new Date(cy, cm - 1, cd));
  });
  const [customEnd, setCustomEnd] = useState(currentDate);

  const earliestDate = useMemo(
    () => getEarliestTrackedDate(tasks, currentDate),
    [tasks, currentDate]
  );

  const activeRange = useMemo(() => {
    const [cy, cm, cd] = currentDate.split("-").map(Number);
    const base = new Date(cy, cm - 1, cd);
    if (rangeMode === "7d") {
      return { start: localDaysFromNow(-6, base), end: currentDate, label: "Weekly Progress" };
    }
    if (rangeMode === "30d") {
      return { start: localDaysFromNow(-29, base), end: currentDate, label: "30-Day Progress" };
    }
    if (rangeMode === "all") {
      return { start: earliestDate, end: currentDate, label: "All-Time Progress" };
    }
    return { start: customStart, end: customEnd, label: "Custom Progress" };
  }, [rangeMode, currentDate, earliestDate, customStart, customEnd]);

  const isCustomInvalid =
    rangeMode === "custom" &&
    (!activeRange.start || !activeRange.end || activeRange.end < activeRange.start);

  const {
    totalCount,
    completed,
    pending,
    overdue,
    pct,
    dailyTasksCount,
    dailyDoneCount,
    dailyPct,
    plan,
    upcomingTasks,
    progressData,
    priorityData,
    subjectData,
    subjectSummaries,
  } = useMemo(() => {
    const visibleTasks = (tasks || []).filter(isTaskVisibleOnTasksPage);
    const comp = visibleTasks.filter((t) => isTaskCompletedForDate(t, currentDate)).length;
    const pend = visibleTasks.length - comp;
    const ov = visibleTasks.filter((t) => isTaskOverdue(t, currentDate)).length;
    const rate = visibleTasks.length ? Math.round((comp / visibleTasks.length) * 100) : 0;

    const dailyList = visibleTasks.filter((t) => isIncludedInDailyProgress(t, currentDate));
    const dailyDone = dailyList.filter((t) => isTaskCompletedForDate(t, currentDate)).length;
    const dailyRate = dailyList.length ? Math.round((dailyDone / dailyList.length) * 100) : 0;

    const prog = isCustomInvalid
      ? { points: [], totalDays: 0, totalCompleted: 0, averagePerDay: 0, bucketSize: 1, bestPoint: null }
      : buildProgressChartData(tasks, activeRange.start, activeRange.end, 3);

    const prio = PRIORITIES.map((p) => ({
      name: p.charAt(0).toUpperCase() + p.slice(1),
      value: visibleTasks.filter((t) => t.priority === p).length,
      color: theme.priority[p],
    })).filter((d) => d.value > 0);

    const uniqueSubjects = Array.from(
      new Set(
        visibleTasks
          .map((t) => (typeof t.subject === "string" ? t.subject.trim() : ""))
          .filter(Boolean)
      )
    ).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));

    const subj = uniqueSubjects
      .map((s, i) => ({
        subject: s.length > 8 ? s.slice(0, 8) : s,
        fullSubject: s,
        Tasks: visibleTasks.filter((t) => (t.subject || "").trim() === s).length,
        color: theme.subjectColors[i % theme.subjectColors.length],
      }))
      .filter((d) => d.Tasks > 0);

    const subjCards = uniqueSubjects.map((s, i) => {
      const list = visibleTasks.filter((t) => (t.subject || "").trim() === s);
      const doneInSubj = list.filter((t) => isTaskCompletedForDate(t, currentDate)).length;
      const pctSubj = list.length ? Math.round((doneInSubj / list.length) * 100) : 0;
      return {
        subject: s,
        total: list.length,
        done: doneInSubj,
        pct: pctSubj,
        color: theme.subjectColors[i % theme.subjectColors.length],
      };
    });

    const upcoming = visibleTasks
      .filter((t) => !isTaskCompletedForDate(t, currentDate))
      .map((t) => {
        const due = isDailyTask(t) ? currentDate : extractDateStr(t.deadline);
        const dLeft = due ? diffDays(currentDate, due) : 999;
        return { ...t, due, daysLeft: dLeft };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft)
      .slice(0, 4);

    return {
      totalCount: visibleTasks.length,
      completed: comp,
      pending: pend,
      overdue: ov,
      pct: rate,
      dailyTasksCount: dailyList.length,
      dailyDoneCount: dailyDone,
      dailyPct: dailyRate,
      plan: generateStudyPlan(visibleTasks, currentDate),
      upcomingTasks: upcoming,
      progressData: prog,
      priorityData: prio,
      subjectData: subj,
      subjectSummaries: subjCards,
    };
  }, [tasks, currentDate, activeRange.start, activeRange.end, isCustomInvalid, theme.priority, theme.subjectColors]);

  const handleSelectRangeMode = (mode) => {
    if (mode === "custom") {
      if (rangeMode !== "custom") {
        setCustomStart(activeRange.start || earliestDate);
        setCustomEnd(activeRange.end || currentDate);
      }
      setRangeMode("custom");
      setShowRangeFilter(true);
      return;
    }
    setRangeMode(mode);
    setShowRangeFilter(false);
  };

  const handleChartCardClick = (e) => {
    if (e.target.closest("button, input, label, select, a")) return;
    setShowRangeFilter((prev) => {
      const next = !prev;
      if (next && rangeMode !== "custom") {
        setCustomStart(activeRange.start || earliestDate);
        setCustomEnd(activeRange.end || currentDate);
      }
      return next;
    });
  };

  const scrollStrip = (dir) => {
    if (!stripRef.current) return;
    stripRef.current.scrollBy({ left: dir * 240, behavior: "smooth" });
  };

  const tooltipStyle = {
    background: theme.tooltipBg,
    border: `1px solid ${theme.borderStrong}`,
    borderRadius: 12,
    color: theme.text,
    fontSize: 13,
    boxShadow: theme.dropdownShadow,
  };

  const orbRadius = 74;
  const orbCircumference = 2 * Math.PI * orbRadius;
  const orbOffset = orbCircumference * (1 - dailyPct / 100);
  const innerRadius = 56;
  const innerCircumference = 2 * Math.PI * innerRadius;
  const innerOffset = innerCircumference * (1 - pct / 100);

  const statsCards = [
    {
      label: "Total Tasks",
      value: totalCount,
      sub: "All subjects",
      color: theme.statColors.total,
      icon: ListTodo,
      variant: "bars",
      accentPill: false,
    },
    {
      label: "Completed",
      value: completed,
      sub: `${pct}% rate`,
      color: theme.statColors.completed,
      icon: CheckCircle2,
      variant: "area",
      accentPill: true,
    },
    {
      label: "Pending",
      value: pending,
      sub: "To do",
      color: theme.statColors.pending,
      icon: Clock,
      variant: "wave",
      accentPill: false,
    },
    {
      label: "Overdue",
      value: overdue,
      sub: overdue > 0 ? "Needs attention" : "On track",
      color: theme.statColors.overdue,
      icon: AlertTriangle,
      variant: "pulse",
      accentPill: false,
      dangerTint: overdue > 0,
    },
  ];

  const activeScheduleList = scheduleTab === "ai" ? plan : upcomingTasks;
  const featuredTask = plan[0] || upcomingTasks[0] || null;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22, minWidth: 0 }}>
      {/* TOP SPATIAL 3-ZONE HERO */}
      <div className="spatial-dash-top">
        {/* ZONE 1: Left Study Focus / Telemetry Hero Focal Area */}
        <section
          className="afu s1 spatial-glass-card"
          style={{
            borderRadius: 24,
            padding: "22px 22px 20px",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            position: "relative",
            overflow: "hidden",
            minWidth: 0,
          }}
        >
          {/* Ambient focal glow inside hero */}
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              top: "24%",
              left: "50%",
              transform: "translateX(-50%)",
              width: 210,
              height: 210,
              borderRadius: "50%",
              background: `radial-gradient(circle, rgba(${theme.primaryRgb},0.22) 0%, transparent 70%)`,
              pointerEvents: "none",
            }}
          />

          <div style={{ position: "relative", zIndex: 1 }}>
            <h2
              style={{
                margin: 0,
                fontSize: 32,
                lineHeight: 1.06,
                fontWeight: 800,
                letterSpacing: "-0.03em",
                background: theme.headingGrad,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
              }}
            >
              Study
              <br />
              Overview
            </h2>
            <p
              style={{
                margin: "8px 0 0",
                fontSize: 12.5,
                color: theme.textSubtle,
                fontWeight: 500,
              }}
            >
              {formatDisplayDate(currentDate)} · {dailyDoneCount}/{dailyTasksCount} daily goals
            </p>
          </div>

          {/* Layered SVG + Glass Spatial Focus Telemetry Orb */}
          <div
            style={{
              position: "relative",
              zIndex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: "16px 0 12px",
            }}
          >
            <div
              style={{
                position: "relative",
                width: 196,
                height: 196,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* Outer glowing orbital halo */}
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  inset: 6,
                  borderRadius: "50%",
                  border: `1px solid rgba(${theme.primaryRgb},0.22)`,
                  boxShadow: `0 0 36px rgba(${theme.primaryRgb},0.22), inset 0 0 28px rgba(${theme.secondaryRgb},0.10)`,
                  background: theme.surfaceSubtle,
                }}
              />
              <svg width="188" height="188" viewBox="0 0 188 188" style={{ transform: "rotate(-90deg)" }}>
                <defs>
                  <linearGradient id="spatialOrbPrimary" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor={theme.primary} />
                    <stop offset="100%" stopColor={theme.secondary} />
                  </linearGradient>
                </defs>
                {/* Daily Progress Track & Ring */}
                <circle
                  cx="94"
                  cy="94"
                  r={orbRadius}
                  fill="none"
                  stroke={theme.ringTrack}
                  strokeWidth="10"
                />
                <circle
                  cx="94"
                  cy="94"
                  r={orbRadius}
                  fill="none"
                  stroke="url(#spatialOrbPrimary)"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={orbCircumference}
                  strokeDashoffset={orbOffset}
                  style={{ transition: "stroke-dashoffset 0.6s ease" }}
                />
                {/* Overall Completion Inner Ring */}
                <circle
                  cx="94"
                  cy="94"
                  r={innerRadius}
                  fill="none"
                  stroke={theme.borderSubtle}
                  strokeWidth="5"
                />
                <circle
                  cx="94"
                  cy="94"
                  r={innerRadius}
                  fill="none"
                  stroke={theme.statColors.completed}
                  strokeWidth="5"
                  strokeLinecap="round"
                  strokeDasharray={innerCircumference}
                  strokeDashoffset={innerOffset}
                  style={{ transition: "stroke-dashoffset 0.6s ease", opacity: 0.85 }}
                />
              </svg>
              {/* Center Readout */}
              <div
                style={{
                  position: "absolute",
                  textAlign: "center",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                }}
              >
                <span
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: theme.textFaint,
                  }}
                >
                  Daily Focus
                </span>
                <span
                  style={{
                    fontSize: 30,
                    fontWeight: 900,
                    lineHeight: 1.05,
                    color: theme.textStrong,
                    letterSpacing: "-0.03em",
                  }}
                >
                  {dailyPct}%
                </span>
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: theme.primarySoft,
                    marginTop: 2,
                  }}
                >
                  {pct}% overall
                </span>
              </div>
            </div>
          </div>

          {/* Bottom-left Floating Frosted Mini-Card with Quick-Launch Pomodoro */}
          <div
            style={{
              position: "relative",
              zIndex: 2,
              borderRadius: 16,
              padding: "11px 13px",
              background: theme.glassBgHover || theme.surfaceSoft,
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: theme.insetHighlight,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontSize: 11.5,
                  fontWeight: 700,
                  color: theme.text,
                }}
              >
                <Timer size={13} color={theme.primarySoft} style={{ flexShrink: 0 }} />
                <span>Focus Session</span>
              </div>
              <div style={{ fontSize: 11, color: theme.textSubtle, marginTop: 2 }}>
                {pending > 0 ? `${pending} task${pending === 1 ? "" : "s"} awaiting focus` : "Ready for deep study"}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowPomodoro?.(true)}
              className="gb"
              style={{
                padding: "7px 12px",
                borderRadius: 999,
                border: "none",
                background: theme.accentPillBg || theme.btnGrad,
                color: theme.onPrimary,
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              Start Timer
            </button>
          </div>
        </section>

        {/* ZONE 2: Center 2x2 Modular Glass Metric Cards */}
        <section
          className="afu s2"
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 12,
            minWidth: 0,
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "0 4px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: theme.primary,
                  boxShadow: `0 0 10px ${theme.primary}`,
                }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, color: theme.textStrong }}>
                Study Telemetry
              </span>
            </div>
            <span style={{ fontSize: 12, color: theme.textFaint, fontWeight: 600 }}>
              {totalCount} total tracked
            </span>
          </div>

          <div className="spatial-metrics-grid stats-grid-spatial" style={{ flex: 1 }}>
            {statsCards.map((s) => {
              const Icon = s.icon;
              return (
                <div
                  key={s.label}
                  className="hl spatial-glass-card"
                  style={{
                    borderRadius: 20,
                    padding: "16px 16px 14px",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                    gap: 14,
                    minWidth: 0,
                    borderColor: s.dangerTint
                      ? `rgba(${theme.dangerRgb},0.36)`
                      : theme.border,
                    background: s.dangerTint
                      ? `linear-gradient(155deg, rgba(${theme.dangerRgb},0.10), ${theme.glassBg})`
                      : theme.glassBg,
                  }}
                >
                  {/* Top row */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-start",
                      justifyContent: "space-between",
                      gap: 10,
                    }}
                  >
                    <div
                      style={{
                        width: 36,
                        height: 36,
                        borderRadius: "50%",
                        background: theme.surfaceSoft,
                        border: `1px solid ${theme.border}`,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        color: s.color,
                        flexShrink: 0,
                      }}
                    >
                      <Icon size={16} />
                    </div>
                    <div style={{ textAlign: "right", minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 700,
                          color: theme.textMuted,
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {s.label}
                      </div>
                      <div style={{ fontSize: 11, color: theme.textFaint, marginTop: 2 }}>
                        {s.sub}
                      </div>
                    </div>
                  </div>

                  {/* Bottom row: sparkline + value pill */}
                  <div
                    style={{
                      display: "flex",
                      alignItems: "flex-end",
                      justifyContent: "space-between",
                      gap: 8,
                    }}
                  >
                    <MiniTelemetrySparkline
                      variant={s.variant}
                      color={s.color}
                      secondaryColor={theme.secondary}
                    />
                    <div
                      className={s.accentPill ? "spatial-accent-pill" : undefined}
                      style={{
                        minWidth: 52,
                        padding: "7px 11px",
                        borderRadius: 14,
                        textAlign: "center",
                        fontSize: 20,
                        fontWeight: 900,
                        lineHeight: 1.05,
                        letterSpacing: "-0.02em",
                        background: s.accentPill
                          ? theme.accentPillBg
                          : s.dangerTint
                          ? `rgba(${theme.dangerRgb},0.20)`
                          : theme.surfaceSoft,
                        border: s.accentPill
                          ? "none"
                          : `1px solid ${
                              s.dangerTint
                                ? `rgba(${theme.dangerRgb},0.40)`
                                : theme.borderStrong
                            }`,
                        color: s.accentPill
                          ? theme.onPrimary
                          : s.dangerTint
                          ? theme.dangerText
                          : theme.textStrong,
                        flexShrink: 0,
                      }}
                    >
                      {s.value}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* ZONE 3: Right-Side Schedule / Upcoming & AI Study Plan Panel */}
        <section
          className="afu s3 spatial-glass-card"
          style={{
            borderRadius: 24,
            padding: "18px 18px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 12,
            minWidth: 0,
          }}
        >
          {/* Header + Mode Pills */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: theme.primary,
                  boxShadow: `0 0 10px ${theme.primary}`,
                }}
              />
              <span style={{ fontSize: 14, fontWeight: 700, color: theme.textStrong }}>
                My Study Schedule
              </span>
            </div>

            <div
              style={{
                display: "inline-flex",
                padding: 3,
                borderRadius: 999,
                background: theme.surfaceSoft,
                border: `1px solid ${theme.border}`,
              }}
            >
              {[
                { id: "ai", label: "AI Plan" },
                { id: "upcoming", label: "Upcoming" },
              ].map((t) => {
                const active = scheduleTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setScheduleTab(t.id)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      border: "none",
                      background: active ? theme.surfaceStrong : "transparent",
                      color: active ? theme.textStrong : theme.textSubtle,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Top Highlight Card */}
          <div
            style={{
              borderRadius: 16,
              padding: "12px 14px",
              background: theme.surfaceSoft,
              border: `1px solid ${theme.borderStrong}`,
              display: "flex",
              alignItems: "center",
              gap: 11,
              minWidth: 0,
            }}
          >
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                background: `rgba(${theme.primaryRgb},0.18)`,
                border: `1px solid rgba(${theme.primaryRgb},0.32)`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: theme.primarySoft,
                flexShrink: 0,
              }}
            >
              <Brain size={18} />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 11, color: theme.textFaint, fontWeight: 600 }}>
                {featuredTask ? "Next Priority Focus" : "Schedule Clear"}
              </div>
              <div
                className="wrap-anywhere"
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: theme.textStrong,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  marginTop: 2,
                }}
              >
                {featuredTask ? featuredTask.title : "All tasks completed!"}
              </div>
              <div style={{ fontSize: 11, color: theme.primarySoft, marginTop: 2 }}>
                {featuredTask
                  ? `${featuredTask.subject || "Study"} · ${
                      isDailyTask(featuredTask)
                        ? "Due today (daily)"
                        : featuredTask.daysLeft < 0
                        ? "Overdue"
                        : featuredTask.daysLeft === 0
                        ? "Due today"
                        : `${featuredTask.daysLeft}d left`
                    }`
                  : formatDisplayDate(currentDate)}
              </div>
            </div>
          </div>

          {/* Ranked AI Plan / Upcoming List */}
          <div
            style={{
              flex: 1,
              display: "flex",
              flexDirection: "column",
              gap: 8,
              minHeight: 150,
            }}
          >
            {activeScheduleList.length === 0 ? (
              <div
                style={{
                  flex: 1,
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  textAlign: "center",
                  padding: "18px 8px",
                  color: theme.textFaint,
                }}
              >
                <Sparkles size={24} color={theme.primarySoft} style={{ marginBottom: 8 }} />
                <div style={{ fontSize: 13.5, fontWeight: 700, color: theme.text }}>
                  All caught up!
                </div>
                <div style={{ fontSize: 12, marginTop: 3 }}>
                  No pending items right now.
                </div>
              </div>
            ) : (
              activeScheduleList.map((task, idx) => {
                const pc = theme.priority[task.priority] || theme.priority.medium;
                return (
                  <button
                    key={getTaskId(task)}
                    type="button"
                    className="plan-row"
                    onClick={() => onOpenTask?.(task, currentDate)}
                    style={{
                      width: "100%",
                      textAlign: "left",
                      display: "flex",
                      alignItems: "center",
                      gap: 10,
                      padding: "10px 12px",
                      borderRadius: 14,
                      background: theme.surfaceSubtle,
                      border: `1px solid ${theme.borderSubtle}`,
                      cursor: "pointer",
                      color: theme.text,
                      minWidth: 0,
                    }}
                  >
                    <div
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: "50%",
                        background: `rgba(${theme.primaryRgb},0.18)`,
                        color: theme.primarySoft,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: 12,
                        fontWeight: 800,
                        flexShrink: 0,
                      }}
                    >
                      {idx + 1}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 13,
                          fontWeight: 700,
                          color: theme.text,
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {task.title}
                      </div>
                      <div
                        style={{
                          fontSize: 11,
                          color: theme.textSubtle,
                          marginTop: 2,
                          display: "flex",
                          alignItems: "center",
                          gap: 5,
                          flexWrap: "wrap",
                        }}
                      >
                        {task.subject && <span>{task.subject}</span>}
                        {task.subject && <span>·</span>}
                        <span>
                          {isDailyTask(task)
                            ? "Daily"
                            : task.daysLeft < 0
                            ? "Overdue"
                            : task.daysLeft === 0
                            ? "Today"
                            : `${task.daysLeft}d`}
                        </span>
                        {scheduleTab === "ai" && task.suggestedHours && (
                          <>
                            <span>·</span>
                            <span style={{ color: theme.primarySoft, fontWeight: 700 }}>
                              {task.suggestedHours}h
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                    <span
                      style={{
                        padding: "2px 7px",
                        borderRadius: 999,
                        fontSize: 10,
                        fontWeight: 700,
                        background: pc + "24",
                        color: pc,
                        flexShrink: 0,
                      }}
                    >
                      {task.priority}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {/* Bottom Primary CTA */}
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              onClick={() => setPage?.("tasks")}
              className="gb"
              style={{
                flex: 1,
                padding: "10px 14px",
                borderRadius: 999,
                border: "none",
                background: theme.accentPillBg || theme.btnGrad,
                color: theme.onPrimary,
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 6,
                boxShadow: theme.btnShadow,
              }}
            >
              <span>View All Tasks</span>
              <ArrowUpRight size={15} />
            </button>
            {setShowAddModal && (
              <button
                type="button"
                onClick={() => setShowAddModal(true)}
                aria-label="Quick add task"
                title="Add Task"
                className="icon-btn"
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
                <Plus size={16} />
              </button>
            )}
          </div>
        </section>
      </div>

      {/* ANALYTICS ROW (Progress Area Chart + Priority & Subject Overview) */}
      <div className="charts-grid">
        {/* Progress Area Chart with History & Date-Range Filter */}
        <div
          className="afu s2 theme-surface spatial-glass-card"
          onClick={handleChartCardClick}
          title="Click to filter by custom start and end dates"
          style={{
            borderRadius: 22,
            padding: "20px 20px 14px",
            minWidth: 0,
            overflow: "hidden",
            cursor: "pointer",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: 10,
              flexWrap: "wrap",
              marginBottom: showRangeFilter ? 12 : 14,
            }}
          >
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: 15,
                  color: theme.text,
                  display: "flex",
                  alignItems: "center",
                  gap: 7,
                }}
              >
                <TrendingUp size={16} color={theme.primarySoft} style={{ flexShrink: 0 }} />
                <span>{activeRange.label}</span>
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: theme.textFaint,
                  marginTop: 3,
                }}
              >
                {isCustomInvalid
                  ? "Select a valid start and end date"
                  : `${formatDisplayDate(activeRange.start)} – ${formatDisplayDate(activeRange.end)} · ${
                      progressData.totalCompleted
                    } completed (${progressData.totalDays} day${progressData.totalDays === 1 ? "" : "s"})${
                      progressData.bucketSize > 1
                        ? ` · grouped by ${progressData.bucketSize}d`
                        : ""
                    }`}
              </div>
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                flexWrap: "wrap",
              }}
            >
              {[
                { id: "7d", label: "7D" },
                { id: "30d", label: "30D" },
                { id: "all", label: "All" },
              ].map((opt) => {
                const active = rangeMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleSelectRangeMode(opt.id)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 999,
                      border: `1px solid ${active ? theme.primary : theme.borderStrong}`,
                      background: active
                        ? `rgba(${theme.primaryRgb},0.20)`
                        : theme.surfaceSoft,
                      color: active ? theme.primarySoft : theme.textMuted,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {opt.label}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={() => {
                  if (showRangeFilter && rangeMode !== "custom") {
                    setShowRangeFilter(false);
                  } else {
                    handleSelectRangeMode("custom");
                  }
                }}
                aria-expanded={showRangeFilter}
                aria-label="Filter progress graph by date range"
                style={{
                  padding: "4px 10px",
                  borderRadius: 999,
                  border: `1px solid ${
                    showRangeFilter || rangeMode === "custom"
                      ? theme.primary
                      : theme.borderStrong
                  }`,
                  background:
                    showRangeFilter || rangeMode === "custom"
                      ? `rgba(${theme.primaryRgb},0.20)`
                      : theme.surfaceSoft,
                  color:
                    showRangeFilter || rangeMode === "custom"
                      ? theme.primarySoft
                      : theme.textMuted,
                  fontSize: 11.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 4,
                  whiteSpace: "nowrap",
                }}
              >
                <CalendarRange size={12} />
                <span>Filter</span>
              </button>
            </div>
          </div>

          {showRangeFilter && (
            <div
              style={{
                padding: "11px 13px",
                borderRadius: 14,
                background: theme.surfaceSubtle,
                border: `1px solid ${theme.borderStrong}`,
                marginBottom: 14,
                cursor: "default",
              }}
            >
              <div className="modal-two-col" style={{ gap: 10 }}>
                <div style={{ minWidth: 0 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: theme.textFaint,
                      marginBottom: 4,
                      textTransform: "uppercase",
                      letterSpacing: 0.4,
                    }}
                  >
                    Start Date
                  </label>
                  <input
                    type="date"
                    value={customStart}
                    max={customEnd || undefined}
                    onChange={(e) => {
                      setRangeMode("custom");
                      setCustomStart(e.target.value);
                    }}
                    style={{
                      width: "100%",
                      minWidth: 0,
                      padding: "7px 10px",
                      borderRadius: 9,
                      border: `1px solid ${theme.borderStrong}`,
                      background: theme.surfaceSoft,
                      color: theme.text,
                      fontSize: 12.5,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
                <div style={{ minWidth: 0 }}>
                  <label
                    style={{
                      display: "block",
                      fontSize: 11,
                      fontWeight: 700,
                      color: theme.textFaint,
                      marginBottom: 4,
                      textTransform: "uppercase",
                      letterSpacing: 0.4,
                    }}
                  >
                    End Date
                  </label>
                  <input
                    type="date"
                    value={customEnd}
                    min={customStart || undefined}
                    onChange={(e) => {
                      setRangeMode("custom");
                      setCustomEnd(e.target.value);
                    }}
                    style={{
                      width: "100%",
                      minWidth: 0,
                      padding: "7px 10px",
                      borderRadius: 9,
                      border: `1px solid ${theme.borderStrong}`,
                      background: theme.surfaceSoft,
                      color: theme.text,
                      fontSize: 12.5,
                      boxSizing: "border-box",
                    }}
                  />
                </div>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  marginTop: 9,
                  flexWrap: "wrap",
                }}
              >
                <span
                  style={{
                    fontSize: 11.5,
                    color: isCustomInvalid ? theme.dangerText : theme.textSubtle,
                    fontWeight: isCustomInvalid ? 600 : 500,
                  }}
                >
                  {isCustomInvalid
                    ? "⚠ Start date cannot be after end date."
                    : `Avg: ${progressData.averagePerDay}/day${
                        progressData.bestPoint
                          ? ` · Peak: ${progressData.bestPoint.Completed} on ${progressData.bestPoint.label}`
                          : ""
                      }`}
                </span>
                <div style={{ display: "flex", gap: 6 }}>
                  <button
                    type="button"
                    onClick={() => handleSelectRangeMode("all")}
                    style={{
                      padding: "4px 9px",
                      borderRadius: 8,
                      border: `1px solid ${theme.borderStrong}`,
                      background: theme.surfaceSoft,
                      color: theme.textMuted,
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Full History
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelectRangeMode("7d")}
                    style={{
                      padding: "4px 9px",
                      borderRadius: 8,
                      border: `1px solid ${theme.borderStrong}`,
                      background: theme.surfaceSoft,
                      color: theme.textMuted,
                      fontSize: 11.5,
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    Reset 7D
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowRangeFilter(false)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 8,
                      border: "none",
                      background: theme.btnGrad,
                      color: theme.onPrimary,
                      fontSize: 11.5,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    Done
                  </button>
                </div>
              </div>
            </div>
          )}

          {isCustomInvalid ? (
            <div
              style={{
                height: 210,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: theme.textFaint,
                fontSize: 13,
                textAlign: "center",
                padding: "0 12px",
              }}
            >
              Adjust the start and end dates above to view tasks completed in that range.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <AreaChart
                data={progressData.points}
                margin={{ top: 5, right: 8, bottom: 0, left: -20 }}
              >
                <defs>
                  <linearGradient id="gc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={theme.primary} stopOpacity={0.38} />
                    <stop offset="95%" stopColor={theme.primary} stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gt" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={theme.secondary} stopOpacity={0.22} />
                    <stop offset="95%" stopColor={theme.secondary} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={theme.gridStroke} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: theme.textSubtle, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  interval={progressData.points.length <= 7 ? 0 : "preserveStartEnd"}
                  minTickGap={22}
                />
                <YAxis
                  tick={{ fill: theme.textSubtle, fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  allowDecimals={false}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload || !payload.length) return null;
                    const point = payload[0].payload;
                    const uniqueTitles = Array.from(new Set(point.titles || []));
                    const shownTitles = uniqueTitles.slice(0, 4);
                    const extraCount = Math.max(0, uniqueTitles.length - shownTitles.length);
                    return (
                      <div
                        style={{
                          ...tooltipStyle,
                          padding: "9px 12px",
                          maxWidth: 240,
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 12.5, color: theme.text, marginBottom: 4 }}>
                          {point.fullLabel}
                        </div>
                        <div style={{ fontSize: 12, color: theme.primarySoft, fontWeight: 600 }}>
                          Completed: {point.Completed}
                        </div>
                        <div style={{ fontSize: 11.5, color: theme.secondarySoft }}>
                          Target: {point.Target}
                          {point.daysInBucket > 1 ? ` (${point.daysInBucket}d)` : ""}
                        </div>
                        {shownTitles.length > 0 && (
                          <div
                            style={{
                              marginTop: 6,
                              paddingTop: 5,
                              borderTop: `1px solid ${theme.borderSubtle}`,
                              display: "flex",
                              flexDirection: "column",
                              gap: 2,
                            }}
                          >
                            {shownTitles.map((title) => (
                              <div
                                key={title}
                                style={{
                                  fontSize: 11,
                                  color: theme.textMuted,
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                  whiteSpace: "nowrap",
                                }}
                              >
                                • {title}
                              </div>
                            ))}
                            {extraCount > 0 && (
                              <div style={{ fontSize: 10.5, color: theme.textFaint }}>
                                +{extraCount} more
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  }}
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
                  dot={
                    progressData.points.length <= 14
                      ? { fill: theme.primary, r: 4, strokeWidth: 0 }
                      : progressData.points.length <= 35
                      ? { fill: theme.primary, r: 2.5, strokeWidth: 0 }
                      : false
                  }
                  activeDot={{ r: 5 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Right Analytics Column: Priority Split Donut + Dynamic Subject Overview */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16, minWidth: 0 }}>
          {/* Priority Split Donut */}
          <div
            className="afu s3 theme-surface spatial-glass-card"
            style={{
              borderRadius: 22,
              padding: "18px 20px 14px",
              minWidth: 0,
              overflow: "hidden",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 10,
              }}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, color: theme.text }}>
                  Priority Split
                </div>
                <div style={{ fontSize: 12, color: theme.textFaint, marginTop: 2 }}>
                  Task breakdown
                </div>
              </div>
              <Target size={18} color={theme.secondary} />
            </div>

            {priorityData.length === 0 ? (
              <div style={{ padding: "24px 0", textAlign: "center", fontSize: 13, color: theme.textFaint }}>
                No tasks yet
              </div>
            ) : (
              <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap", justifyContent: "center" }}>
                <div style={{ width: 132, height: 132, flexShrink: 0 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={priorityData}
                        cx="50%"
                        cy="50%"
                        innerRadius={38}
                        outerRadius={58}
                        paddingAngle={4}
                        dataKey="value"
                        strokeWidth={0}
                        isAnimationActive={false}
                      >
                        {priorityData.map((d, i) => (
                          <Cell key={i} fill={d.color} />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={tooltipStyle} itemStyle={{ color: theme.text }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ flex: "1 1 110px", minWidth: 110 }}>
                  {priorityData.map((d) => (
                    <div
                      key={d.name}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 8,
                        marginBottom: 8,
                      }}
                    >
                      <div
                        style={{
                          width: 9,
                          height: 9,
                          borderRadius: "50%",
                          background: d.color,
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: 12.5, color: theme.textMuted, flex: 1 }}>
                        {d.name}
                      </span>
                      <span style={{ fontSize: 14, fontWeight: 800, color: d.color }}>
                        {d.value}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Subject Overview Bar Chart (Dynamic Subjects Only) */}
          {subjectData.length > 0 && (
            <div
              className="afu s4 theme-surface spatial-glass-card"
              style={{
                borderRadius: 22,
                padding: "18px 20px 14px",
                minWidth: 0,
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <div>
                  <div style={{ fontWeight: 700, fontSize: 15, color: theme.text }}>
                    Subject Overview
                  </div>
                  <div style={{ fontSize: 12, color: theme.textFaint, marginTop: 2 }}>
                    Tasks per subject
                  </div>
                </div>
                <BookOpen size={18} color={theme.priority.low} />
              </div>
              <ResponsiveContainer width="100%" height={126}>
                <BarChart
                  data={subjectData}
                  margin={{ top: 4, right: 4, bottom: 0, left: -24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={theme.gridStroke} />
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
        </div>
      </div>

      {/* BOTTOM ZONE: Horizontal Quick-Switch Card Strip */}
      <section className="afu s5" style={{ display: "flex", flexDirection: "column", gap: 12, minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            padding: "0 4px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              aria-hidden="true"
              style={{
                width: 8,
                height: 8,
                borderRadius: "50%",
                background: theme.primary,
                boxShadow: `0 0 10px ${theme.primary}`,
              }}
            />
            <span style={{ fontSize: 14, fontWeight: 700, color: theme.textStrong }}>
              Quick Focus &amp; Subjects
            </span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              type="button"
              onClick={() => scrollStrip(-1)}
              aria-label="Scroll cards left"
              className="icon-btn"
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSoft,
                color: theme.textMuted,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <ChevronLeft size={15} />
            </button>
            <button
              type="button"
              onClick={() => scrollStrip(1)}
              aria-label="Scroll cards right"
              className="icon-btn"
              style={{
                width: 30,
                height: 30,
                borderRadius: "50%",
                border: `1px solid ${theme.border}`,
                background: theme.surfaceSoft,
                color: theme.textMuted,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
              }}
            >
              <ChevronRight size={15} />
            </button>
          </div>
        </div>

        <div ref={stripRef} className="spatial-strip">
          {/* Core Workspace Quick-Switch Cards */}
          {[
            {
              key: "all-tasks",
              label: "All Tasks",
              sub: `${pending} pending · ${totalCount} total`,
              icon: CheckSquare,
              highlight: true,
              onClick: () => {
                setFilter?.({ priority: "all", subject: "all", status: "all" });
                setPage?.("tasks");
              },
            },
            {
              key: "calendar",
              label: "Calendar",
              sub: "History & daily dots",
              icon: Calendar,
              highlight: false,
              onClick: () => setPage?.("calendar"),
            },
            {
              key: "pomodoro",
              label: "Pomodoro",
              sub: "Deep focus timer",
              icon: Timer,
              highlight: false,
              onClick: () => setShowPomodoro?.(true),
            },
            {
              key: "add-task",
              label: "Add Task",
              sub: "Create study item",
              icon: Plus,
              highlight: false,
              onClick: () => setShowAddModal?.(true),
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <button
                key={card.key}
                type="button"
                onClick={card.onClick}
                className="hl spatial-glass-card"
                style={{
                  minWidth: 196,
                  flex: "0 0 auto",
                  borderRadius: 20,
                  padding: "14px",
                  textAlign: "left",
                  cursor: "pointer",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 14,
                  scrollSnapAlign: "start",
                  color: theme.text,
                  background: card.highlight
                    ? `linear-gradient(150deg, rgba(${theme.primaryRgb},0.18), ${theme.glassBg})`
                    : theme.glassBg,
                  borderColor: card.highlight
                    ? `rgba(${theme.primaryRgb},0.38)`
                    : theme.border,
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 12,
                      background: `rgba(${theme.primaryRgb},0.16)`,
                      color: theme.primarySoft,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                    }}
                  >
                    <Icon size={18} />
                  </div>
                  <span style={{ fontSize: 11, color: theme.textFaint, fontWeight: 600 }}>
                    {card.sub}
                  </span>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "6px 6px 6px 12px",
                    borderRadius: 999,
                    background: theme.surfaceSoft,
                    border: `1px solid ${theme.border}`,
                  }}
                >
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: theme.textStrong }}>
                    {card.label}
                  </span>
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 9,
                      background: card.highlight
                        ? theme.accentPillBg || theme.btnGrad
                        : theme.surfaceStrong,
                      color: card.highlight ? theme.onPrimary : theme.text,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      flexShrink: 0,
                    }}
                  >
                    <ArrowUpRight size={14} />
                  </span>
                </div>
              </button>
            );
          })}

          {/* Dynamic Subject Cards from visibleTasks (no hardcoded SUBJECTS, no "Other") */}
          {subjectSummaries.map((subj) => (
            <button
              key={subj.subject}
              type="button"
              onClick={() => {
                setFilter?.((prev) => ({ ...prev, subject: subj.subject }));
                setPage?.("tasks");
              }}
              className="hl spatial-glass-card"
              style={{
                minWidth: 196,
                flex: "0 0 auto",
                borderRadius: 20,
                padding: "14px",
                textAlign: "left",
                cursor: "pointer",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 14,
                scrollSnapAlign: "start",
                color: theme.text,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div
                  style={{
                    width: 38,
                    height: 38,
                    borderRadius: 12,
                    background: `${subj.color}22`,
                    border: `1px solid ${subj.color}44`,
                    color: subj.color,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <BookOpen size={17} />
                </div>
                <span style={{ fontSize: 11.5, color: theme.textSubtle, fontWeight: 700 }}>
                  {subj.done}/{subj.total} · {subj.pct}%
                </span>
              </div>

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "6px 6px 6px 12px",
                  borderRadius: 999,
                  background: theme.surfaceSoft,
                  border: `1px solid ${theme.border}`,
                  minWidth: 0,
                }}
              >
                <span
                  style={{
                    fontSize: 12.5,
                    fontWeight: 700,
                    color: theme.textStrong,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {subj.subject}
                </span>
                <span
                  style={{
                    width: 26,
                    height: 26,
                    borderRadius: 9,
                    background: theme.surfaceStrong,
                    color: theme.text,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexShrink: 0,
                  }}
                >
                  <ArrowUpRight size={14} />
                </span>
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
