# Backstage

![Hero Image](./docs/assets/hero.png)

## Overview

Backstage is a social platform for concert and tour discovery. Artists publish shows as tickets, either single dates or full tours with multiple stops, and fans browse a personalized feed, follow artists, filter by genre, location, or price, and jump straight to ticket purchase links for well-known vendors.

This project is being developed for the Information Systems course at the University of Zaragoza.

## Project Structure

Each folder has its own `README.md` with setup instructions.

- `frontend/`: the web app.
- `backend/`: API and data layer. Its `README.md` includes the API reference.
- `database/`: schemas, tables, row level security policies, roles and seed data.
- `docs/`: images and prototypes of how the application is expected to look.

## Stack

| Layer          | Technology                         | Description                                                                      |
| -------------- | ---------------------------------- | -------------------------------------------------------------------------------- |
| Frontend       | _Next.js_, _React_, _TypeScript_   | App Router. Runs on port `3001` locally.                                         |
| API            | _Node.js_, _Express_, _TypeScript_ | JSON REST API under `backsend/api`, DAO/VO model over `pg`. Runs on port `3000`. |
| Database       | _PostgreSQL_ + _PostGIS_           | Hosted in _Supabase_. One schema per environment: `app`, `dev` and `tests`.      |
| Authentication | _Supabase Auth_                    | Email and password, _Google_ and _Spotify_ (OAuth).                              |
| Hosting        | _Vercel_                           | Frontend and API deployed as separate projects.                                  |
| Tooling        | _pnpm_, _Vitest_                   | Tests run against the `tests` schema.                                            |

---

Hugo García Sánchez \
Marco Benavides Rubia \
Óscar Grimal Torres
