# Backstage

![Hero Image](./docs/assets/hero.png)

## Overview

Backstage is a social platform for concert and tour discovery. Artists publish shows as tickets, either single dates or full tours with multiple stops, and fans browse a personalized feed, follow artists, filter by genre, location, or price, and jump straight to ticket purchase links for well-known vendors.

This project is being developed for the Information Systems course at the University of Zaragoza.

## Project Structure

Each folder has its own `README.md` with setup instructions.

- `frontend/`: the web app.
- `backend/`: API and data layer.
- `database/`: schemas, tables, roles and seed data.
- `docs/`: images and prototypes of how the application is expected to look.

## Run with Docker

Runs the whole application locally. Authentication and pictures stay in _Supabase_, but the database runs in Docker so it can be inspected.

1. Put the given `.env` files in `backend/.env` and `frontend/.env`.
2. Run `docker compose up --build` and open http://localhost:3001.

The first start builds the database with `database/docker-setup.sh`: the `sisinf_dev` schema, filled with the CSV files of `database/data` (`database/src/data.sql`). To inspect it:

```sh
docker compose exec db psql -U postgres -d backstage
```

Or with any client on `localhost:5433` (user `postgres`, password `postgres`, database `backstage`). `docker compose down -v` deletes it, so the next start builds it again.

## Stack

| Layer          | Technology                         | Description                                                                 |
| -------------- | ---------------------------------- | --------------------------------------------------------------------------- |
| Frontend       | _Next.js_, _React_, _TypeScript_   | App Router. Runs on port `3001` locally.                                    |
| API            | _Node.js_, _Express_, _TypeScript_ | JSON REST API, DAO/VO model over `pg`. Runs on port `3000`.                 |
| Database       | _PostgreSQL_ + _PostGIS_           | Hosted in _Supabase_. One schema per environment: `app` and `dev`.          |
| Authentication | _Supabase Auth_                    | Email and password, _Google_ and _Spotify_ (OAuth).                         |
| Hosting        | _Vercel_                           | Frontend and API deployed as separate projects.                             |
| Tooling        | _pnpm_, _Vitest_                   | Tests build a throwaway local database per test file.                       |

---

Hugo García Sánchez \
Marco Benavides Rubia \
Óscar Grimal Torres
