# ZR-Bus - CLAUDE.md

## Project Overview

Public transit app for Zrenjanin, Serbia. Shows bus routes on an interactive map, nearby departures with walk-aware countdowns, a door-to-door trip planner, a live walk-to-stop mode (Kreni), saved places, a newcomer guide and timetables. Three UI languages: Latinica, Ćirilica, English.

## Architecture

Monorepo with two packages:

| Layer | Tech | Port |
|---|---|---|
| Backend | NestJS 10 + TypeORM + MariaDB | 3000 |
| Frontend | React 19 + Vite + Zustand + MapLibre GL (react-map-gl) | 5173 |

```
zr-bus/
├── backend/        NestJS REST API (global prefix /api)
│   └── src/
│       ├── database/           TypeORM data source + custom DB module
│       ├── lines/              Bus lines (number, color, direction)
│       ├── lines-locations/    Junction: which stops belong to which line
│       ├── lines-locations-departures/  Departure rows
│       ├── lines-routes/       GIS polyline routes (ST_AsGeoJSON)
│       ├── locations/          Bus stops (lat/lng, names)
│       ├── push/               Reminders sent as Web Push
│       ├── auth/               Admin sign-in, two-factor codes, password change
│       ├── app-logs/           Debug log for the admin (not `logs/`: .gitignore skips that name)
│       ├── visits/             Anonymous visitors per day
│       ├── timetable/          Compact timetable endpoint for the planner and boards
│       └── sitemap/            Dynamic /sitemap.xml
└── frontend/       React SPA, prerendered by ssg.mjs
    └── src/
        ├── components/
        │   ├── Elements/       Shell/ (AppShell, mobile + desktop chrome), Map/, Blizu/ (mobile home), Explore/ (desktop home), Planner/, Kreni/, Lines/, Saved/, Guide/, Page/ (PageFrame for secondary pages)
        │   ├── Pages/          Route components (Home, Planner, Lines, Saved, Guide, Kreni, About, Timetable, InterCityRoute, admin pages)
        │   └── UI/             Primitives: LineBadge, Icon, IconButton, Chip, TimeChip, SegmentedControl, Card, Eyebrow, Countdown, StatusPill, BottomSheet, Toast (barrel: index.js)
        ├── config/             keyPlaces.js, lineDirections.js (manual overrides)
        ├── context/            ThemeContext (light/dark), LanguageContext, SSGDataContext
        ├── hooks/              useLanguage, useTransit, useTimetable, useNow, useMapNetwork, useTripPlan, ...
        ├── i18n/               messages.js (lat/cyr/en), transliterate.js, format.js
        ├── store/client/       Zustand store (createLineSlice, createPlacesSlice, createAuthSlice)
        └── utils/              api.js, helpers.js, mapView.js (overlay API), planner/ (trip engine), simulation/ (3D buses by timetable), walking.js, departures.js, plannerUrl.js
```

## Dev Commands

```bash
npm run dev          # backend + frontend concurrently
npm run backend      # NestJS only (watch mode)
npm run frontend     # Vite only
```

## Database

MariaDB, credentials in `backend/.env`:
- `DB_HOST=127.0.0.1`, `DB_PORT=3306`, `DB_DATABASE=zr_bus`

Tables: `lines`, `locations`, `lines_locations`, `lines_locations_departures`, `lines_routes`, `push_reminders`, `app_logs`, `visit_days`, `user_security`, `user_recovery_codes`

Routes are stored as MySQL geometry `LineString` (SRID 4326); queries use `ST_AsGeoJSON` to return GeoJSON.

`lines.category` is `city | intercity | suburban | train`; the city map, planner and timetable use `city` only. Suburban lines (one per village, A = Zrenjanin → village, B = back) start at the bus station stop; `locations.city` holds the village of every stop outside Zrenjanin. Departures carry `period` (all_year / school_year / school_holidays), `note` and `operator`.

## API Endpoints

