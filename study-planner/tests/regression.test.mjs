import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";

import {
  isIncludedInDailyProgress,
  isTaskVisibleOnTasksPage,
  getEarliestTrackedDate,
  buildProgressChartData,
  getTaskNote,
  getDailyNoteCount,
  buildTaskNotePatch,
  buildDailyTogglePatch,
  isTaskOverdue,
  getDailyCalendarStatus,
  getTasksForCalendarDate,
} from "../src/dailyTaskUtils.js";
import {
  THEME_ORDER,
  DEFAULT_THEME_ID,
  THEMES,
  getNextThemeId,
} from "../src/themes.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const studyPlannerDir = path.resolve(__dirname, "..");
const repoRoot = path.resolve(studyPlannerDir, "..");

const serverRequire = createRequire(
  path.join(repoRoot, "server", "routes", "dashboard.js")
);
const mongoose = serverRequire("mongoose");
const StudyData = serverRequire(
  path.join(repoRoot, "server", "models", "StudyData.js")
);
const dashboardRouter = serverRequire(
  path.join(repoRoot, "server", "routes", "dashboard.js")
);

function getRouteHandler(router, method, routePath) {
  const layer = router.stack.find(
    (l) =>
      l.route &&
      l.route.path === routePath &&
      Boolean(l.route.methods[method.toLowerCase()])
  );
  assert.ok(
    layer,
    `Expected ${method.toUpperCase()} ${routePath} route on dashboard router`
  );
  const stack = layer.route.stack;
  return stack[stack.length - 1].handle;
}

function createMockRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

function readUiSources() {
  const appPath = path.join(studyPlannerDir, "src", "App.jsx");
  const componentsDir = path.join(studyPlannerDir, "src", "components");
  const files = {
    "App.jsx": fs.readFileSync(appPath, "utf8"),
  };
  if (fs.existsSync(componentsDir)) {
    const entries = fs.readdirSync(componentsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isFile() && /\.(jsx|js)$/.test(entry.name)) {
        files[`components/${entry.name}`] = fs.readFileSync(
          path.join(componentsDir, entry.name),
          "utf8"
        );
      }
    }
  }
  return files;
}

function findComponentSource(uiFiles, componentFile, fnName) {
  if (uiFiles[componentFile]) {
    return uiFiles[componentFile];
  }
  const appSrc = uiFiles["App.jsx"] || "";
  const marker = `function ${fnName}(`;
  const startIdx = appSrc.indexOf(marker);
  if (startIdx === -1) return "";
  const nextFnIdx = appSrc.indexOf("\nfunction ", startIdx + marker.length);
  return nextFnIdx === -1 ? appSrc.slice(startIdx) : appSrc.slice(startIdx, nextFnIdx);
}

// ============================================================================
// 1. Functional Tests: study-planner/src/dailyTaskUtils.js
// ============================================================================

test("dailyTaskUtils: isIncludedInDailyProgress covers daily, normal, dismissed, ended, and future rules", () => {
  const today = "2027-01-10";

  const activeDailyPending = {
    id: "d1",
    title: "Active daily",
    isDaily: true,
    startDate: "2027-01-05",
    endDate: "2027-01-15",
    completedDates: [],
    dismissed: false,
  };
  const activeDailyDoneToday = {
    ...activeDailyPending,
    id: "d2",
    completedDates: [today],
  };
  const dismissedDaily = {
    ...activeDailyPending,
    id: "d3",
    dismissed: true,
    dismissedAt: "2027-01-08",
  };
  const endedDaily = {
    ...activeDailyPending,
    id: "d4",
    startDate: "2027-01-01",
    endDate: "2027-01-09",
  };
  const futureDaily = {
    ...activeDailyPending,
    id: "d5",
    startDate: "2027-01-11",
    endDate: "2027-01-20",
  };

  const pendingNormal = {
    id: "n1",
    title: "Pending normal",
    isDaily: false,
    completed: false,
    deadline: "2027-01-09",
  };
  const completedTodayNormal = {
    id: "n2",
    title: "Completed today",
    isDaily: false,
    completed: true,
    completedAt: "2027-01-10T00:00:00.000Z",
    deadline: "2027-01-08",
  };
  const completedYesterdayNormal = {
    id: "n3",
    title: "Completed earlier",
    isDaily: false,
    completed: true,
    completedAt: "2027-01-09T00:00:00.000Z",
    deadline: "2027-01-10",
  };

  assert.equal(isIncludedInDailyProgress(activeDailyPending, today), true);
  assert.equal(isIncludedInDailyProgress(activeDailyDoneToday, today), true);
  assert.equal(isIncludedInDailyProgress(pendingNormal, today), true);
  assert.equal(isIncludedInDailyProgress(completedTodayNormal, today), true);

  assert.equal(isIncludedInDailyProgress(completedYesterdayNormal, today), false);
  assert.equal(isIncludedInDailyProgress(dismissedDaily, today), false);
  assert.equal(isIncludedInDailyProgress(endedDaily, today), false);
  assert.equal(isIncludedInDailyProgress(futureDaily, today), false);
  assert.equal(isIncludedInDailyProgress(null, today), false);
});

