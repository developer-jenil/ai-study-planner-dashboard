# 📚 StudyFlow: AI-Powered Study Planner Dashboard

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://smart-learning-tracker.netlify.app/)
[![GitHub Repo](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/developer-jenil/ai-study-planner-dashboard)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)](https://nodejs.org/)
[![Express](https://img.shields.io/badge/Express-000000?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![MongoDB](https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white)](https://www.mongodb.com/)
[![Redis](https://img.shields.io/badge/Redis-DC382D?style=for-the-badge&logo=redis&logoColor=white)](https://redis.io/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)

**Live App:** [https://smart-learning-tracker.netlify.app/](https://smart-learning-tracker.netlify.app/)

A full-stack **Spatial UI** study planner dashboard for tracking tasks, recurring daily schedules, post-completion notes, Pomodoro focus sessions, calendar history, and progress analytics. Built with a **React 19 + Vite 8** frontend and a **Node.js + Express 5** REST API backed by **MongoDB (Mongoose 9)** and optional **Redis** caching.

---

## ✨ Key Features

- **Spatial UI Shell & 5 Themes:** Floating rounded translucent shell, slim circular icon rail (`248px` mobile drawer at `<= 768px`), and pill-tabbed top bar with instant search popover, quick actions, notifications, and profile menu. Cycles across **Spatial Obsidian** (default), **Sunset Berry**, **Emerald Forest**, **Lime**, and **Paper Light (Ivory)**.
- **Dashboard Overview:**
  - Left `Study Overview` radial focus orb with a quick-launch Pomodoro button.
  - `2×2` metric cards (`Total Tasks`, `Completed`, `Pending`, `Overdue`) and right-side `My Study Schedule` (`AI Plan` / `Upcoming`).
  - Interactive progress chart supporting **`7D`**, **`30D`**, **`All`** (earliest tracked date across task history), and custom **Start–End Date** filtering (`Filter` button or clicking the chart card), with automatic bucketing for multi-year ranges and rich hover tooltips.
  - Priority Split and Subject Overview charts plus a bottom quick-switch navigation strip.
- **Task Notes & Reflections:** Separate post-completion/status notes (`note` for normal tasks, per-date `dailyNotes` map for daily tasks) in addition to task `description`. Checking a task complete or incomplete from the Tasks page opens the detail modal with the **Add note** checkbox ready, adapts labels to completion state (*What I learned* vs. *Reason not completed / Notes*), and displays note previews on task cards and calendar days.
- **Recurring Daily Tasks & Calendar History:** Daily schedules (`startDate`–`endDate`) reset automatically after local midnight, track completion counts per date, support **Permanent Dismiss** (removed from Tasks while preserving Calendar history), and display color-coded status dots (`completed`, `missed`, `upcoming`).
- **Accurate Daily Progress Widget:** Sidebar Daily Progress counts active daily tasks, pending normal tasks, and tasks completed *today* (excluding older completed tasks and ended/future/dismissed daily schedules), while Dashboard totals and the Tasks nav badge continue tracking all visible tasks.
- **Dynamic Subjects Only:** Subject filters and Add/Edit Task autocomplete suggestions are derived exclusively from subjects on your created tasks—no hardcoded subject defaults or `"Other"` fallback.
- **Responsive & Smooth Performance:** `minmax(0, ...)` grid tracks, container-query calendar adaptation (`@container calendar (max-width: 640px)`), `.modal-two-col` stacking on small viewports, auto-collapsing sidebar at `768px`, and lightweight non-stacked glass layers for smooth scrolling.
- **AI Study Plan & Pomodoro Timer:** Weighted urgency prioritization recommends the top 3 tasks with suggested focus hours, paired with a customizable Pomodoro interval modal persisted per user.

---

## 🏗️ System Architecture

```mermaid
graph TD
    subgraph Client [Frontend SPA - React 19 / Vite 8 / Netlify]
        UI[Spatial UI Shell & 5 Themes] --> Charts[Recharts Analytics & Date Filters]
        UI --> Pomodoro[Pomodoro Timer & Task Notes]
        Charts --> Fetch[Native Fetch API Client]
        Fetch --> AuthState[JWT Session Storage]
    end

    subgraph API [Backend Server - Node.js / Express 5]
        Fetch --> Cors[CORS Middleware]
        Cors --> JWT[JWT Auth Middleware]
        JWT --> CacheCheck{Optional Redis Cache}
        CacheCheck -- Hit --> Respond[JSON Response]
        CacheCheck -- Miss / Disabled --> Controller[Route Controllers]
        Controller --> Mongo[Mongoose ODM]
    end

    subgraph Storage [Storage Layer]
        Mongo --> MongoDB[(MongoDB Atlas)]
        Controller --> Redis[(Redis Cache - Optional)]
        Controller -. Pre-configured Pool .-> PG[(PostgreSQL Pool)]
    end
```

---

## 🧠 Core Engineering Details

### 1. AI Task Prioritization
Ranks active visible tasks (excluding dismissed schedules and already-completed tasks) by urgency score:

$$S_t = W_{\text{priority}} - 2 \cdot \max(T_{\text{remaining}}, 0)$$

- $W_{\text{priority}}$: **High** = 30, **Medium** = 20, **Low** = 10.
- $T_{\text{remaining}}$: calendar days from today until the deadline (`0` for daily tasks due today).
- Recommends the top 3 tasks with suggested focus durations (**High**: `2h`, **Medium**: `1.5h`, **Low**: `1h`).

*Reference:* [`study-planner/src/App.jsx`](study-planner/src/App.jsx) (`generateStudyPlan`)

### 2. Optional Two-Tier Redis Caching
- **User Auth Cache:** `user:email:${email}` cached for 24 hours.
- **Dashboard Payload Cache:** `user:dashboard:${userId}:${limitStr}:${offset}` cached for 1 hour.
- **Invalidation:** Uses cursor-based `SCAN` (`user:dashboard:${userId}:*`) on updates.
- **Graceful Fallback:** Connects only when `REDIS_URL` is configured and continues without cache if Redis is unavailable.

*References:* [`server/config/redis.js`](server/config/redis.js), [`server/routes/auth.js`](server/routes/auth.js), [`server/routes/dashboard.js`](server/routes/dashboard.js)

### 3. Database Schema

```mermaid
erDiagram
    USER {
        ObjectId id PK
        string email UK
        string password
        date createdAt
        date updatedAt
    }
    STUDY_DATA {
        ObjectId id PK
        ObjectId userId FK
        object pomodoroSettings
        array tasks
        date createdAt
        date updatedAt
    }
    TASK {
        ObjectId id PK
        string title
        string priority
        date deadline
        string subject
        string description
        string note
        map dailyNotes
        boolean completed
        date completedAt
        boolean isDaily
        string startDate
        string endDate
        array completedDates
        boolean dismissed
        string dismissedAt
        date createdAt
    }

    USER ||--|| STUDY_DATA : "has profile"
    STUDY_DATA ||--o{ TASK : "embeds list"
```

Configured indexes: `tasks.completed`, `tasks.priority`, `tasks.subject`, `tasks.deadline`, `tasks.isDaily`, and `tasks.createdAt`.

*Reference:* [`server/models/StudyData.js`](server/models/StudyData.js)

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 8, Recharts, Lucide | Spatial UI SPA, charts, date-range filtering, responsive layouts |
| **Hosting** | Netlify | Live frontend hosting (`smart-learning-tracker.netlify.app`) |
| **Backend** | Node.js (>=20.19), Express 5, JWT, bcryptjs | Stateless REST API and authentication |
| **Database** | MongoDB Atlas (Mongoose 9) | Primary document store for users, tasks, notes, and timer settings |
| **Cache** | Redis 6 (optional) | Cache-aside layer for auth profiles and dashboard payloads |
| **Future Pool** | PostgreSQL (`pg` 8) | Pre-configured pool (`max: 20`) in `server/config/pg.js` |

---

## 📂 Project Structure

```text
ai-study-planner-dashboard/
├── study-planner/                    # Frontend SPA (React 19 + Vite 8)
│   ├── src/
│   │   ├── components/
│   │   │   ├── AuthScreen.jsx        # Login / registration screen
│   │   │   ├── CalendarPage.jsx      # Month grid, history dots & day details
│   │   │   ├── Dashboard.jsx         # Spatial Dashboard, charts & date filters
│   │   │   ├── Modals.jsx            # Task, Task Detail (notes) & Pomodoro modals
│   │   │   ├── SpatialShell.jsx      # Floating shell, icon rail & pill top bar
│   │   │   ├── TasksPage.jsx         # Filters, task cards & note previews
│   │   │   └── ThemeContext.jsx      # Theme state & glass surface helpers
│   │   ├── App.jsx                   # Root state, API sync & routing
│   │   ├── dailyTaskUtils.js         # Date, note, daily progress & chart helpers
│   │   ├── index.jsx                 # React mount point
│   │   ├── style.css                 # Themes, Spatial shell & responsive rules
│   │   └── themes.js                 # 5 glassmorphic theme definitions
│   ├── tests/
│   │   └── regression.test.mjs       # Automated utility, API & UI contract tests
│   ├── index.html                    # Entry HTML & theme bootstrap
│   ├── package.json
│   └── vite.config.js
│
└── server/                           # Backend REST API (Node.js + Express 5)
    ├── config/
    │   ├── db.js                     # MongoDB connection (maxPoolSize: 20)
    │   ├── redis.js                  # Optional Redis client with retry limit
    │   └── pg.js                     # Pre-configured PostgreSQL pool
    ├── middleware/
    │   └── auth.js                   # JWT bearer auth middleware
    ├── models/
    │   ├── User.js                   # User schema
    │   └── StudyData.js              # StudyData & Task subdocument schema
    ├── routes/
    │   ├── auth.js                   # Register & login endpoints
    │   └── dashboard.js              # Paginated GET & normalized POST dashboard
    ├── server.js                     # Express entrypoint
    └── package.json
```

---

## 🔌 API Reference

### Authentication
| Method | Endpoint | Access | Payload | Description |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | `{ "email", "password" }` | Creates account with bcrypt-hashed password and returns signed JWT. |
| `POST` | `/api/auth/login` | Public | `{ "email", "password" }` | Authenticates via Redis cache (or MongoDB on miss) and returns JWT. |

### Dashboard & Tasks
| Method | Endpoint | Access | Query / Body | Description |
| :--- | :--- | :--- | :--- | :--- |
| `GET` | `/api/dashboard` | Private | Optional `?limit=5&offset=0` | Returns authenticated user's tasks, notes, and Pomodoro settings. |
| `POST` | `/api/dashboard` | Private | `{ "tasks", "pomodoroSettings" }` | Normalizes and saves tasks (including `note` / `dailyNotes`) and timer settings; invalidates Redis cache keys. |

---

## 🚀 Quick Start (Local Development)

### Prerequisites
- [Node.js](https://nodejs.org/) `>= 20.19.0`
- [MongoDB](https://www.mongodb.com/) (Atlas cluster or local instance)
- [Redis](https://redis.io/) (optional; leave `REDIS_URL` unset to run without cache)

### 1. Clone the repository
```bash
git clone https://github.com/developer-jenil/ai-study-planner-dashboard.git
cd ai-study-planner-dashboard
```

### 2. Backend Setup (`server/`)
```bash
cd server
npm install
```
Create `server/.env`:
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@cluster.mongodb.net/study_planner?retryWrites=true&w=majority
JWT_SECRET=your_jwt_secret_key_here
REDIS_URL=redis://127.0.0.1:6379
NODE_ENV=development
```
Start the API server:
```bash
npm run dev
```
*(If your local DNS refuses `mongodb+srv://` SRV lookups in Node, start with `node -e "require('dns').setServers(['1.1.1.1','1.0.0.1']); require('./server.js');"`.)*

### 3. Frontend Setup (`study-planner/`)
```bash
cd ../study-planner
npm install
```
Create `study-planner/.env`:
```env
VITE_API_URL=http://localhost:5000/api
```
Start the Vite dev server:
```bash
npm run dev
```
Open `http://localhost:5173`.

### 4. Production Build & Tests
```bash
cd study-planner
npm run build
npm test
```

---

## 🌐 Deployment

- **Frontend (Netlify):** Deployed at [https://smart-learning-tracker.netlify.app/](https://smart-learning-tracker.netlify.app/) from `study-planner/` (`npm run build`, publish dir `dist/`). Set `VITE_API_URL` in Netlify environment variables to point to your live backend API URL ending in `/api`.
- **Backend API:** Deploy `server/` with `PORT`, `MONGO_URI`, `JWT_SECRET`, and optional `REDIS_URL` configured as environment variables.

---

## 🔐 Security Practices

- Salted password hashing with `bcryptjs`.
- Stateless JWT bearer authentication protecting private routes.
- Per-user Redis cache keys (`user:dashboard:${req.user.id}:*`).
- Secrets and connection strings kept in gitignored `.env` files.

---

## 📄 License

This project is licensed under the MIT License.
