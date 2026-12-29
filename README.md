# Study Sprout 🌱

<<<<<<< HEAD
Study Sprout is a study planner for college students. Add your assignments, see what's due in a list or on a calendar, focus with built-in study timers, and compete with friends on a leaderboard.
=======
Hosted on render here:
https://study-planner-vle6.onrender.com/

## Group (014-2):
>>>>>>> 3a44996c1b986b5c4792f9e3698dc0c85925cae2

**Live site:** https://study-planner-vle6.onrender.com/

Built by **The Bug Busters** (Team 014-2) for CU Boulder.

## Features

- **Accounts:** register and log in. Passwords are hashed with argon2, and sessions are kept with a cookie.
- **Assignments:** add, edit, delete, and check off assignments (title, course, due date). Course names autocomplete from ones you've already used.
- **Weekly progress:** a progress bar shows how many of this week's assignments you've finished.
- **Study dashboard:** a pop-up with two views of your assignments, a to-do list and a monthly calendar.
- **Study timer:** pick a technique and let the timer run your focus and break blocks.
  - Pomodoro (25 min focus, 5 min break, longer break every 4th round)
  - 52/17
  - 90-minute block
  - Flowtime (work until your focus fades, then take a break of one fifth of the time you worked)
  - Custom length
- **Break screen:** when a focus block ends, pick a break activity: daily games (Wordle, Connections, Krillion, and more), music, reading, or an away-from-screen idea. Links open in a new tab so the timer keeps running.
- **Eat the frog:** pick your hardest assignment before you start the timer, and mark it done when the session ends.
- **Friends and leaderboard:** search for friends by username and see how you rank. You earn 1 point for each assignment you complete, and lose it if you un-check the assignment. View the leaderboard for everyone or just your friends.
- **Dark mode:** toggle in the navigation bar. Your choice is remembered in your browser.

## Tech stack

| Area | Tools |
|---|---|
| Server | Node.js, Express 5 |
| Templates | Handlebars (express-handlebars) |
| Database | PostgreSQL (pg-promise) |
| Auth | express-session, argon2 |
| Front end | Bootstrap 5 (CDN), plain JavaScript, custom CSS |
| Tests | Mocha, Chai, chai-http |
| Dev environment | Docker Compose |

## Getting started

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/) installed and running. Everything else (Node, Postgres) runs in containers.

### 1. Clone the repo

```bash
git clone https://github.com/nmzitalantyra/study-planner.git
cd study-planner/ProjectSourceCode
```

### 2. Create a `.env` file

The `.env` file holds your database settings and a session secret. It is gitignored, so each person creates their own.

**Mac, Linux, or Git Bash:**

```bash
./generate_env_file.sh
```

**Windows PowerShell:**

```powershell
$secret = -join ((1..64) | ForEach-Object { '{0:x}' -f (Get-Random -Maximum 16) })
@"
POSTGRES_HOST=db
POSTGRES_USER=postgres
POSTGRES_PASSWORD=password
POSTGRES_DB=study_sprout
SESSION_SECRET=$secret
"@ | Set-Content -Encoding ascii .env
```

### 3. Start the app

```bash
docker compose up
```

The first run downloads images and installs packages, so it takes a few minutes. When the server is ready, open http://localhost:3000.

### 4. Log in

The database starts with a few demo accounts. All of them use the password `password`:

| Username | Notes |
|---|---|
| `test` | A blank account to try things out |
| `Alex`, `Tony`, `Taylor`, `Riley`, `Jordan`, `Sam` | Demo users with leaderboard scores, handy for testing friends |

You can also register your own account.

### Useful commands

| Task | Command |
|---|---|
| Stop the app | `Ctrl+C`, or `docker compose down` |
| Start over with a fresh database | `docker compose down -v` then `docker compose up` |
| Open a database shell | `docker compose exec db psql -U postgres -d study_sprout` |

The SQL files in `src/init_data/` only run when the database is first created. After changing them, run `docker compose down -v` to rebuild the database.

