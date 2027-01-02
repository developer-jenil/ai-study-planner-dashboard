const DATE_STR_REGEX = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Formats a Date object as local calendar date "YYYY-MM-DD" (no UTC shift).
 */
export function getLocalToday(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/**
 * Returns local calendar date string offset by n days from baseDate.
 */
export function localDaysFromNow(n, baseDate = new Date()) {
  const d = new Date(
    baseDate.getFullYear(),
    baseDate.getMonth(),
    baseDate.getDate() + n
  );
  return getLocalToday(d);
}

/**
 * Validates that a string is a real YYYY-MM-DD calendar date.
 */
export function isValidDateStr(value) {
  if (typeof value !== "string" || !DATE_STR_REGEX.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/**
 * Extracts a YYYY-MM-DD calendar date string from a Date, ISO string, or date-only string.
 * Date-only strings and midnight UTC ISO strings (as Mongoose stores DATE inputs) keep their literal date.
 */
export function extractDateStr(value) {
  if (!value) return "";
  if (typeof value === "string") {
    if (DATE_STR_REGEX.test(value)) return value;
    const match = value.match(/^(\d{4}-\d{2}-\d{2})T00:00:00/);
    if (match && isValidDateStr(match[1])) return match[1];
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "" : getLocalToday(parsed);
  }
  return getLocalToday(value);
}

/**
 * Returns a consistent identifier for a task whether from local optimistic state or MongoDB.
 */
export function getTaskId(task) {
  if (!task) return "";
  return String(task.id || task._id || "");
}

/**
 * Returns true if the task is a daily scheduled task with valid start/end dates.
 */
export function isDailyTask(task) {
  return Boolean(
    task &&
      task.isDaily &&
      isValidDateStr(task.startDate) &&
      isValidDateStr(task.endDate) &&
      task.endDate >= task.startDate
  );
}

/**
 * Returns deduplicated, sorted YYYY-MM-DD completion dates for a daily task.
 */
export function getCompletedDates(task) {
  if (!task || !Array.isArray(task.completedDates)) return [];
  return Array.from(new Set(task.completedDates.filter(isValidDateStr))).sort();
}

/**
 * Returns the total number of days completed for a daily task.
 */
export function getDailyCompletionCount(task) {
  return getCompletedDates(task).length;
}

/**
 * Checks if a daily task was completed on a specific YYYY-MM-DD date.
 */
export function isDailyCompletedOn(task, dateStr) {
  if (!isValidDateStr(dateStr)) return false;
  return getCompletedDates(task).includes(dateStr);
}

/**
 * Parses a YYYY-MM-DD string to a UTC epoch day index (DST-safe).
 */
function toUtcDayMs(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Returns integer days difference (toDateStr - fromDateStr), DST-safe.
 */
export function diffDays(fromDateStr, toDateStr) {
  if (!isValidDateStr(fromDateStr) || !isValidDateStr(toDateStr)) return 0;
  return Math.round((toUtcDayMs(toDateStr) - toUtcDayMs(fromDateStr)) / 86400000);
}

/**
 * Counts inclusive calendar days between startDate and endDate.
 */
export function countInclusiveDays(startDate, endDate) {
  if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) return 0;
  if (endDate < startDate) return 0;
  return diffDays(startDate, endDate) + 1;
}

/**
 * Enumerates YYYY-MM-DD dates inclusively from startDate to endDate (capped by maxDays).
 */
export function enumerateDates(startDate, endDate, maxDays = 366) {
  if (!isValidDateStr(startDate) || !isValidDateStr(endDate)) return [];
  if (endDate < startDate) return [];
  const startMs = toUtcDayMs(startDate);
  const total = Math.min(countInclusiveDays(startDate, endDate), maxDays);
  const result = [];
  for (let i = 0; i < total; i++) {
    const dt = new Date(startMs + i * 86400000);
    const y = dt.getUTCFullYear();
    const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
    const d = String(dt.getUTCDate()).padStart(2, "0");
    result.push(`${y}-${m}-${d}`);
  }
  return result;
}

/**
 * Returns the last calendar date on which a daily task should appear.
 * When permanently dismissed, records remain visible through dismissedAt (or the last completed date,
 * whichever is later, still bounded by endDate).
 */
export function getDailyLastCalendarDate(task) {
  if (!isDailyTask(task)) return null;
  if (!task.dismissed) return task.endDate;

  const completed = getCompletedDates(task);
  const lastCompleted = completed.length > 0 ? completed[completed.length - 1] : null;
  const dismissedAt = isValidDateStr(task.dismissedAt) ? task.dismissedAt : null;

  let cutoff = dismissedAt || lastCompleted;
  if (dismissedAt && lastCompleted && lastCompleted > dismissedAt) {
    cutoff = lastCompleted;
  }
  if (!cutoff || cutoff < task.startDate) return null;
  return cutoff > task.endDate ? task.endDate : cutoff;
}

/**
 * Returns true if a daily task has a calendar entry on dateStr (including terminated/ended history).
 */
export function isDailyScheduledOn(task, dateStr) {
  if (!isDailyTask(task) || !isValidDateStr(dateStr)) return false;
  const lastDate = getDailyLastCalendarDate(task);
  if (!lastDate) return false;
  return dateStr >= task.startDate && dateStr <= lastDate;
}

/**
 * Returns true if a daily task is actively scheduled on dateStr (not dismissed, within start..end).
 */
export function isDailyActiveOn(task, dateStr) {
  if (!isDailyTask(task) || task.dismissed || !isValidDateStr(dateStr)) return false;
  return dateStr >= task.startDate && dateStr <= task.endDate;
}

/**
 * Returns whether a task should appear on the Tasks page.
 * Permanently dismissed daily tasks are removed from the Tasks page while keeping Calendar history.
 */
export function isTaskVisibleOnTasksPage(task) {
  if (isDailyTask(task) && task.dismissed) return false;
  return true;
}

/**
 * Returns whether a task counts toward today's Daily Progress summary:
 * - Excludes dismissed daily tasks and ended/future daily schedules.
 * - Includes active daily tasks (startDate <= todayStr <= endDate).
 * - Includes pending normal tasks and normal tasks completed on todayStr.
 * - Excludes normal tasks completed before todayStr.
 */
export function isIncludedInDailyProgress(task, todayStr = getLocalToday()) {
  if (!task || !isTaskVisibleOnTasksPage(task)) return false;
  if (isDailyTask(task)) {
    return isDailyActiveOn(task, todayStr);
  }
  if (!task.completed) return true;
  const completedDate = extractDateStr(task.completedAt || task.updatedAt || task.deadline);
  return completedDate === todayStr;
}

/**
 * Returns whether a task counts as completed for the given current local date.
 * - Normal task: task.completed
 * - Daily task: completed on todayStr (or true if schedule has ended so it rests in Completed)
 */
export function isTaskCompletedForDate(task, todayStr) {
  if (isDailyTask(task)) {
    if (todayStr > task.endDate) return true;
    return isDailyCompletedOn(task, todayStr);
  }
  return Boolean(task?.completed);
}

/**
 * Returns whether a task is overdue as of todayStr.
 * Daily tasks never become overdue just because their startDate passed.
 */
export function isTaskOverdue(task, todayStr) {
  if (!task || task.dismissed) return false;
  if (isDailyTask(task)) return false;
  if (task.completed) return false;
  const due = extractDateStr(task.deadline);
  return Boolean(due) && due < todayStr;
}

/**
 * Returns the calendar dot status for a task on dateStr:
 * "completed" (green), "missed" (red), or "upcoming" (neutral muted dot for future scheduled days).
 */
export function getDailyCalendarStatus(task, dateStr, todayStr) {
  if (isDailyCompletedOn(task, dateStr)) return "completed";
  if (dateStr <= todayStr) return "missed";
  return "upcoming";
}

/**
 * Returns a patch object toggling completion of a daily task on dateStr.
 * Keeps legacy `completed` boolean synchronized with `todayStr`.
 */
export function buildDailyTogglePatch(task, dateStr, todayStr = getLocalToday()) {
  const existing = getCompletedDates(task);
  const hasDate = existing.includes(dateStr);
  const nextDates = hasDate
    ? existing.filter((d) => d !== dateStr)
    : [...existing, dateStr].sort();
  return {
    completedDates: nextDates,
    completed: nextDates.includes(todayStr),
    completedAt: !hasDate ? new Date().toISOString() : task.completedAt || null,
  };
}

/**
 * Returns the number of milliseconds until the next local midnight (plus 1s buffer).
 */
export function msUntilNextMidnight(now = new Date()) {
  const next = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    1,
    0
  );
  return Math.max(1000, next.getTime() - now.getTime());
}

/**
 * Formats YYYY-MM-DD as readable date (e.g., "Dec 27, 2026").
 */
export function formatDisplayDate(dateStr) {
  if (!isValidDateStr(dateStr)) return "—";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Formats YYYY-MM-DD as short date (e.g., "Dec 27").
 */
export function formatShortDate(dateStr) {
  if (!isValidDateStr(dateStr)) return "—";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

/**
 * Returns the saved reflection/status note for a task (or for dateStr on a daily task).
 */
export function getTaskNote(task, dateStr) {
  if (!task) return "";
  if (isDailyTask(task)) {
    if (!isValidDateStr(dateStr) || !task.dailyNotes || typeof task.dailyNotes !== "object") {
      return "";
    }
    const raw = task.dailyNotes[dateStr];
    return typeof raw === "string" ? raw : "";
  }
  return typeof task.note === "string" ? task.note : "";
}

/**
 * Counts how many distinct valid dates have a non-empty note on a daily task.
 */
export function getDailyNoteCount(task) {
  if (!isDailyTask(task) || !task.dailyNotes || typeof task.dailyNotes !== "object") {
    return 0;
  }
  return Object.entries(task.dailyNotes).filter(
    ([dateKey, val]) => isValidDateStr(dateKey) && typeof val === "string" && val.trim().length > 0
  ).length;
}

/**
 * Builds a patch object updating a task's note (per-date for daily tasks).
 * Passing an empty/whitespace string clears the note cleanly.
 */
export function buildTaskNotePatch(task, dateStr, noteText) {
  const cleaned = typeof noteText === "string" ? noteText.trim() : "";
  if (isDailyTask(task)) {
    const nextNotes = {};
    if (task.dailyNotes && typeof task.dailyNotes === "object" && !Array.isArray(task.dailyNotes)) {
      for (const [key, val] of Object.entries(task.dailyNotes)) {
        if (isValidDateStr(key) && typeof val === "string" && val.trim().length > 0) {
          nextNotes[key] = val.trim();
        }
      }
    }
    if (isValidDateStr(dateStr)) {
      if (cleaned) {
        nextNotes[dateStr] = cleaned;
      } else {
        delete nextNotes[dateStr];
      }
    }
    return { dailyNotes: nextNotes };
  }
  return { note: cleaned };
}

/**
 * Returns the earliest valid calendar date tracked across all tasks (capped at fallbackDate),
 * falling back to 6 days prior to fallbackDate when no earlier history exists.
 */
export function getEarliestTrackedDate(tasks, fallbackDate = getLocalToday()) {
  const safeEnd = isValidDateStr(fallbackDate) ? fallbackDate : getLocalToday();
  const [ey, em, ed] = safeEnd.split("-").map(Number);
  const defaultStart = localDaysFromNow(-6, new Date(ey, em - 1, ed));

  if (!Array.isArray(tasks) || tasks.length === 0) {
    return defaultStart;
  }

  let earliest = null;
  const consider = (dateStr) => {
    if (!isValidDateStr(dateStr) || dateStr > safeEnd) return;
    if (!earliest || dateStr < earliest) earliest = dateStr;
  };

  for (const t of tasks) {
    if (!t) continue;
    if (isDailyTask(t)) {
      consider(t.startDate);
      for (const d of getCompletedDates(t)) {
        consider(d);
      }
    } else if (t.completed) {
      consider(extractDateStr(t.completedAt || t.updatedAt || t.deadline));
    }
    if (t.createdAt) {
      consider(extractDateStr(t.createdAt));
    }
  }

  return earliest && earliest < defaultStart ? earliest : defaultStart;
}

/**
 * Formats a YYYY-MM-DD date string as a short chart axis label (optionally including 2-digit year).
 */
function formatAxisDate(dateStr, includeYear = false) {
  if (!isValidDateStr(dateStr)) return dateStr || "";
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    ...(includeYear ? { year: "2-digit" } : {}),
  });
}

/**
 * Builds Recharts-ready progress series between startDate and endDate (inclusive).
 * Automatically buckets multi-year spans (>366 days) so the full history stays readable and fast.
 */
export function buildProgressChartData(tasks, startDate, endDate, dailyTarget = 3) {
  if (!isValidDateStr(startDate) || !isValidDateStr(endDate) || endDate < startDate) {
    return {
      points: [],
      totalDays: 0,
      totalCompleted: 0,
      averagePerDay: 0,
      bucketSize: 1,
      bestPoint: null,
    };
  }

  // Pre-index completed task titles per local calendar date in one pass
  const completionsByDate = new Map();
  if (Array.isArray(tasks)) {
    for (const t of tasks) {
      if (!t) continue;
      const title = typeof t.title === "string" && t.title.trim() ? t.title.trim() : "Untitled task";
      if (isDailyTask(t)) {
        for (const ds of getCompletedDates(t)) {
          if (ds < startDate || ds > endDate) continue;
          const list = completionsByDate.get(ds);
          if (list) list.push(title);
          else completionsByDate.set(ds, [title]);
        }
      } else if (t.completed) {
        const ds = extractDateStr(t.completedAt || t.updatedAt || t.deadline);
        if (isValidDateStr(ds) && ds >= startDate && ds <= endDate) {
          const list = completionsByDate.get(ds);
          if (list) list.push(title);
          else completionsByDate.set(ds, [title]);
        }
      }
    }
  }

  const totalDays = countInclusiveDays(startDate, endDate);
  const spansMultipleYears = startDate.slice(0, 4) !== endDate.slice(0, 4);
  const bucketSize = totalDays <= 366 ? 1 : totalDays <= 1095 ? 7 : 30;
  const maxDaysCap = Math.min(totalDays, 3650);
  const allDates = enumerateDates(startDate, endDate, maxDaysCap);

  const points = [];
  let totalCompleted = 0;
  let bestPoint = null;

  for (let i = 0; i < allDates.length; i += bucketSize) {
    const chunk = allDates.slice(i, i + bucketSize);
    const first = chunk[0];
    const last = chunk[chunk.length - 1];
    const titles = [];
    let count = 0;
    for (const ds of chunk) {
      const list = completionsByDate.get(ds);
      if (list && list.length > 0) {
        count += list.length;
        titles.push(...list);
      }
    }
    totalCompleted += count;

    let label = "";
    let fullLabel = "";
    if (bucketSize === 1) {
      if (totalDays <= 7) {
        const [y, m, d] = first.split("-").map(Number);
        label = new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short" });
      } else {
        label = formatAxisDate(first, spansMultipleYears);
      }
      fullLabel = formatDisplayDate(first);
    } else {
      label = formatAxisDate(first, spansMultipleYears);
      fullLabel =
        first === last
          ? formatDisplayDate(first)
          : `${formatShortDate(first)} – ${formatDisplayDate(last)}`;
    }

    const point = {
      key: first,
      date: first,
      endDate: last,
      label,
      fullLabel,
      Completed: count,
      Target: dailyTarget * chunk.length,
      daysInBucket: chunk.length,
      titles,
    };
    points.push(point);

    if (count > 0 && (!bestPoint || count > bestPoint.Completed)) {
      bestPoint = point;
    }
  }

  return {
    points,
    totalDays,
    totalCompleted,
    averagePerDay: totalDays > 0 ? Number((totalCompleted / totalDays).toFixed(1)) : 0,
    bucketSize,
    bestPoint,
  };
}

/**
 * Returns all tasks that belong on a specific calendar dateStr (normal + daily scheduled history).
 */
export function getTasksForCalendarDate(tasks, dateStr) {
  if (!Array.isArray(tasks) || !isValidDateStr(dateStr)) return [];
  return tasks.filter((t) => {
    if (isDailyTask(t)) {
      return isDailyScheduledOn(t, dateStr);
    }
    const due = extractDateStr(t.deadline);
    return due === dateStr;
  });
}
