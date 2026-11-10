# Deploy on cPanel (MySQL + Node.js App)

This branch (`mysql-cpanel`) runs on **MySQL/MariaDB** so it can live on ordinary cPanel hosting.
The original PostgreSQL/Docker version is untouched on branch `postgres-original`.

## What differs from the Postgres version
| Area | Status on MySQL |
|---|---|
| Core POS (orders, KOT/KDS, tables, menu, billing, inventory, HR, reports, marketing) | Works (same code) |
| List fields (`allergens`, `scopes`, `pincodes`, `daysOfWeek`, `events`, `recipients`, 2FA recovery hashes) | Stored as JSON arrays |
| Server Sync (Windows PC <-> server) | **Removed** (relied on Postgres triggers). `/settings/sync` page in the web UI will not work |
| Backups | Uses `mysqldump` / `mysql` (must exist on the server; otherwise backup buttons error) |
| In-app "Update now" | Docker-only, not available on cPanel |
| VERI*FACTU chain lock | Row lock on `restaurants` instead of a Postgres advisory lock |

## 1. Build the packages (on your PC)
```powershell
pnpm install
node scripts/build-cpanel.mjs --api https://api.YOURDOMAIN.com
```
Creates `cpanel-deploy/backend.zip` and `cpanel-deploy/web.zip`.
The API URL is baked into the web build, so rerun if the domain changes.

## 2. cPanel: database
MySQL Databases -> create database + user, give the user ALL PRIVILEGES.
Connection string (URL-encode special characters in the password):
`mysql://CPANELUSER_dbuser:PASSWORD@localhost:3306/CPANELUSER_dbname`

## 3. cPanel: backend (api.YOURDOMAIN.com)
1. Domains -> create subdomain `api` (enable AutoSSL).
2. File Manager: create `/home/USER/apps/pos-backend`, upload + extract `backend.zip` there.
3. Create `/home/USER/pos-data/uploads` (outside public_html).
4. Setup Node.js App -> Create:
   - Node.js version **22** (or 24), mode Production
   - Application root `apps/pos-backend`, URL `api.YOURDOMAIN.com`
   - Startup file `app.js`
   - Environment variables:
     - `DATABASE_URL` (from step 2)
     - `JWT_SECRET` = long random string (32+ chars)
     - `CORS_ORIGIN` = `https://pos.YOURDOMAIN.com`
     - `COOKIE_SECURE` = `true`
     - `UPLOADS_DIR` = `/home/USER/pos-data/uploads`
     - `JWT_SECRET_STATE_FILE` = `/home/USER/pos-data/jwt-secret`
5. Click **Run NPM Install** (also runs `prisma generate`).
6. Create tables (once, and after every update that adds migrations). In the Node.js App page
   copy the "Enter to the virtual environment" command, run it in cPanel Terminal, then:
   `npx prisma migrate deploy`
   No terminal? Run it from your PC against the remote DB instead
   (needs "Remote MySQL" allowing your IP): `cd apps/backend` then
   `$env:DATABASE_URL="mysql://..."; npx prisma migrate deploy`
7. Restart the app. `https://api.YOURDOMAIN.com/api` should answer (404 JSON is fine).

## 4. cPanel: web (pos.YOURDOMAIN.com)
1. Create subdomain `pos` (AutoSSL).
2. Upload + extract `web.zip` to `/home/USER/apps/pos-web`.
3. Setup Node.js App: Node 22, root `apps/pos-web`, URL `pos.YOURDOMAIN.com`, startup file `app.js`.
   No NPM Install needed (dependencies are bundled).
4. Restart, open `https://pos.YOURDOMAIN.com`, sign up the first restaurant/owner.

## Updating later
Rebuild with the script, re-upload (keep `node_modules`, `.env` vars live in cPanel), Run NPM Install
if dependencies changed, run `prisma migrate deploy`, restart.

## Troubleshooting
- Login "works" but you get logged out: `COOKIE_SECURE=true` needs HTTPS on both subdomains.
- 503 / app won't start: Node.js App page -> check `stderr.log` in the app root.
- `mysqldump: not found`: ask the host, or use cPanel's own Backup tool for the DB.
