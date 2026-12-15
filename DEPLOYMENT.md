# Hosting Guide — Student Performance & Dropout Prediction System

The app has 3 parts, so hosting = 3 services. Recommended **free** setup:

| Part | Host | Why |
|---|---|---|
| Frontend (React) | **Vercel** | Free, fast, auto HTTPS |
| Backend (Flask API) | **Render** | Free web service, runs Gunicorn |
| Database (MySQL) | **Aiven** (free MySQL) or Railway | Managed MySQL with a connection URL |

> Order matters: database first, then backend, then frontend (each needs the previous URL).

## Step 0 — Push to GitHub
```bash
git init && git add . && git commit -m "Student prediction system"
git remote add origin https://github.com/<you>/student-performance-prediction.git
git push -u origin main
```
`.env`, `node_modules`, `venv` are git-ignored — never commit secrets.

## Step 1 — Cloud MySQL (Aiven)
1. aiven.io → Create service → **MySQL** → Free plan → create.
2. Open the service → copy the **Service URI** (`mysql://user:pass@host:port/defaultdb?...`).
3. Create database `student_prediction_db` (Aiven console → Databases), or keep `defaultdb`
   and use it in the URI. Tables are created automatically on first backend start
   (or import `database/database.sql` with MySQL Workbench using the Aiven host/port/user).

## Step 2 — Backend on Render
1. render.com → New → **Blueprint** → connect the GitHub repo (`render.yaml` is auto-detected),
   or New → Web Service with:
   - Build: `pip install -r backend/requirements.txt`
   - Start: `gunicorn --chdir backend run:app --bind 0.0.0.0:$PORT --workers 2 --timeout 120`
2. Environment variables:
   | Key | Value |
   |---|---|
   | `DATABASE_URL` | Aiven URI from Step 1 |
   | `JWT_SECRET_KEY` | long random string (32+ chars) |
   | `ADMIN_PASSWORD` | your own strong admin password (if unset, a random one is generated and printed once in the server log) |
   | `CORS_ORIGINS` | fill after Step 3, e.g. `https://your-app.vercel.app` |
   | `SEED_DEMO` | `1` for demo data, `0` for a clean production DB |
3. Deploy → open `https://<your-api>.onrender.com/api/health`
   → should return `{"status":"ok","database":"mysql"}`.
   ⚠️ Free Render services sleep after ~15 min idle; first request takes ~30–60 s.
   For a viva/demo, open the health URL a minute before presenting.

## Step 3 — Frontend on Vercel
1. vercel.com → Add New Project → import the repo.
2. **Root Directory: `frontend`** (important). Framework preset: Vite (auto).
3. Environment variable: `VITE_API_URL=https://<your-api>.onrender.com/api`
4. Deploy → copy your Vercel URL.
5. Back in Render, set `CORS_ORIGINS=https://<your-app>.vercel.app` and redeploy the backend.
6. Open the Vercel URL and log in. Done 🎉

## Alternative: one VPS with Docker (paid ~₹400–800/mo, no sleep)
On any Ubuntu VPS (DigitalOcean/Hetzner/AWS Lightsail) with Docker installed:
```bash
git clone <your-repo> && cd student-performance-prediction
cp .env.example .env    # set MYSQL_PASSWORD, JWT_SECRET_KEY, ADMIN_PASSWORD
docker compose up --build -d
```
Frontend on port 8080, API on 5000, MySQL internal. Put Nginx/Caddy + a domain
in front for HTTPS (Caddy does automatic Let's Encrypt).

## What changed for hosting (already done in this codebase)
- `frontend/src/services/api.js` — API URL from `VITE_API_URL` (Vite proxy only works locally)
- `frontend/vercel.json` — SPA rewrites so React Router works on refresh
- `backend/run.py` — debug off unless `FLASK_DEBUG=1`; Gunicorn added to requirements
- `backend/config/config.py` — accepts cloud `DATABASE_URL` (`mysql://` → PyMySQL),
  connection pool pre-ping/recycle for cloud DB timeouts
- CORS restricted via `CORS_ORIGINS` env instead of `*`
- Seed passwords from env (`ADMIN_PASSWORD` etc.), `SEED_DEMO=0` disables demo data
- `render.yaml`, `docker-compose.yml`, Dockerfiles, nginx SPA+API proxy config

## Production checklist
- [ ] Change demo passwords / set `ADMIN_PASSWORD` before first deploy
- [ ] Strong `JWT_SECRET_KEY`, never committed to Git
- [ ] `CORS_ORIGINS` = only your frontend domain
- [ ] Note: uploaded CSVs/reports are stored on the server disk — on Render/Vercel
      this is **ephemeral** (wiped on redeploy). For permanent files use S3/Cloudinary.
- [ ] ML model files (`ml_models/*.pkl`) are in the repo and load at startup — keep them committed
- [ ] Enable DB backups in Aiven; check `/api/health` after every deploy