test("dailyTaskUtils: isTaskVisibleOnTasksPage hides dismissed daily tasks and shows non-dismissed tasks", () => {
  const dismissedDaily = {
    id: "d1",
    isDaily: true,
    startDate: "2027-01-01",
    endDate: "2027-01-20",
    dismissed: true,
  };
  const activeDaily = { ...dismissedDaily, id: "d2", dismissed: false };
  const normalTask = { id: "n1", isDaily: false, completed: true };

  assert.equal(isTaskVisibleOnTasksPage(dismissedDaily), false);
  assert.equal(isTaskVisibleOnTasksPage(activeDaily), true);
  assert.equal(isTaskVisibleOnTasksPage(normalTask), true);
});

test("dailyTaskUtils: getEarliestTrackedDate and buildProgressChartData support 7D, 30D, All, custom, multi-year, and invalid ranges", () => {
  const tasks = [
    {
      id: "d1",
      title: "Algorithms Drill",
      isDaily: true,
      startDate: "2026-12-20",
      endDate: "2027-01-15",
      completedDates: ["2027-01-04", "2027-01-10"],
    },
    {
      id: "n1",
      title: "Linear Algebra Homework",
      isDaily: false,
      completed: true,
      completedAt: "2027-01-10T00:00:00.000Z",
    },
    {
      id: "n2",
      title: "Future Created Task",
      isDaily: false,
      completed: false,
      createdAt: "2027-02-01T00:00:00.000Z",
    },
  ];

  // Empty fallback is 6 days prior to fallbackDate (7-day window)
  assert.equal(getEarliestTrackedDate([], "2027-01-10"), "2027-01-04");
  assert.equal(getEarliestTrackedDate(tasks, "2027-01-10"), "2026-12-20");

  // 7D range
  const sevenDay = buildProgressChartData(tasks, "2027-01-04", "2027-01-10", 3);
  assert.equal(sevenDay.totalDays, 7);
  assert.equal(sevenDay.bucketSize, 1);
  assert.equal(sevenDay.points.length, 7);
  assert.equal(sevenDay.totalCompleted, 3);
  assert.equal(sevenDay.bestPoint.date, "2027-01-10");
  assert.equal(sevenDay.bestPoint.Completed, 2);
  assert.deepEqual(sevenDay.bestPoint.titles, [
    "Algorithms Drill",
    "Linear Algebra Homework",
  ]);
  assert.equal(sevenDay.points[0].Completed, 1);
  assert.deepEqual(sevenDay.points[0].titles, ["Algorithms Drill"]);

  // 30D range
  const thirtyDay = buildProgressChartData(tasks, "2026-12-12", "2027-01-10", 2);
  assert.equal(thirtyDay.totalDays, 30);
  assert.equal(thirtyDay.bucketSize, 1);
  assert.equal(thirtyDay.points.length, 30);
  assert.equal(thirtyDay.points[0].Target, 2);

  // All range
  const earliest = getEarliestTrackedDate(tasks, "2027-01-10");
  const allRange = buildProgressChartData(tasks, earliest, "2027-01-10", 3);
  assert.equal(allRange.totalDays, 22);
  assert.equal(allRange.totalCompleted, 3);

  // Multi-year bucketing (>366 days -> weekly bucketSize = 7; >1095 days -> monthly bucketSize = 30)
  const weeklyMultiYear = buildProgressChartData(
    tasks,
    "2025-12-01",
    "2027-01-10",
    3
  );
  assert.equal(weeklyMultiYear.bucketSize, 7);
  assert.ok(weeklyMultiYear.totalDays > 366);
  assert.equal(weeklyMultiYear.totalCompleted, 3);

  const monthlyMultiYear = buildProgressChartData(
    tasks,
    "2023-01-01",
    "2027-01-10",
    3
  );
  assert.equal(monthlyMultiYear.bucketSize, 30);
  assert.ok(monthlyMultiYear.totalDays > 1095);
  assert.equal(monthlyMultiYear.totalCompleted, 3);

  // Invalid range (start > end)
  const invalid = buildProgressChartData(tasks, "2027-01-11", "2027-01-10", 3);
  assert.deepEqual(invalid, {
    points: [],
    totalDays: 0,
    totalCompleted: 0,
    averagePerDay: 0,
    bucketSize: 1,
    bestPoint: null,
  });
});

