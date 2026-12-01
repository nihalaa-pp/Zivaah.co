# Zivaah — Decoupled 3-Tier Fashion E-Commerce Platform

This workspace is cleanly separated into **3 independent deployable folders**:

1. **`backend/`** — Python Django REST API, SQLite/PostgreSQL database, PDF Invoice Generator, Chatbot API, Media storage, and Render blueprint (`build.sh`, `render.yaml`).
2. **`frontend/`** — Customer Storefront UI (HTML5 + CSS3 + Vanilla JS + Brand Assets) — deploy directly on **Vercel**!
3. **`admin/`** — Store Owner Admin Portal UI (Dress CRUD, Offers, Multi-Gallery Photos, MP4 Dress Videos & Reels Uploads, Categories, Banners, Order Status + PDF Invoices) — deploy directly on **Vercel**!

---

## Run All 3 Locally

Open 3 Terminal tabs inside `/Users/nihalapp/Documents/Zivaah`:

### 1. Backend (`http://127.0.0.1:8000`)
```bash
.venv/bin/python backend/manage.py runserver 8000
```

### 2. Customer Frontend (`http://127.0.0.1:3000`)
```bash
python3 -m http.server 3000 --directory frontend
```

### 3. Store Admin (`http://127.0.0.1:3001`)
```bash
python3 -m http.server 3001 --directory admin
```
Default local admin login: **`admin`** / **`Zivaah@2026`** (change via `.venv/bin/python backend/manage.py changepassword admin`).

---

## Production Deployment (Render + Vercel)

1. **Deploy `backend/` to Render:**
   - Create a **Web Service** on Render pointing to **Root Directory: `backend`**.
   - Build Command: `./build.sh`
   - Start Command: `gunicorn zivaah_project.wsgi:application`
   - Set env vars: `DEBUG=False`, `SECRET_KEY` (auto-generated), `ALLOWED_HOSTS=*` (and `DATABASE_URL` if using Render PostgreSQL for persistent storage).
2. **Update Backend URL in `frontend/config.js` & `admin/config.js`:**
   - Replace `https://zivaah-backend.onrender.com` with your actual Render service URL.
3. **Deploy `frontend/` & `admin/` to Vercel:**
   - Create two separate Vercel projects (or run `vercel --prod` inside `frontend/` and `admin/`), setting Root Directory to `frontend` for the store and `admin` for the admin dashboard.

