# AutoEmail

A full-stack template email sender built as an npm workspaces monorepo. Runs completely on localhost with free tools — no Docker or paid services required.

## Stack

- **Monorepo**: npm workspaces (`packages/shared`, `apps/api`, `apps/web`)
- **Shared (`@autoemail/shared`)**: TypeScript types, Zod validation schemas, Handlebars & email helpers
- **Backend (`@autoemail/api`)**: NestJS, Prisma + SQLite, Handlebars, Nodemailer (Gmail SMTP), `@nestjs/throttler`, Jest
- **Frontend (`@autoemail/web`)**: React, Vite, TypeScript, Tailwind CSS, TanStack Query, React Hook Form + Zod, Sonner toasts

## Prerequisites

- Node.js 20+ (tested with Node 22)
- npm 10+
- A Gmail account with **2-Step Verification** enabled

## Setup

### 1. Create a free Google App Password

1. Go to [myaccount.google.com/security](https://myaccount.google.com/security).
2. Enable **2-Step Verification** (required for App Passwords).
3. Go to [myaccount.google.com/apppasswords](https://myaccount.google.com/apppasswords).
4. Enter a name (e.g., `AutoEmail`) and click **Create**.
5. Copy the 16-character password Google shows you (do **not** use your normal Gmail password).

### 2. Configure environment variables

Copy the example files:

- **Backend**: copy `apps/api/.env.example` to `apps/api/.env`
  ```env
  GMAIL_USER=your-email@gmail.com
  GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
  # Optional display name (defaults to GMAIL_USER)
  # MAIL_FROM="Your Name <your-email@gmail.com>"
  PORT=3000
  DATABASE_URL="file:./dev.db"
  ```
- **Frontend**: copy `apps/web/.env.example` to `apps/web/.env`
  ```env
  VITE_API_URL=http://localhost:3000
  ```

### 3. Install, migrate, seed, and start

```bash
npm install
cd apps/api && npx prisma migrate dev --name init && cd ../..
npm run seed
npm run dev
```

- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:3000

## Available Scripts (from repo root)

| Command | Description |
| --- | --- |
| `npm run dev` | Builds `@autoemail/shared` and starts `api` and `web` together via `concurrently` |
| `npm run build` | Builds `shared`, `api`, and `web` |
| `npm run lint` | Runs strict TypeScript checks across all workspaces |
| `npm test` | Runs backend unit tests (Jest) |
| `npm run seed` | Seeds 4 responsive HTML templates (Welcome, Announcement, Reminder, Invoice) |

## API Endpoints

- `GET /templates` — List all templates
- `GET /templates/:id` — Get a single template
- `POST /templates` — Create a template
- `PUT /templates/:id` — Update a template
- `DELETE /templates/:id` — Delete a template
- `POST /emails/send` — Send emails individually per recipient with optional attachments (`{ templateId, recipients, variables, attachments? }`, max 50 recipients, max 5 files / 10 MB each / 25 MB total)
- `GET /emails/logs?page=1&limit=20` — Paginated email history, newest first

## Troubleshooting

- **Gmail authentication failed / `EAUTH` / `535`**: Make sure 2-Step Verification is enabled and `GMAIL_APP_PASSWORD` is a 16-character App Password (not your regular Gmail password). Restart `npm run dev` after editing `apps/api/.env`.
- **`Environment variable not found: DATABASE_URL`**: Ensure `.env` is placed at `apps/api/.env` (not inside `apps/api/src/`).
- **SQLite / Prisma errors**: Run `cd apps/api && npx prisma generate && npx prisma migrate dev --name init` from the repo root, then `npm run seed`.
- **Port already in use (`3000` or `5173`)**: Stop any existing dev server using that port, or change `PORT` in `apps/api/.env` (and match `VITE_API_URL` in `apps/web/.env`).
- **CORS error in browser**: The API allows `http://localhost:5173` by default. Open the frontend at `http://localhost:5173`.