test("dailyTaskUtils: notes, daily toggle, overdue, calendar status, and calendar date queries", () => {
  const normalTask = {
    id: "n1",
    title: "Essay",
    isDaily: false,
    completed: false,
    deadline: "2027-01-08",
    note: "Draft intro",
  };
  const dailyTask = {
    id: "d1",
    title: "Flashcards",
    isDaily: true,
    startDate: "2027-01-05",
    endDate: "2027-01-15",
    completedDates: ["2027-01-09"],
    dailyNotes: {
      "2027-01-09": "Reviewed deck A",
      "bad-key": "Ignore me",
      "2027-01-08": "   ",
    },
  };

  assert.equal(getTaskNote(normalTask), "Draft intro");
  assert.equal(getTaskNote(dailyTask, "2027-01-09"), "Reviewed deck A");
  assert.equal(getTaskNote(dailyTask, "2027-01-10"), "");
  assert.equal(getDailyNoteCount(dailyTask), 1);
  assert.equal(getDailyNoteCount(normalTask), 0);

  assert.deepEqual(buildTaskNotePatch(normalTask, "2027-01-10", "  Updated  "), {
    note: "Updated",
  });
  assert.deepEqual(buildTaskNotePatch(normalTask, "2027-01-10", "   "), {
    note: "",
  });

  const dailyAddPatch = buildTaskNotePatch(
    dailyTask,
    "2027-01-10",
    "  Finished deck B  "
  );
  assert.deepEqual(dailyAddPatch, {
    dailyNotes: {
      "2027-01-09": "Reviewed deck A",
      "2027-01-10": "Finished deck B",
    },
  });

  const dailyClearPatch = buildTaskNotePatch(dailyTask, "2027-01-09", "   ");
  assert.deepEqual(dailyClearPatch, { dailyNotes: {} });

  // buildDailyTogglePatch
  const toggleOn = buildDailyTogglePatch(dailyTask, "2027-01-10", "2027-01-10");
  assert.deepEqual(toggleOn.completedDates, ["2027-01-09", "2027-01-10"]);
  assert.equal(toggleOn.completed, true);
  assert.ok(toggleOn.completedAt);

  const toggleOff = buildDailyTogglePatch(
    { ...dailyTask, completedDates: ["2027-01-09", "2027-01-10"] },
    "2027-01-10",
    "2027-01-10"
  );
  assert.deepEqual(toggleOff.completedDates, ["2027-01-09"]);
  assert.equal(toggleOff.completed, false);

  // isTaskOverdue
  assert.equal(isTaskOverdue(normalTask, "2027-01-10"), true);
  assert.equal(isTaskOverdue({ ...normalTask, completed: true }, "2027-01-10"), false);
  assert.equal(isTaskOverdue(dailyTask, "2027-01-10"), false);

  // getDailyCalendarStatus
  assert.equal(getDailyCalendarStatus(dailyTask, "2027-01-09", "2027-01-10"), "completed");
  assert.equal(getDailyCalendarStatus(dailyTask, "2027-01-10", "2027-01-10"), "missed");
  assert.equal(getDailyCalendarStatus(dailyTask, "2027-01-12", "2027-01-10"), "upcoming");

  // getTasksForCalendarDate (including dismissed history cap)
  const dismissedDaily = {
    ...dailyTask,
    id: "d2",
    dismissed: true,
    dismissedAt: "2027-01-09",
  };
  const all = [normalTask, dailyTask, dismissedDaily];
  assert.deepEqual(
    getTasksForCalendarDate(all, "2027-01-08").map((t) => t.id),
    ["n1", "d1", "d2"]
  );
  assert.deepEqual(
    getTasksForCalendarDate(all, "2027-01-10").map((t) => t.id),
    ["d1"]
  );
});

