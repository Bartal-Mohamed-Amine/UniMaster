# UniMaster

[![API tests](https://github.com/Bartal-Mohamed-Amine/UniMaster/actions/workflows/api-tests.yml/badge.svg)](https://github.com/Bartal-Mohamed-Amine/UniMaster/actions/workflows/api-tests.yml)

A university platform where teachers run courses and quizzes, students follow their progress, and admins manage accounts.

**[Open the interface demo](https://bartal-mohamed-amine.github.io/UniMaster/)**

The repository has two parts:

| Part | What it is | State |
|---|---|---|
| `backend/` | REST API: Node.js, Express, PostgreSQL | Working, 16 end-to-end tests |
| `*.html`, `main.js` | Interface: HTML, Tailwind CSS, JavaScript | Demo on sample data, not connected to the API yet |

## What the API does

- **Accounts:** registration, login, refresh tokens that are revoked when the password changes
- **Courses:** search and filters, enrolment, file uploads, assignments
- **Quizzes:** timed attempts, automatic scoring, statistics, leaderboard, study streaks
- **Administration:** user management, analytics, a health check that queries the database
- **AI assistant (optional):** chat, summaries, quiz generation and essay feedback through the OpenAI API

## Security decisions

- The API refuses to start without JWT secrets, instead of falling back to a default.
- Nobody can register as a teacher or admin. An admin grants those roles.
- Ownership is checked from the URL. A teacher cannot edit another teacher's quiz by sending their own course id.
- Password hashes are removed in the model, so no route can return one by mistake.
- Quiz answers stay hidden until the student has submitted.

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
npm run dev                 # http://localhost:5000/api/health
```

Or with Docker, once `.env` is filled in:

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
backend/
├── server.js          Express app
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

## Next

- Connect the interface to the API
- Let students hand in assignments (the table and model exist, the route does not)
- Enforce quiz time limits on the server
