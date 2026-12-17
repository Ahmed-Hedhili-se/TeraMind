<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo-light.svg" alt="TeraMind" width="380">
  </picture>
</p>

<p align="center">
  <strong>Rent data-center GPUs by the hour, and let an AI advisor pick the right one for your model.</strong>
</p>

<p align="center">
  <img alt="Angular 22" src="https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white">
  <img alt="TypeScript strict" src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white">
  <img alt="Tailwind CSS 4" src="https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white">
  <img alt="Three.js" src="https://img.shields.io/badge/Three.js-3D-000000?logo=threedotjs&logoColor=white">
  <img alt="Express 5" src="https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white">
  <img alt="Prisma 6" src="https://img.shields.io/badge/Prisma-6-2D3748?logo=prisma&logoColor=white">
  <img alt="PostgreSQL 17" src="https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white">
  <img alt="Redis" src="https://img.shields.io/badge/Redis-rate_limit-DC382D?logo=redis&logoColor=white">
  <img alt="185 tests passing" src="https://img.shields.io/badge/tests-185_passing-2EA44F?logo=vitest&logoColor=white">
</p>

<p align="center">
  <img src="docs/assets/screenshots/home.jpg" alt="TeraMind home page with the 3D planet" width="900">
</p>

Corporate website of **TeraMind**, a fictional company that rents GPUs for AI workloads.
An AI advisor reads the GitHub repository of a model and recommends the best GPU configuration for it.

SUP'COM web project — team of 2: **Adem YOUSSFI** (frontend) and **Ahmed HEDHILI** (backend).