// ============================================================================
// 2. Backend Model & Route Compatibility (no live MongoDB connection)
// ============================================================================

test("StudyData schema accepts notes, dailyNotes Map, daily fields, dismissed fields, and pomodoroSettings", () => {
  const doc = new StudyData({
    userId: new mongoose.Types.ObjectId(),
    tasks: [
      {
        title: "Normal Task",
        priority: "high",
        subject: "Physics",
        note: "Reviewed kinematics",
        completed: true,
        isDaily: false,
      },
      {
        title: "Daily Practice",
        priority: "medium",
        subject: "Math",
        isDaily: true,
        startDate: "2027-01-01",
        endDate: "2027-01-31",
        completedDates: ["2027-01-02", "2027-01-03"],
        dailyNotes: new Map([["2027-01-02", "Solved 15 problems"]]),
        dismissed: true,
        dismissedAt: "2027-01-05",
      },
    ],
    pomodoroSettings: { workDuration: 1800, breakDuration: 600 },
  });

  const err = doc.validateSync();
  assert.equal(err, undefined);
  assert.equal(doc.tasks[0].note, "Reviewed kinematics");
  assert.equal(doc.tasks[1].dailyNotes.get("2027-01-02"), "Solved 15 problems");
  assert.equal(doc.pomodoroSettings.workDuration, 1800);
});

test("StudyData schema rejects invalid dailyNotes keys and invalid startDate format", () => {
  const invalidDailyNotesDoc = new StudyData({
    userId: new mongoose.Types.ObjectId(),
    tasks: [
      {
        title: "Bad dailyNotes",
        isDaily: true,
        startDate: "2027-01-01",
        endDate: "2027-01-10",
        dailyNotes: new Map([["01-02-2027", "Bad key"]]),
      },
    ],
  });
  const errNotes = invalidDailyNotesDoc.validateSync();
  assert.ok(errNotes, "Expected validation error for non-YYYY-MM-DD dailyNotes key");
  assert.match(errNotes.message, /dailyNotes keys must be in YYYY-MM-DD format/);

  const invalidStartDoc = new StudyData({
    userId: new mongoose.Types.ObjectId(),
    tasks: [
      {
        title: "Bad startDate",
        isDaily: true,
        startDate: "2027/01/01",
        endDate: "2027-01-10",
      },
    ],
  });
  const errStart = invalidStartDoc.validateSync();
  assert.ok(errStart, "Expected validation error for invalid startDate format");
  assert.match(errStart.message, /startDate must be in YYYY-MM-DD format/);
});

