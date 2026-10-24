# Frontend

_Backstage_'s frontend is written in _TypeScript_ with _React_ on _Next.js_, using the App Router. For now it only contains the initial setup, with a placeholder home page.

## Structure

- `app/layout.tsx` is the root layout shared by every page, and `app/layout.css` holds its global styles.
- `app/page.tsx` is the home page (`/`).
- `app/assets/` contains the static images, such as the logo.

## Setup

1. Install the dependencies: `pnpm install`.
2. Start the app: `pnpm dev`. It listens on `http://localhost:3001`, so it can run alongside the [backend](../backend/README.md) on port `3000`.

To build it for production, run `pnpm build`.
