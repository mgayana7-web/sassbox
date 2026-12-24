# SassBox deployment

## Local development

Start Docker Desktop and run `npm ci` once. Run `npm run dev` at the repository root to
start MongoDB, the API and Vite in Docker. This leaves Windows dependencies unlocked.
If Vite is already running, use `npm run backend` instead. Verify that
http://localhost:4000/health returns `{"ok":true,"db":"up"}` before signing up at
http://localhost:5173. These accounts use the local Compose database. Use `npm run stop` to stop all three services while keeping local data. Re-run
`npm run dev` after source changes to rebuild. For host hot reload instead, stop the
Compose web service with `docker compose stop web`, then run `npm run web` in a
terminal. Stop that terminal with Ctrl+C before running `npm ci` on Windows.

## Local Compose

Use Node 24, npm and Docker Compose. Run commands at the repository root.
Compose uses its own MongoDB 7 service and passes only selected variables to the API.
Keep credentials in the ignored root `.env` or the shell. Use `NODE_ENV=development`
and `CLIENT_ORIGIN=http://localhost:5173`. Leave provider keys unset to use offline trivia.

```sh
npm ci
npm run typecheck
npm run build
docker compose config --quiet
docker compose -p sassbox-check up --build --wait --wait-timeout 110
docker compose -p sassbox-check exec -T -e NODE_ENV=test -e TEST_MONGODB_URI=mongodb://mongo:27017 api npm test
docker compose -p sassbox-check down -v
```

Use a fresh check project with ports 4000 and 5173 free. The last command deletes that
project's volumes. Use it only for disposable checks. The Compose web process serves Vite
development files. Rebuild after source changes. Open http://localhost:5173 and check
http://localhost:4000/health. Use two browser profiles for live duels.

For UI-only inspection run `npm run web` and open http://localhost:5173/?preview=lobby.
Choose Lobby, DM, Duel or Summary in the bottom bar. Fixtures stay local and never
authenticate. The production build omits the toggle and fixture module.

## CI

The GitHub Actions workflow uses a disposable MongoDB service on pushes and pull requests.
It installs the locked workspaces, typechecks, builds the production browser bundle, runs
the full suite and checks Compose configuration. Local `npm test` skips integration tests
unless `TEST_MONGODB_URI` points to an isolated test server. Never use a production URI.

## Production checklist

1. Provision a persistent MongoDB database and restrict its credentials and network access
   to the API. Generate separate random values of at least 32 characters for
   `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`. Set those plus `MONGODB_URI`,
   `NODE_ENV=production` and `CLIENT_ORIGIN` in the API host's environment.
   Use the exact HTTPS browser origin. Optional server-only settings are
   `TMDB_READ_ACCESS_TOKEN` or `TMDB_API_KEY`, `GEMINI_API_KEY` and `GEMINI_MODEL`.
2. For a [Render web service](https://render.com/docs/web-services), use the repository
   root, Node 24, build command `npm ci --include=dev` and start command `npm run api`.
   The runtime uses tsx. Let the host supply `PORT`. Configure `/health` and verify
   that the response says `"db":"up"`. An unconfigured database also returns HTTP 200.
   Use one always-on instance. Rooms, timers, sockets and rate limits are process-local.
   Restarts interrupt live games. Preserve [WebSocket upgrades](https://render.com/docs/websocket)
   at `/socket.io/`. Review proxy IP handling before scaling or changing the network topology.
3. For [Vercel build settings](https://vercel.com/docs/builds/configure-a-build),
   use the repository root, Node 24, install `npm ci --include=dev`, build `npm run build`
   and publish `apps/web/dist`. Set only the public HTTPS API origin in `VITE_API_URL`
   at build time. Rebuild after changing it. When omitted in production, the app uses
   its own origin, which requires forwarding `/auth`, `/api` and `/socket.io/` to the API.
4. Prefer same-site HTTPS domains such as `play.example.org` and `api.example.org`.
   Unrelated hosting domains may cause browsers to block refresh cookies. Verify
   registration, reload, live DM, invite, reconnect, match history and logout on the
   final origins. Confirm that `?preview=duel` cannot bypass sign-in in production.

Never put secrets in `VITE_*`, the web output, workflow files or committed environment files.

## Before opening registration

- Rotate any credentials previously exposed through source control, including the Atlas database user. Update the API host and revoke the old credentials. Keep backups and test a restore.
- Production requires a verified sender in Resend. Set `EMAIL_FROM` and `RESEND_API_KEY` only on the API. Set `EMAIL_VERIFICATION=true` to exercise this flow in development. In production, verification is mandatory regardless of the flag. Existing users keep their current login. New registrations receive HTTP 202 before account creation. Codes expire after ten minutes, permit five attempts, and can be resent after a minute.
- Use the repository root for Vercel. The supplied vercel.json handles direct links. Configure VITE_API_URL with the API HTTPS origin. Narrow CSP connect-src to the deployed API HTTPS and WebSocket origins after assigning domains. Require HTTPS at the proxy. Validate refresh, logout and WebSocket reconnect from those origins.
- The API uses a shared MongoDB generation counter, defaulting to 12 Gemini requests per UTC day. Set `GEMINI_DAILY_REQUESTS` below your project allowance, or 0 to disable new requests. Check actual usage and billing controls in Google AI Studio. A request is charged against the local counter before sending, even if it fails. The application cap is independent of provider token accounting and other applications using the project.
- Below 50% of the cap, a new duel locks both players for one hour. At 50% the lock becomes three hours, and at 80% it becomes six. A Gemini 429 pauses generation for an hour and selects six hours for new starts. Existing deadlines stay fixed. Offline decks remain playable. The practice sample is separate.
- Check the launch review in apps/web/themes/RIGHTS.md, set delivery and database monitoring, then run hosted CI and an end-to-end test using two staging accounts before switching DNS.