The website runs on a real backend (Node.js + Express) and a real PostgreSQL database, both on your computer.
Signing in only works when Docker is running and the backend server is started
(see [Getting started](#getting-started-full-stack)).

## Demo accounts

Created by `npx prisma db seed` (the database is pre-filled with realistic fictional data: 7 GPUs added by the admins,
30 customers, about 150 rentals over the last 6 months and 12 contact messages).

| Role | Email | Password |
|---|---|---|
| Admin | `adem.youssfi@teramind.local` | `ADMIN_PASSWORD` in `backend/.env` |
| Admin | `ahmed.hedhili@teramind.local` | `ADMIN2_PASSWORD` in `backend/.env` |
| Customer | `sarah.martin@example.com` (and 29 others, `firstname.lastname@example.com`) | `DEMO_USER_PASSWORD` in `backend/.env` (default `DemoUser2026!`) |
| Blocked customer | `leo.schneider@example.com`, `ryan.patel@example.com` | same |

Admin passwords are only stored in `backend/.env`, which is never committed.

## Screenshots

| GPU catalog | Admin dashboard |
|---|---|
| <img src="docs/assets/screenshots/catalog.jpg" alt="GPU catalog with filters"> | <img src="docs/assets/screenshots/admin.jpg" alt="Admin dashboard with the seeded data"> |

## Demo video

[docs/demo/TeraMind_Demo.webm](docs/demo/TeraMind_Demo.webm) (2 min 38 s, no voice): the real website on the left and, on the right, the live API calls and the PostgreSQL / Redis rows they create (catalog, sign-up, rental, AI advisor, admin, account blocking, login rate limit).

## Framework choice

**Frontend: Angular** (version 22, standalone components, strict TypeScript).

- It is the framework required by the course.
- Routing, forms, HTTP and tests are included: there are no extra libraries to choose and assemble.
- The structure is clear for beginners: one page = one component, with a `.ts` file (logic) and a `.html` file (view).
- **Guards** protect the user area (signed in) and the admin area (ADMIN role); **interceptors** add the JWT
  to every request and handle errors in one place.
- State is managed with Angular **signals** and a few services. No state library was needed.

| Part | Technologies |
|---|---|
| Frontend (`frontend/`) | Angular, Angular Router, HttpClient, Reactive Forms, Tailwind CSS 4, Three.js, Lenis, marked, Vitest |
| Backend (`backend/`) | Node.js, Express, TypeScript, Prisma, Zod, bcrypt, JWT, Vitest |
| Database | PostgreSQL |
| Cache | Redis (login rate limiting only) |
| Infrastructure | Docker Compose (PostgreSQL + Redis) |

Tailwind CSS holds the colors, font sizes and radii of the design charter as theme tokens
(`docs/DESIGN.md` → `frontend/src/styles.css`), so every page stays consistent.
The reasons behind each technology are detailed in [docs/objectif2/justification.md](docs/objectif2/justification.md) (in French).

## Features

All pages are responsive (phone, tablet, desktop).

### Public pages

| Page | Route | What it does |
|---|---|---|
| Home | `/` | Hero around the 3D planet, key figures, featured GPUs, how it works |
| About | `/about` | Mission, key figures, values, timeline, team |
| GPU catalog | `/gpus` | Search, filters (manufacturer, minimum VRAM, maximum price, availability on a period), sorting |
| GPU details | `/gpus/:id` | Specifications, price per hour, free units, "Rent this GPU" |
| GPU recommendation | `/recommend` | **AI advisor** (signed-in users): a conversation that starts from a GitHub repository link or a free description, and answers with up to three GPU configurations. **Quick form** as a fallback: model type, size, training or inference, budget per hour |
| Contact | `/contact` | Validated form; the message arrives in the admin inbox |
| Sign in / Create account | `/login`, `/register` | Validation, password strength meter, blocked-account message |
| Legal notice / Privacy policy | `/legal`, `/privacy` | Publisher, terms of service, credits; personal data collected, why, how long, and the user's rights. Linked from the footer, the sign-up form, the contact form and the AI advisor |

### User area (signed in)

| Page | Route | What it does |
|---|---|---|
| New rental | `/account/rentals/new` | Choose a GPU, a quantity, a start date and a duration; the estimated total and the units free on that period update as you type |
| My rentals | `/account/rentals` | Rentals by status (upcoming, active, completed, cancelled), cancel an upcoming rental |
| Profile | `/account/profile` | Edit name and email, change password |

### Admin area (ADMIN role)

| Page | Route | What it does |
|---|---|---|
| Dashboard | `/admin` | Revenue, rentals and users figures, monthly chart (also as a table), occupancy, top GPUs |
| GPUs | `/admin/gpus` | Add, edit, deactivate and reactivate GPUs, CSV export |
| Users | `/admin/users` | Search and filters, give or remove the admin role, block and unblock |
| Rentals | `/admin/rentals` | All rentals with filters, 14-day planning per GPU, cancel a rental, CSV export |
| Messages | `/admin/messages` | Contact inbox: read and unread, reply by email, delete |

### Across the site

- **Authentication**: JWT kept in the browser, routes protected by guards, automatic sign-out when the session expires.
- **Forms**: Reactive Forms with validation messages under each field and server errors mapped to fields.
- **Feedback**: loading skeletons, success and error alerts, confirmation dialogs before destructive actions.
- **Accessibility**: semantic HTML, keyboard focus, ARIA labels, contrast checked in the design charter,
  `prefers-reduced-motion` respected.
- **Tests**: 80 frontend unit tests (Vitest) on services, pages and the simulated API, and 105 backend tests
  (Vitest + Supertest on the real database: auth, catalog, rentals, admin, simulator, repository analysis, advisor routes).
- **Code quality**: ESLint (Angular, TypeScript and accessibility rules) and Prettier run on the whole frontend with no remaining issue;
  the source code is commented in French.
- **Lighthouse** (production build, desktop): Accessibility 100, Best Practices 100 and SEO 100 on Home, GPU catalog,
  Recommendation, About and Contact; Performance 96–98 on these pages, 86–95 on Home (the 3D scene starts there).
  On a simulated mid-range phone, Performance is about 60–66 because of the 3D scene; the other three categories stay at 100.

### AI GPU advisor

The recommendation page is a conversation with an AI agent (`docs/API.md`, section 10):

<p align="center">
  <img src="docs/assets/screenshots/advisor.jpg" alt="AI advisor analyzing the artidoro/qlora repository" width="760">
</p>

- The user pastes the link of a public GitHub repository, describes the workload in plain text, or both.
- The agent reads the repository (model size, precision, LoRA / QLoRA, FlashAttention...) and shows what it understood,
  with the file that proves each fact. If something essential is missing, such as the dataset size, it asks.
- It simulates every configuration of the catalog (1, 2, 4 or 8 GPUs of each model) and answers with up to three
  configurations (best choice, cheapest, fastest), each with a time and cost estimate, warnings and a **Rent this** button.
- The answer arrives as a live stream: the steps of the agent, then the cards, then the text.
- Conversations are saved: the history lets the user reopen or delete them. There is a daily message limit.
- Prices, stock and estimates always come from the backend, never from the language model.

**AI models.** The advisor was first built for **GPT-4.1** (through the GitHub Models API), then moved to **Google Gemini**,
with which it has been tested and works: it reads a real repository and answers in about 20 seconds.
**No key? It still works:** without an API key, the advisor switches to the demo mode by itself, so anyone can try it right
after cloning the project.

With the simulated API (`useMockApi: true`), the advisor's answers are **simulated in the browser**: keywords are recognised
and the estimates use the same formulas as the backend simulator, but no language model is called and no repository
is really read. The real agent runs in the backend.

## Simulated API and real backend

`docs/API.md` is the contract between the two halves of the project.

- The frontend calls the API exactly as described in the contract, and the backend implements every route of it.
- `useMockApi` in `frontend/src/environments/environment.ts` is `false`: every call goes to the real backend on
  `http://localhost:3000/api`. If the backend is stopped, the site shows "Unable to reach the server".
- Setting it to `true` brings back the simulated API (an Angular interceptor in `frontend/src/app/core/mocks/` that
  answers with demo data stored in the browser). It is only kept for the frontend unit tests and offline demos.
- The AI advisor works right after cloning, with no key. It has two modes, chosen automatically (`LLM_PROVIDER="auto"` in `backend/.env`):
  - **Real AI model** when `LLM_API_KEY` is filled. Google Gemini by default; a free key can be created on
    [Google AI Studio](https://aistudio.google.com/apikey). Each person uses their own key, which is never committed.
  - **Demo mode** when no key is set: no AI model, simple rules call the same real tools (GitHub repository reading,
    simulator, database). Its answers say "Demo mode". `LLM_PROVIDER="demo"` forces this mode.

## Motion & 3D

The frontend has a fixed animated background shared by every page (see [docs/DESIGN-MOTION.md](docs/DESIGN-MOTION.md)):

- **3D planet** (Three.js): day/night side, city lights, oceans, clouds, atmosphere halo, stars and pulsing
  data-center markers. Big on Home, where it moves with the scroll; small in the bottom-right corner on other pages.
- **Neural network** (2D canvas): nodes linked to each other and to the cursor. It flows around the planet,
  plugs into the data centers and sends small "data packets" to them.
- **Aurora accent color**: shifts from blue to violet to cyan with the scroll and from page to page
  (CSS variables `--aurora` and `--aurora-text`).
- **Smooth scrolling** (Lenis), glass cards over the scene, word-by-word text reveals, animated figures.

The two canvases are kept in sync by `frontend/src/app/core/services/scene-sync.ts`.

Performance and accessibility:

- Three.js and Lenis are **lazy-loaded** after the first paint (not in the initial bundle). Every page is
  lazy-loaded too.
- **Adaptive quality**: the scene measures its frame rate and automatically drops the bloom effect, then the
  render resolution and the card blur, on slower computers. Phones and tablets get a lighter scene from the start.
- **Reduced motion** (`prefers-reduced-motion`): a single still frame, no smooth scrolling, no moving text.
- **No WebGL**: the planet is hidden and the neural network alone remains.
- Earth textures are stored locally in `frontend/public/textures/earth/` (credits in `CREDITS.md`).

## Project structure

```
.
├── backend/              Express + Prisma API (port 3000)
├── frontend/             Angular application (port 4200)
│   └── src/app/
│       ├── core/         models, services, guards, interceptors, simulated API (mocks)
│       ├── layout/       navbar, footer, animated background (planet + neural network)
│       ├── pages/        public/, account/, admin/ — one folder per page
│       └── shared/       reusable components, directives and utilities
├── docs/
│   ├── PLAN.md           Project plan: pages, components, database schema, steps
│   ├── API.md            API contract (routes, bodies, JSON responses, roles)
│   ├── DESIGN.md         Visual design reference (colors, fonts, components)
│   ├── DESIGN-MOTION.md  Motion, 3D scene and accent colors (extends DESIGN.md)
│   ├── objectif2/        Sitemap, wireframes, design charter, technology choices
│   └── assets/           Logo and screenshots of this README
└── docker-compose.yml    PostgreSQL + Redis
```

## Project status

| Part | Done | Next |
|---|---|---|
| Backend | B1 setup (Docker, Prisma, seed, health) · B2 authentication (JWT, roles, Redis login rate limit) · security hardening · B3 GPU catalog (`GET /gpus`, `GET /gpus/:id`, availability) · B4 recommendation form · B5 contact · B6 profile and rentals · B7 admin (stats, GPUs, users, rentals, messages) and realistic seed data · B8 AI advisor tools (workload simulator, GitHub repo analysis, configuration ranking) · B9 AI advisor (conversations, live stream, daily quota) | Final review before the presentation |
| Frontend | F1–F10: layout, every public page, user area, admin area, motion & 3D, AI advisor · F12 legal notice and privacy policy pages · F13 code quality and optimization (ESLint, Prettier, Lighthouse, commented code) · F11 connected to the real backend | Final review before the presentation |

## Getting started (full stack)

Prerequisites: Node.js 22 LTS, npm, Docker Desktop, Git.

```bash
# 1. Start PostgreSQL and Redis
docker compose up -d

# 2. Backend (http://localhost:3000)
cd backend
cp .env.example .env        # then set JWT_SECRET and the admin passwords
npm install
npx prisma migrate dev
npx prisma db seed          # GPUs, 2 admins, 30 customers, rentals, messages
npm test                    # backend tests (Docker must be running)
npm run dev

# 3. Frontend (http://localhost:4200), in a second terminal
cd frontend
npm install
npm start
```

Other frontend commands, from `frontend/`:

```bash
npm test           # unit tests
npm run lint       # ESLint (Angular, TypeScript and template accessibility rules)
npm run format     # Prettier: formats every .ts, .html and .css file
npm run build      # production build in frontend/dist/
```

## Team workflow

- **Ahmed HEDHILI** (person A) owns `backend/` and `docker-compose.yml`.
- **Adem YOUSSFI** (person B) owns `frontend/`.
- Everyone commits and pushes directly to `main`; run `git pull --rebase origin main` before pushing.
- Commit messages follow one format: `type(scope): summary`, for example `feat(frontend): …`, `docs: …`, `chore(backend): …`.
- Before pushing frontend changes: `npm run lint`, `npm test` and `npm run format` (from `frontend/`) must pass.
- Tasks are tracked on a GitHub Projects board: [TeraMind – Projet Web](https://github.com/users/ademyoussfi52-lang/projects/1)
  (steps B1–B9 for the backend, F1–F13 for the frontend, with their status and owner).
- `docs/API.md` is the contract between frontend and backend: any change is discussed first.
- Secrets live in `backend/.env`, which is never committed.

## Documentation

- [Project plan](docs/PLAN.md)
- [API contract](docs/API.md)
- [Design reference](docs/DESIGN.md)
- [Motion & 3D](docs/DESIGN-MOTION.md)
- [Objectif 2: sitemap, wireframes, charter, technology choices](docs/objectif2/)
