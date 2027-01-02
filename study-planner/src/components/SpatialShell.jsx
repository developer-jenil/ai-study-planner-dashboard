import { useState, useEffect, useMemo, useRef } from "react";
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Bell,
  Plus,
  X,
  Timer,
  LogOut,
  Search,
  Sparkles,
  Sun,
  Leaf,
  Sunset,
  Terminal,
  AlertCircle,
  ArrowUpRight,
  Menu,
  BookOpen,
} from "lucide-react";
import { useTheme, THEMES, getNextThemeId } from "./ThemeContext";
import {
  getTaskId,
  isTaskVisibleOnTasksPage,
  isTaskCompletedForDate,
  isDailyTask,
  formatShortDate,
  extractDateStr,
} from "../dailyTaskUtils";

const THEME_ICONS = {
  spatial: Sparkles,
  sunset: Sunset,
  emerald: Leaf,
  lime: Terminal,
  ivory: Sun,
};

export function ThemeSwitcher({ compact = false }) {
  const { theme, cycleTheme } = useTheme();
  const nextTheme = THEMES[getNextThemeId(theme.id)];
  const Icon = THEME_ICONS[theme.id] || Sparkles;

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
        borderRadius: 999,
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
          width: 11,
          height: 11,
          borderRadius: "50%",
          background: theme.logoGrad,
          boxShadow: `0 0 0 2px ${theme.border}`,
          flexShrink: 0,
        }}
      />
      <Icon size={15} color={theme.primarySoft} style={{ flexShrink: 0 }} />
      {!compact && <span className="theme-label">{theme.label}</span>}
    </button>
  );
}