## Running the tests

Tests run in a separate Docker environment with their own throwaway database, so they never touch your development data.

1. In `ProjectSourceCode/`, copy `.env.test.example` to `.env.test` and fill in the values. The database name must end in `_test`, or the app refuses to run in test mode.
2. Run:

```bash
docker compose -p lab10-tests -f docker-compose.test.yaml run --rm --no-deps tests npm ci
docker compose -p lab10-tests -f docker-compose.test.yaml up --abort-on-container-exit --exit-code-from tests
docker compose -p lab10-tests -f docker-compose.test.yaml down
```

More detail, including the registration rules the tests check, is in [`ProjectSourceCode/test/README.md`](ProjectSourceCode/test/README.md).

## Project structure

```
study-planner/
├── README.md
├── MilestoneSubmissions/        Course deliverables (UAT plan, use case diagram, wireframes)
└── ProjectSourceCode/
    ├── docker-compose.yaml      Dev setup: web server + Postgres
    ├── docker-compose.test.yaml Test setup
    ├── generate_env_file.sh     Creates the .env file
    ├── package.json
    ├── test/                    Mocha tests
    └── src/
        ├── index.js             Starts the server (port 3000)
        ├── app.js               Express setup and all routes
        ├── db.js                Postgres connection
        ├── validateRegistration.js
        ├── init_data/           SQL that creates the tables and demo users
        ├── resources/
        │   ├── css/style.css    All styles, including dark mode
        │   ├── js/              Timer logic and the break activity list
        │   └── img/             Logo and images
        └── views/
            ├── layouts/main.hbs Page wrapper
            ├── pages/           Landing, login, register, home, leaderboard
            └── partials/        Header, footer, and the pop-ups
                                 (tasks, edit tasks, timer, dashboard, friends)
```

## Routes

| Method | Path | What it does |
|---|---|---|
| GET | `/` | Landing page, or redirects to `/home` if logged in |
| GET, POST | `/register` | Sign-up form and account creation |
| GET, POST | `/login` | Log-in form and authentication |
| GET | `/logout` | Ends the session |
| GET | `/home` | Main dashboard (needs login) |
| POST | `/add-assignment` | Create an assignment |
| POST | `/assignments/:id/edit` | Edit an assignment |
| POST | `/assignments/:id/toggle` | Mark complete or incomplete, and update your score |
| POST | `/assignments/:id/delete` | Delete an assignment |
| GET | `/leaderboard` | Rankings. Add `?view=friends` for friends only |
| GET | `/friends/search?q=` | Find users by username (3+ letters), returns JSON |
| POST | `/friends/add` | Add a friend, returns JSON |
| GET | `/welcome` | Returns a JSON welcome message (used by tests) |

Assignment and friend actions only work on the logged-in user's own data.

## Database

Three tables, defined in `src/init_data/01_create.sql`:

- **`users`**: `id`, `username` (unique, up to 32 characters), `email` (format checked, unique ignoring case), `password_hash`, `score`
- **`assignments`**: `id`, `user_id`, `title`, `course`, `due_date`, `completed`, `created_at`
- **`friendships`**: `user_id`, `friend_id` (a row means the first user added the second as a friend)

Deleting a user also deletes their assignments and friendships.

## Team

Team 014-2, **The Bug Busters**.

| Name | GitHub | Email |
|---|---|---|
| Rayan Alsolami | `RayanAlsolami` | ryan.alsolami@colorado.edu |
| Andrey Bagaryan | `HamshenPanzer` | andrey.bagaryan@colorado.edu |
| Aiden Bain | `AidenBain` | aiden.bain@colorado.edu |
| Eshaan Murali | `eshaanmurali` | eshaan.murali@colorado.edu |
| Yegor Tryndin | `yegorxyz` | yegor.tryndin@colorado.edu |
| Zita Zitalantyra | `nmzitalantyra` | zita.zitalantyra@colorado.edu |