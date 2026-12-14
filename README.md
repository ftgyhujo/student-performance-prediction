# Sri Siddhartha Institute of Technology (SSIT), Tumakuru

# Student Performance and Dropout Prediction System Using Machine Learning

A complete, working final-year project: **React (Vite) + Tailwind + Three.js 3D UI**,
**Python Flask REST API**, **MySQL** (SQLAlchemy ORM), and **Scikit-learn ML**
(Random Forest, Logistic Regression, Decision Tree, Random Forest Regressor).

> Predictions are early-warning estimates for teacher review and student support.
> They are **not** automatic decisions about a student's education.

## 3D Design
- Animated **Three.js scene** (wireframe knowledge-sphere, orbit rings, floating
  performance bars, particles, mouse parallax) on the login page, dashboard hero
  and prediction page.
- **3D tilt cards** that follow the cursor, glassmorphism depth, floating logo,
  gradient risk gauge, Framer Motion page/modal animations, dark-navy collapsible
  sidebar, Recharts visualisations, toasts, confirm dialogs, loading/empty states.

## Demo Accounts (seeded automatically)
| Role | Email | Password |
|---|---|---|
| Admin | `admin@ssit.edu.in` | set via `ADMIN_PASSWORD` env |
| Teacher | `teacher@ssit.edu.in` | set via `TEACHER_PASSWORD` env |
| Student | `student@ssit.edu.in` | set via `STUDENT_PASSWORD` env |

Change these before any real deployment. First run seeds the real student record (24IS041) and SSIT ISE Sem-5 subjects with
attendance, marks, semester results, predictions and recommendations.

## Quick Start (demo, no MySQL needed yet)
```bash
# Terminal 1 — backend (SQLite fallback, same models/APIs)
cd backend
python -m venv venv
venv\Scripts\activate        # Windows   (Linux/mac: source venv/bin/activate)
pip install -r requirements.txt
python run.py                # http://localhost:5000  (GET /api/health)

# Terminal 2 — frontend
cd frontend
npm install
npm run dev                  # http://localhost:5173
```

## MySQL Setup (main database)
1. Install MySQL + MySQL Workbench. In Workbench open `database/database.sql` and execute
   (creates `student_prediction_db` and all 12 tables), or just create the database —
   SQLAlchemy also creates tables on first backend run.
2. Copy `.env.example` to `backend/.env` and set:
   ```
   USE_MYSQL=1
   MYSQL_HOST=localhost
   MYSQL_PORT=3306
   MYSQL_USER=root
   MYSQL_PASSWORD=your_mysql_password
   MYSQL_DATABASE=student_prediction_db
   JWT_SECRET_KEY=a-long-random-secret-at-least-32-chars
   ```
3. Restart the backend. `GET /api/health` should report `"database": "mysql"`.
   Never hardcode/commit the real password — `.env` is git-ignored.

## Machine Learning
- Features (no leakage — only data available before the outcome): attendance %,
  internal marks, assignment marks, previous-semester score, failed subjects,
  academic trend, assignment completion %.
- **Dropout model:** Random Forest vs Logistic Regression vs Decision Tree,
  stratified 80/20 split, best by weighted F1 is saved and used. Metrics:
  accuracy, precision, recall, F1, confusion matrix.
- **Performance model:** Random Forest Regressor → predicted score + category.
  Metrics: MAE, RMSE, R².
- Retrain anytime: `cd backend && python -m app.ml.train`, or upload a labelled
  CSV in **Dataset Management** (template downloadable there).
- Models saved with Joblib in `ml_models/`; metrics in `ml_models/metrics.json`
  and the `model_metrics` table, shown in Analytics/Dataset pages.
- ⚠️ Initial training uses a **clearly labelled synthetic dataset**
  (`datasets/sample_students.csv`, 1,500 rows) for development/testing.
  Synthetic metrics are not real student outcomes — retrain on real labelled
  institutional data before drawing conclusions.

## Features
- JWT auth, hashed passwords, role-based access (admin/teacher/student),
  students can only ever see their own record (enforced in API).
- Dashboard: 6 stat cards, risk donut, department/semester/attendance charts,
  attention list, recent predictions/activity — all from DB via APIs.
- Students CRUD + search/filter + rich profile (charts, history, recommendations).
- Attendance & marks CRUD with validation and computed percentages/final scores.
- Prediction page: student or manual input, risk + probability gauge, factor
  analysis, personalised support plan, saved history.
- Recommendations with priority + mark-done. Analytics incl. ML evaluation.
- Reports: individual/department/semester/attendance/performance/dropout in
  **PDF / Excel / CSV** + print. Dataset upload/preview/validate/train.
- User management (admin), settings/profile/password, activity logs.

## API (all under `/api`, JWT Bearer except login/register/health)
```
POST /auth/login  POST /auth/register  POST /auth/logout  GET|PUT /auth/profile
GET|POST /students   GET|PUT|DELETE /students/:id
GET|POST /attendance PUT|DELETE /attendance/:id
GET|POST /marks      PUT|DELETE /marks/:id
GET|POST /subjects
POST /prediction/dropout  POST /prediction/performance
GET /prediction/history   GET /prediction/recommendations  PUT /prediction/recommendations/:id
GET /ml/metrics  POST /ml/train  POST /ml/dataset/preview  GET /ml/dataset/template
GET /analytics/dashboard|performance|attendance|dropout-risk
GET /reports/student/:id|dropout|performance|attendance|department|semester  (?format=pdf|excel|csv)
GET|POST /users  PUT|DELETE /users/:id        GET /health
```

## Folder Structure
```
student-performance-prediction/
├── frontend/            React + Vite + Tailwind + Three.js
│   └── src/{components,pages,layouts,services,hooks,assets}
├── backend/
│   ├── app/{routes,models,services,ml,utils}
│   ├── config/  uploads/  reports/  run.py  requirements.txt
├── database/            database.sql  sample_data.sql
├── ml_models/           dropout_model.pkl  performance_model.pkl  metrics.json
├── datasets/            sample_students.csv (synthetic, labelled)
├── README.md  .env.example  .gitignore
```

## Database Tables
`users, students, teachers, subjects, attendance, marks, semester_results,
predictions, recommendations, notifications, activity_logs, model_metrics`
— primary/foreign keys, unique USN & email, indexes, timestamps, referential integrity.

## Security & Privacy
Hashed passwords, parameterised ORM queries, input validation, protected routes,
role checks on every endpoint, student-record isolation, secrets only in `.env`,
prediction access restricted to authorised users, records correctable via edit screens.

## Hosting
See **DEPLOYMENT.md** — free setup: Vercel (frontend) + Render (backend) + Aiven MySQL, or `docker compose up --build` on a VPS.