| Method | Path | Description |
|---|---|---|
| GET | /lines | All bus lines |
| GET | /locations | All stops |
| GET | /lines-locations | All line–stop mappings |
| GET | /lines-locations/:lineId | Stops for a specific line |
| GET | /lines-routes | All route geometries |
| GET | /lines-routes/:lineId | Route geometry for a specific line |
| GET | /lines-locations-departures | All departures (relations incomplete) |
| GET | /suburban | Villages (prigradska mesta) with the lines serving them |
| GET | /suburban/:slug | One village: lines, stops, routes, departures |
| GET | /push/key | VAPID public key (503 when push is off) |
| POST, DELETE | /push/reminders | Schedule or cancel one device's alert |
| POST | /auth/login | Token, or `two_factor_required` when a `code` is needed too |
| POST | /auth/password | Change your own password |
| GET | /auth/2fa | Whether two-factor is on; POST `/setup`, `/enable`, `/disable` change it |
| GET | /logs?level=error\|warn\|log | Last 200 log rows (admin) |
| POST | /logs/reminder-failed | A device reports why push did not work; 30 per minute for all devices together |
| GET | /visits?days=7\|30\|90 | Visitors per day and the total of devices (admin) |
| POST | /visits | Counts one visitor for today |
| POST | /visits/time | Adds a visit's time on screen to today's totals |
| GET | /timetable?day=workday\|saturday\|sunday | Compact city-line timetable: per line variant, ordered `[location_id, [minutes]]`; cached 10 min |

## Frontend State (Zustand)

One store (`store/client/useStore.js`) built from slices; always select with individual selectors.

- `createLineSlice` - `data` (route geometry per line), `allLinesLocations` (stops per line), `timetables` / `timetableStatus` / `fetchTimetable(day)`, `getPlanner(day)`, `selectedStopId`, `stopPopup`, `favourites`, `kreni`, `sheetSnap`, `mapInsets`, `mapCenter` / `mapZoom` / `mapIs3d` (camera tilt only) / `busesShown` (simulated buses on the map, on by default, localStorage `zrbus_buses_shown`) / `city3d` (3D grad: tilt plus the time and speed bar)
- `createLocationSlice` - `currentLocation` (null unless inside `CITY_BOUNDS` from `utils/cityArea.js`; a position elsewhere only sets `locationOutside`), `geoError` (translation key), `demoLocation` (a mock position for visitors outside the city, kept in sessionStorage; it replaces GPS until removed, and Kreni walks from it), `demoPicking`, `locationPrompt`. Never read `navigator.geolocation` without checking `isInCityArea`.
- The app's time is `utils/appClock.js`, not the store: `appNow()` is the real time or the one the visitor chose in the header clock (`Shell/TimeSwitch.jsx`, sessionStorage `zrbus_demo_time`, always on a weekday, keeps running). Boards, planner, Kreni and `simClock` all follow it. Read it with `useNow()` or `useAppClock()`, never `new Date()`; use `realNow` only for things tied to the device. Reminders set while a chosen time is on follow that time, say "Proba" and are dropped when it changes. Minutes and day types are always in Belgrade time.
- `mapView` (in `createLineSlice`) - `mode` (network|nearby|line|journey), `highlightLine`, `selectedLine`, `selectedDirection`, `selectedStop`, `hoverStop`, `journey`, `walkTo`; plus `mapFit` / `requestMapFit`
- `createPlacesSlice` - saved places (`places`, `setPlace`, `removePlace`, `reorderPlaces`), persisted in localStorage `zrbus_places`
- Planner state lives in the URL (`/planer?from=…&to=…&at=…&mode=arr`, see `utils/plannerUrl.js`); the engine is `utils/planner/` (`createPlanner(...).plan(from, to, {at, mode})`)
- Links that set one end of a trip from a stop or search use `hooks/usePlanLink.js`: it keeps the other end (from the URL, or `lastPlan` for 30 min off the planner) and makes the chosen field flash

## Reminders (Web Push)

`hooks/useReminders.js` (keys, app time) sits on `utils/reminders.js` (permission, push subscription, localStorage `zrbus_reminders`). The planner alerts 10 min before leaving, stop boards and the home card 5 min before. The backend `push/` module keeps pending alerts in `push_reminders`, polls every 5 s and deletes a row before sending it, so nothing is sent twice. It only posts to known push services (`push.logic.ts`), because the endpoint comes from the visitor. Alerts for the installed app are `highAlert`: they stay on screen and vibrate longer (`src/sw.js`). iPhone allows notifications only in the installed app. When push fails, other devices fall back to a service worker timer, but on iPhone and iPad the reminder is refused (`unavailable`), because iOS stops that timer.

