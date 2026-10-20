# Backstage

![Hero Image](./docs/assets/hero.png)

## Overview

Backstage is a social platform for concert and tour discovery. Artists publish shows as tickets, either single dates or full tours with multiple stops, and fans browse a personalized feed, follow artists, filter by genre, location, or price, and jump straight to ticket purchase links for well-known vendors.

This project is being developed for the Information Systems course at the University of Zaragoza.

## Project Structure

- Currently, only the data layer of the application is implemented. You can find relevant information in the `backend/` folder, which contains its own `README.md` file with further details about the backend implementation.

- Database setup and seeding files are located in the `database/` folder, which also includes a `README.md` file with instructions for setting up the database.

- `docs/` contains images and prototypes of how the application is expected to look in the future.

## Stack

| Feature  | Technology   | Description                                                       |
| -------- | ------------ | ----------------------------------------------------------------- |
| Backend  | _Node.js_    | DAO/VO model using _TypeScript_. Tests are written with _Vitest_. |
| Database | _PostgreSQL_ | Relational database stored in _Supabase_.                         |

---

Hugo García Sánchez \
Marco Benavides Rubia \
Óscar Grimal Torres
