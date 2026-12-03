# Frontend

_Backstage_'s frontend is written in _TypeScript_ with _React_ on _Next.js_, using the App Router. Pages are rendered in the browser: they call the [backend](../backend/README.md) directly, _Supabase_ only for authentication and picture uploads, and _Photon_ (OpenStreetMap) to search places.

## Pages

| Path                    | Page                                                               |
| ----------------------- | ------------------------------------------------------------------ |
| `/`                     | Feed, with search and filters.                                     |
| `/login`                | Log in and sign up.                                                |
| `/concert/:id`          | A concert: details, map, tickets and rating.                       |
| `/u/:username`          | Profile of an artist or user, or your own.                         |
| `/u/:username/new`      | New post, only for artists.                                        |
| `/u/:username/settings` | Your settings, including the artist and admin tools.               |

## Structure

| Path                    | Contents                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------- |
| `src/app/`              | Pages, structured the same way as their paths. `layout.tsx` and `layout.css` wrap all of them.  |
| `src/components/`       | Components shared between pages, each with its CSS. Imported through their folder's `index.ts`. |
| `src/contexts/`         | Data loaded once for every page: the logged in user's account, profiles and posts.              |
| `src/hooks/`            | Hooks shared between pages.                                                                     |
| `src/lib/api/`          | Backend client: one method per endpoint of the [API Reference](../backend/API_REFERENCE.md).    |
| `src/lib/supabase/`     | _Supabase_ client: authentication and picture uploads.                                          |
| `src/lib/`              | Other code without UI: geocoding, sharing, formatting...                                        |
| `src/assets/`           | Static images, such as the logo.                                                                |

Each route has a `page.tsx` and a `page.css`. Code only that route uses stays next to them, in `_components/`, `_hooks/`, `_utils/` or `_pages/` (the screens of a flow). `@/` is an alias of `src/`.

## Setup

In the frontend folder:

1. Install the dependencies: `pnpm install`.
2. Copy `.env.example` to `.env` (never commit it) and fill in:
    - `NEXT_PUBLIC_SUPABASE_URL`: Supabase → Connect.
    - `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: Supabase → Project Settings → API keys.
    - `NEXT_PUBLIC_API_DOMAIN`: where the API is, without `/api`. For a local backend, `http://localhost:3000`.
3. Start the app with `pnpm dev`. It listens on `http://localhost:3001`.

The origin you open the app from must be in the backend's `CORS_ORIGINS`.

To build it for production, run `pnpm build`. The variables are baked into the bundle, so changing one requires building again.