Reminders and the header clock: `fireAt` is always a real instant (`Date.now()` plus the minutes left until the alert), and the server only knows real time. With no chosen time, the minutes left come from the real clock. With a chosen time they are counted from that time, so at a chosen 12:55 a 13:05 alert arrives 10 real minutes later. Such an entry has `demo: true`, a `_demo` tag and a title starting with "Proba:", so it never mixes with a real reminder. Changing or resetting the clock cancels it; closing the tab does not, so it still arrives.

## Admin sign-in

Two-factor works with Google Authenticator (`auth/totp.ts`, SHA-1, 6 digits, 30 s; the app ignores any other setting) and is managed in the admin tab "Nalog". The secret is stored encrypted with `TWO_FACTOR_KEY` (`secret-box.ts`); losing or changing that key makes app codes unusable, but recovery codes still work. Each app code and recovery code is accepted once. Wrong passwords (20) and codes (10) are limited per account for 15 minutes, in memory, not per IP, because nginx does not pass the address on. Changing the password or turning two-factor on sets `tokens_valid_from`, which signs out every other session. Wrong passwords or codes inside the admin answer 403, because 401 means the session has ended.

## Admin log and visits

`AppLogger` (`app-logs/`) replaces Nest's logger: everything still goes to the console, and warnings, errors and the app's own `Logger.log` messages are also kept in `app_logs` for 14 days (tab "Dnevnik"). Use `new Logger(Name.name)` and never log push endpoints or other visitor data. `utils/visits.js` counts each device once per Belgrade day; the device remembers the day itself (localStorage `zrbus_last_visit`), so the server stores only daily totals in `visit_days` (tab "Posete"). It also adds up the time on screen: when the app is hidden it posts `{ seconds, counted }` for the visit so far, so a visit that goes on after a break under 30 min moves to its new length group instead of counting twice. A visit lives only in memory, counts at most 30 min and never crosses midnight. `src/sw.js` routes POSTs past the worker (`addRoutes`), because a closing page's last report is otherwise often lost; Safari and Firefox may not support that. The privacy note on `/o-nama` describes exactly this; update it when what is stored changes. Signed-in admins and known bots are not counted. The service worker must not cache `/auth`, `/logs` or `/visits` (`UNCACHED` in `src/sw.js`).

## i18n

`const { t, name, local, lang, fmtNumber } = useLanguage()`. Add keys to `i18n/messages.js` (`lat`, `en`; `cyr` is transliterated when omitted). `name(entity)` for stops/destinations (`lat_name`/`cyr_name`). No hard-coded user-facing strings in components.

## Map

MapLibre GL via react-map-gl 8 with a self-hosted PMTiles basemap (Protomaps style, `Map/mapStyles.js`), light and dark. Default center: `45.38°N, 20.39°E`. The camera is limited to `TILES_BOUNDS` (`Map/mapStyles.js`, must match the PMTiles bbox), which is wider than `CITY_BOUNDS` (who counts as being in the city). Label fonts and sprites are self-hosted in `public/map-assets/`. Failed data, tiles, the map chunk or a lost WebGL context are retried (`hooks/useRetry.js`, `Map/loadMap.js`, `Map/MapContextGuard.jsx`); never replace the map with an error screen while a retry can still fix it. The retry notice can be closed and hides itself once the tiles on screen are loaded (`isBasemapVisible`); failed tiles must be reloaded with `map.refreshTiles`, because `setUrl` leaves them waiting forever. Screens never touch map layers directly: they use the overlay API in `utils/mapView.js` (`mapView.set(patch)`, `.get()`, `.reset()`, `.fit('core'|'all'|'journey'|bbox)`), which writes the store `mapView` that `Map/` layers render. Camera padding comes from `mapInsets` (sheet or panel size). Camera animation is skipped under `prefers-reduced-motion` (do not pass `essential: true`). While `busesShown` is on (desktop and mobile, not in Kreni), `Map/MapBusLayer.jsx` draws buses driven by `utils/simulation/` (always the weekday timetable, not live data; `Shell/SimulationNotice.jsx` says so, and offers the busiest time, `simulation.busiest`, when few buses run) in real time. "3D grad" (`city3d`, desktop) tilts the map and adds the bar that changes time and speed; leaving it returns to the app's time. That bar moves only the buses on the map; the header clock moves the whole app. The layer writes positions straight to the map source each frame, never to React or Zustand. The simulated time lives in `simClock` (`utils/simulation/clock.js`), which knows nothing about buses. Leaflet remains only in the admin pages (Admin, SurveyCapture, SurveyReview).

