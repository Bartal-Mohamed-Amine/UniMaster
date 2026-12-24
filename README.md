# UniMaster

[![Tests](https://github.com/Bartal-Mohamed-Amine/UniMaster/actions/workflows/tests.yml/badge.svg)](https://github.com/Bartal-Mohamed-Amine/UniMaster/actions/workflows/tests.yml)

A university platform where teachers run courses and quizzes, students follow their progress, and admins manage accounts.

**[Try the demo](https://bartal-mohamed-amine.github.io/UniMaster/)**: sign in as a student or a teacher with one click.

| Part | Built with |
|---|---|
| API (`backend/`) | Node.js, Express, PostgreSQL, 13 tables |
| Interface (`index.html`, `web/`) | Plain JavaScript modules, no framework and no build step |
| Tests | 19 API tests on a real database, plus one browser test of the full teacher and student flow |

The online demo is static, so [`web/demo.js`](web/demo.js) answers in place of the API and keeps its data in your browser. Run the project yourself and the same interface uses the real API.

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

Run the tests, which use a separate database:

```bash
createdb unimaster_test
npm test
```

## Structure

```
index.html, web/       interface and demo stand-in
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

- File uploads and the AI routes exist in the API but have no screen
- No password reset, because the project sends no email