test("dashboard router exports GET / and POST / handlers and preserves notes, daily fields, and pomodoroSettings", async () => {
  assert.equal(typeof dashboardRouter, "function");
  assert.ok(Array.isArray(dashboardRouter.stack));

  const getHandler = getRouteHandler(dashboardRouter, "get", "/");
  const postHandler = getRouteHandler(dashboardRouter, "post", "/");

  const origFindOne = StudyData.findOne;
  const origFindOneAndUpdate = StudyData.findOneAndUpdate;

  try {
    // Test GET / default structure when no document exists
    StudyData.findOne = () => ({
      populate: async () => null,
    });
    const getRes = createMockRes();
    await getHandler(
      { user: { id: "user-123" }, query: {} },
      getRes
    );
    assert.equal(getRes.statusCode, 200);
    assert.deepEqual(getRes.body, {
      userId: "user-123",
      tasks: [],
      pomodoroSettings: { workDuration: 1500, breakDuration: 300 },
    });

    // Test POST / rejects malformed daily task
    const badRes = createMockRes();
    await postHandler(
      {
        user: { id: "user-123" },
        body: {
          tasks: [{ title: "Broken Daily", isDaily: true, startDate: "bad", endDate: "2027-01-10" }],
        },
      },
      badRes
    );
    assert.equal(badRes.statusCode, 400);

    // Test POST / normalization & persistence payload
    let capturedUpdate = null;
    StudyData.findOneAndUpdate = async (_query, update) => {
      capturedUpdate = update;
      return { userId: "user-123", ...update.$set };
    };

    const postRes = createMockRes();
    await postHandler(
      {
        user: { id: "user-123" },
        body: {
          tasks: [
            {
              title: "Read Paper",
              note: "  Summary note  ",
              isDaily: false,
            },
            {
              title: "Daily Review",
              isDaily: true,
              startDate: "2027-01-01",
              endDate: "2027-01-10",
              completedDates: ["2027-01-03", "2027-01-02", "2027-01-02", "invalid"],
              dailyNotes: {
                "2027-01-02": "  Good session  ",
                "2027-01-03": "   ",
                "bad-date": "drop",
              },
              dismissed: true,
              dismissedAt: "2027-01-04",
            },
          ],
          pomodoroSettings: { workDuration: 2700, breakDuration: 450 },
        },
      },
      postRes
    );

    assert.equal(postRes.statusCode, 200);
    assert.ok(capturedUpdate && capturedUpdate.$set);
    const savedTasks = capturedUpdate.$set.tasks;
    assert.equal(savedTasks[0].note, "Summary note");
    assert.deepEqual(savedTasks[1].completedDates, ["2027-01-02", "2027-01-03"]);
    assert.deepEqual(savedTasks[1].dailyNotes, { "2027-01-02": "Good session" });
    assert.equal(savedTasks[1].isDaily, true);
    assert.equal(savedTasks[1].dismissed, true);
    assert.equal(savedTasks[1].dismissedAt, "2027-01-04");
    assert.deepEqual(capturedUpdate.$set.pomodoroSettings, {
      workDuration: 2700,
      breakDuration: 450,
    });
  } finally {
    StudyData.findOne = origFindOne;
    StudyData.findOneAndUpdate = origFindOneAndUpdate;
  }
});

// ============================================================================
// 3. Theme System: study-planner/src/themes.js & study-planner/index.html
// ============================================================================

test("themes.js includes spatial + 4 glassmorphic Spatial UI variants, cycles cleanly, and defines required tokens", () => {
  const expectedIds = ["spatial", "sunset", "emerald", "lime", "ivory"];
  for (const id of expectedIds) {
    assert.ok(THEME_ORDER.includes(id), `THEME_ORDER must include "${id}"`);
  }
  assert.equal(DEFAULT_THEME_ID, "spatial");

  // Cycle cleanly through THEME_ORDER and wrap back to first
  let current = THEME_ORDER[0];
  const visited = [current];
  for (let i = 0; i < THEME_ORDER.length; i++) {
    current = getNextThemeId(current);
    visited.push(current);
  }
  assert.equal(visited[visited.length - 1], THEME_ORDER[0]);
  assert.equal(new Set(visited.slice(0, THEME_ORDER.length)).size, THEME_ORDER.length);

  const requiredGlassTokens = [
    "glassBg",
    "shellBg",
    "shellBorder",
    "navbarBg",
    "modalBg",
    "accentPillBg",
  ];

  for (const id of expectedIds) {
    const theme = THEMES[id];
    assert.ok(theme, `THEMES["${id}"] must exist`);
    for (const token of requiredGlassTokens) {
      assert.ok(
        typeof theme[token] === "string" && theme[token].trim().length > 0,
        `Theme "${id}" missing Spatial glass token "${token}"`
      );
    }
    assert.ok(theme.primary, `Theme "${id}" missing primary`);
    assert.ok(
      theme.statColors &&
        theme.statColors.total &&
        theme.statColors.completed &&
        theme.statColors.pending &&
        theme.statColors.overdue,
      `Theme "${id}" missing statColors`
    );
    assert.ok(
      theme.priority &&
        theme.priority.low &&
        theme.priority.medium &&
        theme.priority.high,
      `Theme "${id}" missing priority colors`
    );
    assert.ok(
      Array.isArray(theme.subjectColors) && theme.subjectColors.length >= 5,
      `Theme "${id}" missing subjectColors`
    );
  }
});