## Accessibility and SEO

- Focus ring via `--focus` token on every `:focus-visible`; Escape closes popovers, the time panel and full-height sheets; the bottom sheet is a non-modal `role="dialog"` with arrow-key snapping.
- `LineBadge` has an accessible name ("Linija 10A"); `aria-live` only on the hero countdown and in Kreni.
- Text colours meet WCAG AA in both themes; `LineBadge` picks the text colour with the higher contrast (luminance threshold 0.2).
- Every public route is prerendered by `ssg.mjs` (also writes `dist/sitemap.xml`); each page sets its own `PageHead` (title, description, canonical). `/sacuvano` is noindex; `/kreni` is noindex and not prerendered.
- The web server must try `$uri/index.html` before falling back to `/index.html`, or every address returns the home page's HTML. `main.jsx` hydrates only when `data-hydrate-path` matches the address and there is no query string; pages built with loader data (timetables, villages, corridors) are rendered from scratch, because the browser does not get that data. Anything read from the device at first render must match the prerendered HTML: use `useHydrated`, or `hydrationState` in `useStore.js`.
- `Blizu/InstallCard.jsx` offers the PWA on the mobile home: a button after `beforeinstallprompt` (whose default banner `usePwaInstall.js` blocks), the Share steps on iPhone. Closing it is remembered in localStorage `zrbus_install_dismissed`.

## Known Incomplete Areas

- Weekend timetables: the DB only has weekday data, so Saturday and Sunday plans and boards are empty.
- Guide fares section is a placeholder.
- Without VAPID keys or migration 010, reminders fall back to a service worker timer that only works while the app is open; on iPhone and iPad they cannot be set at all.
- Without migration 011 the admin tabs "Posete" and "Dnevnik" show an error and nothing is counted or logged. Without migration 013 "Posete" shows an error and no time is stored, but visitors are still counted.
- Without migration 012 nobody can sign in to the admin, so run it before deploying.
- The planner covers today only, so a reminder cannot be set for tomorrow.

## Deployment - Required Environment Variables

Before building or deploying, copy each package's `.env.example` to `.env` and fill in real values. **Never commit `.env` files.**

**`backend/.env`** - `DB_HOST`, `DB_PORT`, `DB_USERNAME`, `DB_PASSWORD`, `DB_DATABASE`, `NODE_ENV=production`, `ALLOWED_ORIGIN` (frontend origin, e.g. `https://zrbus.nikolacucukovic.com`), `PORT` (optional, defaults to 3000), `ORS_API_KEY` (OpenRouteService key for the admin route generator - `POST /lines-routes/generate`), `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (push alerts; keys from `npx web-push generate-vapid-keys`, subject is the site's `https:` URL or a `mailto:`; changing the keys drops every pending alert), `TWO_FACTOR_KEY` (at least 32 characters, from `openssl rand -hex 32`; needed to turn on two-factor sign-in, do not change it afterwards).

**`frontend/.env`** - `VITE_API_URL` (backend origin including the `/api` prefix, e.g. `https://zrbus.nikolacucukovic.com/api`). Set at Vite build time; drives the API base URL, the PWA service-worker cache pattern and the SSG data fetches. `VITE_SITE_URL` sets canonical and sitemap URLs.

## Coding Conventions

- Backend: TypeScript, NestJS decorators, repository pattern
- Frontend: JavaScript JSX (not TypeScript), functional components, Zustand for all shared state
- Styling: Tailwind CSS 4 with the token-based light/dark design system (`index.css` tokens, `components/UI` primitives); blue accent, line colours are the loudest element; no glassmorphism and no retro theme (the Windows look exists only in `admin.css`)
- No comments unless the WHY is non-obvious
