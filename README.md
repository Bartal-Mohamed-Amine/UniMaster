# UniMaster

[![Tests](https://github.com/Bartal-Mohamed-Amine/UniMaster/actions/workflows/tests.yml/badge.svg)](https://github.com/Bartal-Mohamed-Amine/UniMaster/actions/workflows/tests.yml)

A university platform where teachers run courses and quizzes, students follow their progress, and admins manage accounts.

**[Try the demo](https://bartal-mohamed-amine.github.io/UniMaster/)**: it opens as a student, and one button switches you to the teacher.

![The student dashboard](docs/dashboard.jpg)

| Part | Built with |
|---|---|
| API (`backend/`) | Node.js, Express, PostgreSQL, 13 tables |
| Interface (`*.html`, `web/`) | HTML, Tailwind CSS, plain JavaScript modules, anime.js, ECharts |
| Tests | 22 API tests on a real database, plus one browser test of the full teacher and student flow |

The online demo is static, so [`web/demo.js`](web/demo.js) answers in place of the API and keeps its data in your browser. Run the project yourself and the same interface uses the real API.

## The four pages

- **Dashboard:** GPA, credits, deadlines, recent activity, and the AI teaching assistant
- **Courses:** search, filters, and a panel for each course with its quizzes, assignments and files
- **Quiz:** a timer, a progress ring, explained answers, and a leaderboard
- **Profile:** score charts, a GPA calculator, achievements, and a transcript to download

Teachers use the same pages to create courses, write quizzes, share files and grade work. Every number comes from one request, `GET /api/users/overview`, and [`web/progress.js`](web/progress.js) turns it into grades and achievements.

## What the API does

- **Accounts:** registration, login, refresh tokens that are revoked when the password changes
- **Courses:** search and filters, enrolment, file uploads
- **Assignments:** students hand in and revise work, teachers grade it with feedback, then it locks
- **Quizzes:** attempts timed by the server, automatic scoring, statistics, leaderboard, study streaks
- **Administration:** user management, analytics, a health check that queries the database
- **AI assistant (optional):** chat, summaries, quiz generation and essay feedback through the OpenAI API

## Security decisions

- The API refuses to start without JWT secrets, instead of falling back to a default.
- Nobody can register as a teacher or admin. An admin grants those roles.
- Ownership is checked from the URL. A teacher cannot edit another teacher's quiz by sending their own course id.
- Password hashes are removed in the model, so no route can return one by mistake.
- Quiz answers stay hidden until the student has submitted, and answers sent after the time limit do not count.
- The interface escapes everything users type.

Each of these has a test in [`backend/tests/api.test.js`](backend/tests/api.test.js).

## Run it

You need Node.js 20+ and PostgreSQL 13+.

```bash
cd backend
npm install
cp .env.example .env        # fill in DB_PASSWORD and the two JWT secrets
createdb unimaster_db
npm run db:migrate
npm run db:seed             # demo accounts: teacher@demo.unimaster / demo-password
npm run dev                 # http://localhost:5000
```

Or with Docker, once `backend/.env` is filled in, from the `backend` folder:

```bash
docker compose up --build
```

After changing a Tailwind class, rebuild the stylesheet from the root folder with `npm install && npm run css`.

Run the tests, which use a separate database:

```bash
createdb unimaster_test
npm test
```

## Structure

```
*.html, web/           interface, and demo.js which replaces the API online
vendor/                anime.js, Typed.js and ECharts
e2e/                   browser test
backend/
├── server.js          Express app, also serves the interface
├── migrations/        13 tables
├── seeds/             demo data
├── src/
│   ├── routes/        URLs and permissions
│   ├── controllers/   request handling
│   ├── models/        Objection.js models and queries
│   ├── middleware/    authentication, errors
│   └── services/      OpenAI client
└── tests/
```

## Not done yet

- The assistant on the dashboard only uses the chat route. Summaries, quiz generation and essay feedback have no screen of their own.
- No password reset, because the project sends no email