test("index.html bootstraps all 5 theme IDs with spatial fallback", () => {
  const html = fs.readFileSync(path.join(studyPlannerDir, "index.html"), "utf8");
  for (const id of ["spatial", "sunset", "emerald", "lime", "ivory"]) {
    assert.ok(
      html.includes(`"${id}"`),
      `index.html theme bootstrap must reference "${id}"`
    );
  }
  assert.match(
    html,
    /setAttribute\(\s*["']data-theme["']\s*,\s*["']spatial["']\s*\)/,
    'index.html must fall back to "spatial" theme'
  );
});

// ============================================================================
// 4. Responsive CSS Guardrails: study-planner/src/style.css
// ============================================================================

test("style.css retains responsive CSS guardrails, Spatial shell layer, and all 5 theme blocks", () => {
  const css = fs.readFileSync(path.join(studyPlannerDir, "src", "style.css"), "utf8");
  const uiFiles = readUiSources();
  const allUiSource = Object.values(uiFiles).join("\n");

  const requiredCssPatterns = [
    "minmax(0,",
    "@container calendar (max-width: 640px)",
    ".modal-two-col",
    "@media (max-width: 768px)",
    ".app-sidebar",
    ".sidebar-goal-widget",
    ".calendar-task-titles",
    ".calendar-task-dots",
    ".spatial-shell::before",
  ];

  for (const snippet of requiredCssPatterns) {
    assert.ok(css.includes(snippet), `style.css missing guardrail: ${snippet}`);
  }

  const hasOverflowWrapAnywhere =
    css.includes("overflow-wrap: anywhere") ||
    allUiSource.includes('overflowWrap: "anywhere"') ||
    allUiSource.includes("overflowWrap: 'anywhere'");
  assert.ok(
    hasOverflowWrapAnywhere,
    "Expected overflow-wrap: anywhere in style.css or overflowWrap: 'anywhere' in UI components"
  );

  for (const id of ["spatial", "sunset", "emerald", "lime", "ivory"]) {
    assert.ok(
      css.includes(`[data-theme="${id}"]`),
      `style.css missing [data-theme="${id}"] block`
    );
  }
});

function extractMediaBlocks(css) {
  const blocks = [];
  const regex = /@media\s*\(\s*max-width\s*:\s*(\d+)px\s*\)\s*\{/g;
  let match;
  while ((match = regex.exec(css)) !== null) {
    const maxWidth = Number(match[1]);
    let depth = 1;
    let i = match.index + match[0].length;
    while (i < css.length && depth > 0) {
      if (css[i] === "{") depth++;
      else if (css[i] === "}") depth--;
      i++;
    }
    blocks.push({
      maxWidth,
      body: css.slice(match.index + match[0].length, i - 1),
    });
  }
  return blocks;
}

test("style.css wraps navbar/search cleanly on tablet (>768px) and resets navbar border-radius on mobile (<=768px)", () => {
  const css = fs.readFileSync(path.join(studyPlannerDir, "src", "style.css"), "utf8");
  const mediaBlocks = extractMediaBlocks(css);

  const hasTabletWrap = mediaBlocks.some((b) => {
    if (b.maxWidth <= 768) return false;
    const navbarMatch = b.body.match(/\.navbar-container\s*\{([^}]*)\}/s);
    const searchMatch = b.body.match(/\.topbar-search-wrap\s*\{([^}]*)\}/s);
    return Boolean(
      navbarMatch &&
        /flex-wrap\s*:\s*wrap/.test(navbarMatch[1]) &&
        searchMatch &&
        /order\s*:\s*3/.test(searchMatch[1]) &&
        /flex\s*:\s*1\s+1\s+100%/.test(searchMatch[1])
    );
  });
  assert.ok(
    hasTabletWrap,
    "style.css must include a @media (max-width: >768px) rule wrapping .navbar-container and setting .topbar-search-wrap { order: 3; flex: 1 1 100%; }"
  );

  const mobileBlock = mediaBlocks.find((b) => b.maxWidth === 768);
  assert.ok(mobileBlock, "style.css missing @media (max-width: 768px) block");
  assert.match(
    mobileBlock.body,
    /\.navbar-container\s*\{[^}]*border-radius\s*:\s*0(?:\s*!important)?\s*;/s,
    "style.css @media (max-width: 768px) must reset .navbar-container border-radius: 0"
  );
});

// ============================================================================
// 5. Preserved UI/Code Contracts: src/App.jsx & src/components/*.jsx
// ============================================================================

test("UI contracts: dynamic subjects only (no hardcoded SUBJECTS, DEFAULT_TASKS, or 'Other' fallback)", () => {
  const uiFiles = readUiSources();
  for (const [name, content] of Object.entries(uiFiles)) {
    assert.equal(
      /\b(?:const|let|var)\s+SUBJECTS\b/.test(content),
      false,
      `${name} must not define hardcoded SUBJECTS constant`
    );
    assert.equal(
      /\bDEFAULT_TASKS\b/.test(content),
      false,
      `${name} must not contain dead DEFAULT_TASKS constant`
    );
    assert.equal(
      /(?:subject\s*[:?]+\s*["']Other["']|\|\|\s*["']Other["']|\?\?\s*["']Other["']|value=["']Other["'])/.test(
        content
      ),
      false,
      `${name} must not use "Other" as a subject fallback`
    );
  }
});

test("UI contracts: TaskDetailModal, TaskCard, CalendarPage, Dashboard, and App.jsx preserve required behaviors & Spatial zones", () => {
  const uiFiles = readUiSources();
  const allUiSource = Object.values(uiFiles).join("\n");
  const appSrc = uiFiles["App.jsx"];

  // TaskDetailModal contracts
  const modalSrc = findComponentSource(uiFiles, "components/Modals.jsx", "TaskDetailModal");
  assert.ok(modalSrc.length > 0, "TaskDetailModal source not found");
  for (const token of [
    "Add note",
    "Save Note",
    "Keep Note",
    "Remove Note",
    "Permanent Dismiss",
  ]) {
    assert.ok(
      modalSrc.includes(token),
      `TaskDetailModal must preserve "${token}"`
    );
  }

  // TaskCard contracts
  const taskCardSrc = findComponentSource(uiFiles, "components/TasksPage.jsx", "TaskCard");
  assert.ok(taskCardSrc.length > 0, "TaskCard source not found");
  assert.match(
    taskCardSrc,
    /\{\s*openNote:\s*true\s*\}/,
    "TaskCard must pass { openNote: true } when toggling task completion"
  );
  assert.ok(
    taskCardSrc.includes("Learned: ") && taskCardSrc.includes("Note: "),
    'TaskCard must display "Learned: " / "Note: " note previews'
  );

  // CalendarPage contracts
  const calendarSrc = findComponentSource(
    uiFiles,
    "components/CalendarPage.jsx",
    "CalendarPage"
  );
  assert.ok(calendarSrc.length > 0, "CalendarPage source not found");
  assert.ok(
    calendarSrc.includes("DAILY_DOT_COLORS"),
    "CalendarPage must use DAILY_DOT_COLORS"
  );
  assert.ok(
    calendarSrc.includes("Learned: ") && calendarSrc.includes("Note: "),
    "CalendarPage must display note previews"
  );

  // Dashboard contracts + 4 Spatial zones
  const dashSrc = findComponentSource(uiFiles, "components/Dashboard.jsx", "Dashboard");
  assert.ok(dashSrc.length > 0, "Dashboard source not found");
  for (const token of [
    "7D",
    "30D",
    "All",
    "Filter",
    "getEarliestTrackedDate",
    "buildProgressChartData",
    "generateStudyPlan",
    "Total Tasks",
    "Completed",
    "Pending",
    "Overdue",
    "spatial-dash-top",
    "spatial-metrics-grid",
    "spatial-strip",
    "accentPillBg",
  ]) {
    assert.ok(
      dashSrc.includes(token),
      `Dashboard must preserve "${token}"`
    );
  }

  // App.jsx + shell contracts
  for (const token of [
    "msUntilNextMidnight",
    "window.innerWidth > 768",
    "isIncludedInDailyProgress",
  ]) {
    assert.ok(appSrc.includes(token), `App.jsx must preserve "${token}"`);
  }
  assert.ok(
    allUiSource.includes("minWidth: 0"),
    "App/shell UI must preserve minWidth: 0 flex/grid overflow guard"
  );
});
