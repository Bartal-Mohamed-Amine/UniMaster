# 🎓 UniMaster – Smart University Management App

A next-generation **university management platform** connecting **students**, **teachers**, and **administration** in a single ecosystem.

https://bartal-mohamed-amine.github.io/UniMaster/
---

## 1. 30,000 ft View

```ascii
┌---------------------┐     ┌---------------------┐
|  Web (React 18)     |     |  Mobile (React-Native)|
|  Vite | TypeScript  |     |  Expo | Hermes       |
└---------▲-----------┘     └---------▲-----------┘
          | REST / WebSocket          | REST / WebSocket
          |                         |
          ▼-------------------------▼
        API-Gateway (Express 4) – BFF pattern
          ▲             ▲             ▲
          |             |             |
    ┌-----┴-----┐  ┌----┴-----┐  ┌----┴-----┐
    |  Auth S.  |  | AI S.    |  | Notif S. |
    └-----------┘  └----------┘  └----------┘
          ▲             ▲             ▲
          |Prisma       |OpenAI       |FCM
          ▼             ▼             ▼
┌---------------------------------------------------┐
|  PostgreSQL 14  |  Redis 7  |  MinIO / S3        |
|  (1NF schema)   |  (cache)  |  (object store)    |
└---------------------------------------------------┘
````

---

## 2. Folder Structure (Monorepo)

```
UniMaster/
├── apps/
│   ├── web/                  # React SPA (Vite)
│   ├── mobile/               # React-Native (Expo)
│   └── admin/                # Next.js dashboard
├── services/
│   ├── api/                  # Express micro-kernel
│   ├── ai-worker/            # Python AI jobs
│   └── realtime/             # Socket.io server
├── packages/
│   ├── ui/                   # Shared component library
│   ├── types/                # TypeScript contracts
│   └── config/               # ESLint, Prettier, tsconfig
├── infra/
│   ├── docker/               # Dockerfiles + compose
│   ├── terraform/            # AWS infra (ECS, RDS, S3)
│   └── k8s/                  # Helm charts
└── tools/
    ├── seed/                 # Prisma seeders & fake data
    └── migrations/           # Custom SQL rolls
```

---

## 3. Backend (`services/api`)

### 3.1 Entrypoints

```
src/
├── server.ts         # HTTP + WS bootstrap
├── app.ts            # Express app factory (for testing)
└── bootstrap/        # DB, Redis, cron jobs, Swagger
```

### 3.2 Layered Architecture

```
src/
├── routes/           # Router definitions (OpenAPI 3.1)
├── controllers/      # thin controllers: req → service → res
├── services/         # business logic & 3rd-party calls
├── repositories/     # Prisma + raw SQL queries
├── middlewares/      # auth, RBAC, logging, rate-limit
├── validators/       # Joi / Zod schemas
├── utils/            # CSV, PDF, crypto, date helpers
└── types/            # TypeScript types
```

### 3.3 Domain Examples

| File                         | Responsibility                                  |
| ---------------------------- | ----------------------------------------------- |
| `services/quizService.ts`    | Quiz logic: shuffle, timer, anti-cheat, scoring |
| `services/aiService.ts`      | AI prompts, fallback logic, token limits        |
| `repositories/courseRepo.ts` | Filter, search, pagination                      |
| `middlewares/rbac.ts`        | Role-based access control logic                 |

### 3.4 Async Jobs

* BullMQ (Redis) – PDF parsing, batch emails, AI quiz generation
* Python workers (`services/ai-worker`)
* Dead-letter queue + retries via Bull-Board

### 3.5 Testing

```
__tests__/
├── unit/           # Jest + sinon
├── integration/    # supertest + testcontainers
└── fixtures/       # Factory pattern (fishery)
```

CI: GitHub Actions – Node 20 & 21, parallel jobs, Codecov reporting

---

## 4. Frontend (`apps/web`)

### 4.1 Tech Stack

* React 18 + Vite 5 + TypeScript
* React-Query 5 (TanStack) – cache-first, SWR
* Zustand – global UI state
* React-Hook-Form + Zod
* TailwindCSS 3.4 (design system)
* Storybook 8 (visual regression via Chromatic)

### 4.2 Source Structure

```
src/
├── pages/          # React-router 6.4 routes
├── features/       # hooks + components + api + tests
├── components/     # shared dumb atoms
├── lib/            # axios, ws client, telemetry
└── styles/         # tailwind + animations
```

### 4.3 API Layer

* Type-safe SDK via `orval` from backend OpenAPI
* Retry & refresh-token interceptors
* Optimistic updates via React-Query

### 4.4 Performance

* Bundle-size: ≤180 kB gzip
* Lazy-load routes & heavy libs
* WebSocket data normalized in cache

---

## 5. Mobile (`apps/mobile`)

### 5.1 Stack

* Expo SDK 50, React-Native 0.73 (Fabric opt-in)
* Tamagui for universal UI
* React-Query & Zustand (same as web)

### 5.2 File Map

```
app/
├── (auth)/       # login, register
├── (tabs)/       # home, courses, profile
├── quiz/[id].tsx # quiz screen
└── ai-chat.tsx   # AI chat + voice input
plugins/          # custom dev plugins
eas.json          # build profiles
```

### 5.3 Native Modules

* `expo-camera` – QR attendance
* `expo-secure-store` – token vault
* `expo-notifications` – push notifications
* `react-native-vision-camera` – face recognition

---

## 6. Shared Packages (`packages/*`)

| Package              | Purpose                                   |
| -------------------- | ----------------------------------------- |
| `@unimaster/ui`      | Headless + styled components              |
| `@unimaster/types`   | Types generated from Prisma + manual DTOs |
| `@unimaster/config`  | ESLint, Prettier, tsconfig base           |
| `@unimaster/api-sdk` | Orval-generated API client                |

---

## 7. DevOps & Deployment

### Local Development

```bash
pnpm i          # install dependencies
pnpm dev        # run web + mobile + api
pnpm test:changed # affected tests only
```

### CI (GitHub Actions)

* lint → type-check → test → build → docker-push
* Preview deployments on feature branches
* Staging auto-deploy on `main`

### Production

* Terraform workspace `prod` – VPC, RDS, ECS Fargate, S3, CloudFront
* GitHub OIDC – no long-lived keys
* Blue-green deployment via CodeDeploy
* Observability: Grafana + Loki + Tempo

---

## 8. Extending UniMaster

1. Add entity → update Prisma schema → `pnpm generate`
2. Create service + validator → expose in router
3. Run `orval` → frontend SDK auto-updates
4. Write tests → commit → PR → CI validates

---

## 9. Useful Links

| Link                                                   | Description        |
| ------------------------------------------------------ | ------------------ |
| 📚 [Storybook](https://unimaster-storybook.vercel.app) | Living style-guide |
| 📖 [OpenAPI](https://api.unimaster.edu/docs)           | Swagger UI         |
| 📊 [Grafana](https://grafana.unimaster.edu)            | Live metrics       |
| 🐦 [Twitter](https://twitter.com/unimasteredu)         | Product updates    |

---

Made with ❤️ by students, for students.
License: MIT


```