export function SpatialRail({
  page,
  setPage,
  pendingCount = 0,
  dailyTasks = [],
  dailyDone = 0,
  onOpenPomodoro,
  onLogout,
  sidebarOpen,
  setSidebarOpen,
}) {
  const { theme } = useTheme();
  const nav = [
    { id: "dashboard", icon: LayoutDashboard, label: "Dashboard" },
    { id: "tasks", icon: CheckSquare, label: "Tasks" },
    { id: "calendar", icon: Calendar, label: "Calendar" },
  ];

  const totalDaily = Array.isArray(dailyTasks) ? dailyTasks.length : 0;
  const dailyPct = totalDaily > 0 ? Math.round((dailyDone / totalDaily) * 100) : 0;
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - dailyPct / 100);

  const handleNavClick = (id) => {
    setPage?.(id);
    if (typeof window !== "undefined" && window.innerWidth <= 768) {
      setSidebarOpen?.(false);
    }
  };

  return (
    <aside
      aria-label="Primary navigation rail"
      className={`app-sidebar spatial-rail ${sidebarOpen ? "sidebar-open" : "sidebar-closed"}`}
      style={{
        background: theme.railBg || theme.sidebar,
        borderRight: `1px solid ${theme.borderSubtle}`,
      }}
    >
      {/* Mobile Drawer Header */}
      <div
        className="spatial-rail-drawer-head"
        style={{
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          width: "100%",
          paddingBottom: 16,
          marginBottom: 12,
          borderBottom: `1px solid ${theme.borderSubtle}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <div
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: theme.logoGrad,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: theme.onPrimary,
              boxShadow: `0 6px 18px rgba(${theme.primaryRgb},0.35)`,
              flexShrink: 0,
            }}
          >
            <BookOpen size={18} />
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontWeight: 800,
                fontSize: 16,
                background: theme.brandGrad,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                whiteSpace: "nowrap",
              }}
            >
              StudyFlow
            </div>
            <div style={{ fontSize: 11, color: theme.textFaint }}>Spatial Planner</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen?.(false)}
          aria-label="Close navigation menu"
          className="icon-btn"
          style={{
            width: 34,
            height: 34,
            borderRadius: "50%",
            border: `1px solid ${theme.border}`,
            background: theme.surfaceSoft,
            color: theme.textMuted,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            flexShrink: 0,
          }}
        >
          <X size={16} />
        </button>
      </div>

      {/* Desktop Top Spatial Emblem */}
      <button
        type="button"
        onClick={() => handleNavClick("dashboard")}
        title="StudyFlow Home"
        aria-label="StudyFlow Home"
        className="spatial-rail-btn gb"
        style={{
          border: `1px solid rgba(${theme.primaryRgb},0.35)`,
          background: theme.logoGrad,
          color: theme.onPrimary,
          display: "flex",
          alignItems: "center",
          cursor: "pointer",
          marginBottom: 20,
          boxShadow: `0 6px 20px rgba(${theme.primaryRgb},0.36)`,
          flexShrink: 0,
        }}
      >
        <BookOpen size={19} style={{ flexShrink: 0 }} />
        <span className="spatial-rail-label" style={{ fontSize: 14, fontWeight: 800 }}>
          StudyFlow
        </span>
      </button>

      {/* Main Navigation Icons */}
      <nav
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          width: "100%",
          overflowY: "auto",
        }}
      >
        {nav.map((item) => {
          const active = page === item.id;
          return (
            <button
              key={item.id}
              type="button"
              title={item.label}
              aria-label={item.label}
              aria-current={active ? "page" : undefined}
              className={`spatial-rail-btn ${active ? "" : "nav-item-btn"}`}
              onClick={() => handleNavClick(item.id)}
              style={{
                display: "flex",
                alignItems: "center",
                border: active
                  ? `1px solid rgba(${theme.primaryRgb},0.55)`
                  : `1px solid ${theme.borderSubtle}`,
                background: active ? theme.navActiveBg : theme.surfaceSubtle,
                color: active ? theme.primarySoft : theme.textMuted,
                cursor: "pointer",
                position: "relative",
                boxShadow: active
                  ? `0 0 18px rgba(${theme.primaryRgb},0.28), ${theme.insetHighlight || ""}`
                  : "none",
                transition: "background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease",
                flexShrink: 0,
              }}
            >
              <item.icon size={19} style={{ flexShrink: 0 }} />
              <span
                className="spatial-rail-label"
                style={{
                  fontSize: 14,
                  fontWeight: active ? 700 : 500,
                  whiteSpace: "nowrap",
                }}
              >
                {item.label}
              </span>
              {item.id === "tasks" && pendingCount > 0 && (
                <span
                  aria-label={`${pendingCount} pending tasks`}
                  style={{
                    position: "absolute",
                    top: -3,
                    right: -3,
                    minWidth: 18,
                    height: 18,
                    padding: "0 5px",
                    borderRadius: 999,
                    background: theme.danger,
                    color: "#ffffff",
                    fontSize: 10.5,
                    fontWeight: 800,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: `0 2px 8px rgba(${theme.dangerRgb},0.45)`,
                  }}
                >
                  {pendingCount > 99 ? "99+" : pendingCount}
                </span>
              )}
            </button>
          );
        })}

        <div
          style={{
            width: "65%",
            height: 1,
            background: theme.borderSubtle,
            margin: "6px 0",
            flexShrink: 0,
          }}
        />

        {/* Pomodoro Trigger */}
        <button
          type="button"
          title="Focus Pomodoro Timer"
          aria-label="Focus Pomodoro Timer"
          className="spatial-rail-btn nav-item-btn"
          onClick={() => {
            onOpenPomodoro?.();
            if (typeof window !== "undefined" && window.innerWidth <= 768) {
              setSidebarOpen?.(false);
            }
          }}
          style={{
            display: "flex",
            alignItems: "center",
            border: `1px solid ${theme.borderSubtle}`,
            background: theme.surfaceSubtle,
            color: theme.textMuted,
            cursor: "pointer",
            transition: "background-color 0.16s ease, border-color 0.16s ease, color 0.16s ease",
            flexShrink: 0,
          }}
        >
          <Timer size={19} style={{ flexShrink: 0 }} />
          <span className="spatial-rail-label" style={{ fontSize: 14, fontWeight: 500 }}>
            Pomodoro
          </span>
        </button>
      </nav>

      {/* Compact Circular Daily Progress Telemetry Ring (desktop rail) */}
      <div
        className="sidebar-goal-widget spatial-rail-ring-wrap"
        title={`Daily Progress: ${dailyDone}/${totalDaily} tasks (${dailyPct}%)`}
        style={{
          padding: "12px 0",
          borderTop: `1px solid ${theme.borderSubtle}`,
          width: "100%",
          flexShrink: 0,
        }}
      >
        <div
          style={{
            position: "relative",
            width: 48,
            height: 48,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <svg width="48" height="48" viewBox="0 0 48 48" style={{ transform: "rotate(-90deg)" }}>
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke={theme.ringTrack}
              strokeWidth="4"
            />
            <circle
              cx="24"
              cy="24"
              r={ringRadius}
              fill="none"
              stroke={theme.primarySoft}
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              style={{ transition: "stroke-dashoffset 0.5s ease" }}
            />
          </svg>
          <span
            style={{
              position: "absolute",
              fontSize: 11,
              fontWeight: 800,
              color: theme.textStrong,
            }}
          >
            {dailyPct}%
          </span>
        </div>
        <div
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            color: theme.textFaint,
            textAlign: "center",
            lineHeight: 1.2,
          }}
        >
          {dailyDone}/{totalDaily}
        </div>
      </div>

      {/* Bottom Logout Button */}
      <button
        type="button"
        title="Logout"
        aria-label="Logout"
        className="spatial-rail-logout"
        onClick={() => {
          onLogout?.();
          if (typeof window !== "undefined" && window.innerWidth <= 768) {
            setSidebarOpen?.(false);
          }
        }}
        style={{
          marginTop: 8,
          display: "flex",
          alignItems: "center",
          border: `1px solid rgba(${theme.dangerRgb},0.28)`,
          background: `rgba(${theme.dangerRgb},0.12)`,
          color: theme.dangerText,
          cursor: "pointer",
          transition: "background-color 0.15s ease",
          flexShrink: 0,
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.background = `rgba(${theme.dangerRgb},0.22)`;
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = `rgba(${theme.dangerRgb},0.12)`;
        }}
      >
        <LogOut size={18} style={{ flexShrink: 0 }} />
        <span className="spatial-rail-label" style={{ fontSize: 14, fontWeight: 600 }}>
          Logout
        </span>
      </button>
    </aside>
  );
}

export function SpatialTopBar({
  page,
  setPage,
  currentDate,
  pendingCount = 0,
  tasks = [],
  onOpenTask,
  setFilter,
  onAddTask,
  notifications = [],
  setNotifications,
  user,
  onLogout,
  sidebarOpen,
  setSidebarOpen,
}) {
  const { theme, glass } = useTheme();
  const [searchQuery, setSearchQuery] = useState("");
  const [activePopover, setActivePopover] = useState(null); // null | "search" | "notifications" | "profile"
  const topbarRef = useRef(null);

  const headerDateObj = useMemo(() => {
    if (!currentDate) return new Date();
    const parts = currentDate.split("-").map(Number);
    if (parts.length !== 3 || parts.some(Number.isNaN)) return new Date();
    return new Date(parts[0], parts[1] - 1, parts[2]);
  }, [currentDate]);

  const navTabs = [
    { id: "dashboard", label: "Overview" },
    { id: "tasks", label: "Tasks", badge: pendingCount },
    { id: "calendar", label: "Calendar" },
  ];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return (tasks || [])
      .filter(isTaskVisibleOnTasksPage)
      .filter((t) => {
        const title = (t.title || "").toLowerCase();
        const subject = (t.subject || "").toLowerCase();
        const note = (t.note || "").toLowerCase();
        return title.includes(q) || subject.includes(q) || note.includes(q);
      })
      .slice(0, 6);
  }, [tasks, searchQuery]);

  // Outside click and Escape key dismissal
  useEffect(() => {
    if (!activePopover) return;
    const handleMouseDown = (e) => {
      if (topbarRef.current && !topbarRef.current.contains(e.target)) {
        setActivePopover(null);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setActivePopover(null);
      }
    };
    document.addEventListener("mousedown", handleMouseDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleMouseDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activePopover]);

  return (
    <header
      ref={topbarRef}
      className="navbar-container theme-surface"
      style={{
        padding: "16px 26px",
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 14,
        borderBottom: `1px solid ${theme.borderSubtle}`,
        position: "sticky",
        top: 0,
        zIndex: 60,
        background: theme.navbarBg,
        backdropFilter: theme.glassBlur || "blur(10px)",
        WebkitBackdropFilter: theme.glassBlur || "blur(10px)",
        borderTopRightRadius: 28,
        width: "100%",
        minWidth: 0,
      }}
    >
      {/* Left: Mobile Menu Button + Brand Mark */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flexShrink: 0 }}>
        <button
          type="button"
          className="menu-toggle-btn"
          onClick={() => setSidebarOpen?.((p) => !p)}
          aria-label={sidebarOpen ? "Close navigation menu" : "Open navigation menu"}
          style={{
            background: theme.surfaceSoft,
            border: `1px solid ${theme.border}`,
            borderRadius: 10,
            color: theme.textMuted,
            cursor: "pointer",
            display: "none",
            alignItems: "center",
            justifyContent: "center",
            width: 38,
            height: 38,
            flexShrink: 0,
          }}
        >
          <Menu size={19} />
        </button>

        <div style={{ minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span
              style={{
                fontWeight: 800,
                fontSize: 18,
                letterSpacing: "-0.02em",
                background: theme.brandGrad,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                whiteSpace: "nowrap",
              }}
            >
              StudyFlow
            </span>
          </div>
          <p
            style={{
              margin: 0,
              fontSize: 11.5,
              color: theme.textFaint,
              whiteSpace: "nowrap",
            }}
          >
            {headerDateObj.toLocaleDateString("en-US", {
              weekday: "short",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
      </div>

      {/* Center-Left: Pill-Tabbed Navigation Switcher */}
      <nav aria-label="View switcher" className="topbar-nav-pills">
        {navTabs.map((tab) => {
          const active = page === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setPage?.(tab.id);
                setActivePopover(null);
              }}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: 7,
                padding: "7px 14px",
                borderRadius: 999,
                border: active ? `1px solid ${theme.borderStrong}` : "1px solid transparent",
                background: active ? theme.surfaceStrong : "transparent",
                color: active ? theme.textStrong : theme.textMuted,
                fontSize: 13,
                fontWeight: active ? 700 : 600,
                cursor: "pointer",
                transition: "background-color 0.14s ease, color 0.14s ease, border-color 0.14s ease",
                whiteSpace: "nowrap",
              }}
            >
              {active && (
                <span
                  aria-hidden="true"
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: "50%",
                    background: theme.primarySoft,
                    boxShadow: `0 0 8px ${theme.primary}`,
                    flexShrink: 0,
                  }}
                />
              )}
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    padding: "1px 6px",
                    borderRadius: 999,
                    background: active
                      ? `rgba(${theme.primaryRgb},0.28)`
                      : theme.surfaceSoft,
                    color: active ? theme.primarySoft : theme.textSubtle,
                  }}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Center-Right: Functional Pill Search Input */}
      <div className="topbar-search-wrap">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            height: 40,
            padding: "0 14px",
            borderRadius: 999,
            background: theme.surfaceSoft,
            border: `1px solid ${
              activePopover === "search" ? theme.primary : theme.border
            }`,
            boxShadow:
              activePopover === "search" ? `0 0 0 3px rgba(${theme.primaryRgb},0.20)` : "none",
            transition: "border-color 0.16s ease, box-shadow 0.16s ease",
          }}
        >
          <Search size={15} color={theme.textSubtle} style={{ flexShrink: 0 }} />
          <input
            type="text"
            value={searchQuery}
            placeholder="Search tasks, subjects..."
            aria-label="Search tasks and subjects"
            onFocus={() => {
              if (searchQuery.trim()) setActivePopover("search");
            }}
            onChange={(e) => {
              const val = e.target.value;
              setSearchQuery(val);
              setActivePopover(val.trim() ? "search" : null);
            }}
            style={{
              flex: 1,
              minWidth: 0,
              border: "none",
              background: "transparent",
              color: theme.text,
              fontSize: 13,
              padding: 0,
              boxShadow: "none",
            }}
          />
          {searchQuery && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => {
                setSearchQuery("");
                setActivePopover(null);
              }}
              style={{
                background: "none",
                border: "none",
                color: theme.textSubtle,
                cursor: "pointer",
                padding: 2,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>

        {/* Instant Search Results Popover */}
        {activePopover === "search" && searchQuery.trim() && (
          <div
            className="asi"
            role="listbox"
            aria-label="Search results"
            style={{
              position: "absolute",
              top: 48,
              left: 0,
              right: 0,
              minWidth: 260,
              ...glass,
              background: theme.modalBg,
              borderRadius: 16,
              padding: 10,
              zIndex: 210,
              border: `1px solid ${theme.borderStrong}`,
              boxShadow: theme.dropdownShadow,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "2px 6px 8px",
                fontSize: 11,
                fontWeight: 700,
                color: theme.textSubtle,
                letterSpacing: 0.5,
              }}
            >
              <span>MATCHING TASKS ({searchResults.length})</span>
              {page !== "tasks" && (
                <button
                  type="button"
                  onClick={() => {
                    setFilter?.({ priority: "all", subject: "all", status: "all" });
                    setPage?.("tasks");
                    setActivePopover(null);
                  }}
                  style={{
                    background: "none",
                    border: "none",
                    color: theme.primarySoft,
                    fontSize: 11.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 3,
                    padding: 0,
                  }}
                >
                  View in Tasks
                  <ArrowUpRight size={12} />
                </button>
              )}
            </div>

            {searchResults.length === 0 ? (
              <div
                style={{
                  padding: "16px 10px",
                  textAlign: "center",
                  fontSize: 12.5,
                  color: theme.textFaint,
                }}
              >
                No tasks match "{searchQuery.trim()}"
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
                {searchResults.map((t) => {
                  const done = isTaskCompletedForDate(t, currentDate);
                  const due = extractDateStr(t.deadline);
                  return (
                    <button
                      key={getTaskId(t)}
                      type="button"
                      onClick={() => {
                        onOpenTask?.(t, currentDate);
                        setActivePopover(null);
                      }}
                      className="nav-item-btn"
                      style={{
                        width: "100%",
                        textAlign: "left",
                        padding: "9px 10px",
                        borderRadius: 10,
                        border: `1px solid ${theme.borderSubtle}`,
                        background: theme.surfaceSubtle,
                        color: theme.text,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 8,
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div
                          className="wrap-anywhere"
                          style={{
                            fontSize: 13,
                            fontWeight: 600,
                            textDecoration: done ? "line-through" : "none",
                            opacity: done ? 0.65 : 1,
                          }}
                        >
                          {t.title}
                        </div>
                        <div
                          style={{
                            fontSize: 11,
                            color: theme.textFaint,
                            marginTop: 2,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                          }}
                        >
                          {t.subject && <span>{t.subject}</span>}
                          <span>•</span>
                          <span>{isDailyTask(t) ? "Daily" : formatShortDate(due)}</span>
                        </div>
                      </div>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: "50%",
                          background: theme.priority?.[t.priority] || theme.primary,
                          flexShrink: 0,
                        }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Right Quick Actions */}
      <div style={{ display: "flex", alignItems: "center", gap: 9, flexShrink: 0 }}>
        {/* Primary Add Task CTA */}
        <button
          type="button"
          onClick={() => {
            setActivePopover(null);
            onAddTask?.();
          }}
          className="gb add-task-btn"
          style={{
            display: "flex",
            alignItems: "center",
            gap: 7,
            height: 40,
            padding: "0 16px",
            borderRadius: 999,
            border: "none",
            background: theme.btnGrad,
            color: theme.onPrimary,
            cursor: "pointer",
            fontWeight: 700,
            fontSize: 13.5,
            boxShadow: theme.btnShadow || `0 4px 16px rgba(${theme.primaryRgb},0.32)`,
            flexShrink: 0,
          }}
        >
          <Plus size={16} />
          <span className="add-task-text">Add Task</span>
        </button>

        {/* Single-click Theme Switcher (left of Notification button) */}
        <ThemeSwitcher />

        {/* Notification Bell */}
        <div style={{ position: "relative" }}>
          <button
            type="button"
            className="icon-btn"
            onClick={() =>
              setActivePopover((p) => (p === "notifications" ? null : "notifications"))
            }
            aria-label="Notifications"
            aria-expanded={activePopover === "notifications"}
            style={{
              width: 40,
              height: 40,
              borderRadius: "50%",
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
            <Bell size={17} />
            {notifications.length > 0 && (
              <span
                style={{
                  position: "absolute",
                  top: 7,
                  right: 8,
                  width: 8,
                  height: 8,
                  borderRadius: "50%",
                  background: theme.danger,
                  boxShadow: `0 0 6px ${theme.danger}`,
                }}
              />
            )}
          </button>

          {activePopover === "notifications" && (
            <div
              className="asi"
              style={{
                position: "absolute",
                top: 48,
                right: 0,
                width: "min(300px, calc(100vw - 24px))",
                ...glass,
                background: theme.modalBg,
                borderRadius: 16,
                padding: 12,
                zIndex: 210,
                border: `1px solid ${theme.borderStrong}`,
                boxShadow: theme.dropdownShadow,
              }}
            >
              <div
                style={{
                  fontSize: 11.5,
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
                      borderRadius: 10,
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
                      className="wrap-anywhere"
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
                  type="button"
                  onClick={() => {
                    setNotifications?.([]);
                    setActivePopover(null);
                  }}
                  style={{
                    marginTop: 4,
                    width: "100%",
                    padding: "7px",
                    borderRadius: 9,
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

        {/* User Profile Avatar & Dropdown */}
        {user && (
          <div style={{ position: "relative" }}>
            <button
              type="button"
              aria-label="User profile menu"
              aria-expanded={activePopover === "profile"}
              onClick={() =>
                setActivePopover((p) => (p === "profile" ? null : "profile"))
              }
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
                fontSize: 15,
                boxShadow: `0 2px 10px rgba(${theme.primaryRgb},0.25)`,
                transition: "transform 0.15s ease",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.05)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "scale(1)")}
            >
              {user.email ? user.email.charAt(0).toUpperCase() : "U"}
            </button>

            {activePopover === "profile" && (
              <div
                className="asi"
                style={{
                  position: "absolute",
                  top: 48,
                  right: 0,
                  width: 224,
                  ...glass,
                  background: theme.modalBg,
                  borderRadius: 16,
                  padding: 12,
                  zIndex: 210,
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
                  type="button"
                  onClick={() => {
                    onLogout?.();
                    setActivePopover(null);
                  }}
                  style={{
                    width: "100%",
                    padding: "9px 12px",
                    borderRadius: 10,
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
                  onMouseEnter={(e) =>
                    (e.currentTarget.style.background = `rgba(${theme.dangerRgb}, 0.24)`)
                  }
                  onMouseLeave={(e) =>
                    (e.currentTarget.style.background = `rgba(${theme.dangerRgb}, 0.14)`)
                  }
                >
                  <LogOut size={14} />
                  Logout
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

export function SpatialShell({
  page,
  setPage,
  currentDate,
  pendingCount = 0,
  dailyTasks = [],
  dailyDone = 0,
  tasks = [],
  onOpenTask,
  setFilter,
  onAddTask,
  onOpenPomodoro,
  notifications = [],
  setNotifications,
  user,
  onLogout,
  sidebarOpen,
  setSidebarOpen,
  children,
}) {
  const { theme } = useTheme();

  return (
    <div
      className="theme-surface spatial-viewport"
      style={{
        background: theme.bg,
        color: theme.text,
      }}
    >
      {/* Isolated ambient background orb layer */}
      <div className="spatial-orb-layer" aria-hidden="true">
        <div
          style={{
            position: "absolute",
            top: "-15%",
            left: "-6%",
            width: "56%",
            height: "56%",
            background: `radial-gradient(ellipse, ${theme.orb1} 0%, transparent 66%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            bottom: "-15%",
            right: "-6%",
            width: "56%",
            height: "56%",
            background: `radial-gradient(ellipse, ${theme.orb2} 0%, transparent 66%)`,
          }}
        />
        <div
          style={{
            position: "absolute",
            top: "38%",
            left: "40%",
            width: "42%",
            height: "42%",
            background: `radial-gradient(ellipse, ${theme.orb3} 0%, transparent 62%)`,
          }}
        />
      </div>

      {/* Floating Frosted Spatial Shell (glass backdrop lives in ::before) */}
      <div className="spatial-shell">
        <SpatialRail
          page={page}
          setPage={setPage}
          pendingCount={pendingCount}
          dailyTasks={dailyTasks}
          dailyDone={dailyDone}
          onOpenPomodoro={onOpenPomodoro}
          onLogout={onLogout}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        />

        {sidebarOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setSidebarOpen?.(false)}
            style={{
              position: "fixed",
              inset: 0,
              background: theme.overlayBg,
              zIndex: 90,
              display: "none",
            }}
          />
        )}

        <main className="app-main">
          <SpatialTopBar
            page={page}
            setPage={setPage}
            currentDate={currentDate}
            pendingCount={pendingCount}
            tasks={tasks}
            onOpenTask={onOpenTask}
            setFilter={setFilter}
            onAddTask={onAddTask}
            notifications={notifications}
            setNotifications={setNotifications}
            user={user}
            onLogout={onLogout}
            sidebarOpen={sidebarOpen}
            setSidebarOpen={setSidebarOpen}
          />
          <div
            className="main-content-container"
            style={{
              padding: "24px 28px 44px",
              maxWidth: 1400,
              width: "100%",
              minWidth: 0,
            }}
          >
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
