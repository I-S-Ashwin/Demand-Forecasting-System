# Deployment

The app can be hosted for free with Render (web service), Neon (PostgreSQL) and GitHub Actions (daily forecast job). None of them needs a payment card. If one asks for a card, stop there.

## 1. Push the project

Keep the repository private, because the Kaggle data may not be shared. The project folder is the repository root. If it isn't connected to GitHub yet and the remote only has a README:

```powershell
git init -b main
git remote add origin https://github.com/I-S-Ashwin/Demand-Forecasting-System.git
git fetch origin main
git ls-tree --name-only origin/main
```

Go on only if README.md is the only file listed.

```powershell
git reset --mixed origin/main
git add .
git ls-files | Select-String 'daily.csv|sqlite|django-key|^data/raw/|/.venv/'
```

Only `daily.csv.gz` should show up. Then commit and push:

```powershell
git commit -m "Add demand forecasting project"
git push -u origin main
```

## 2. Create the database

1. Create a free project at https://console.neon.tech, in Singapore if possible.
2. Copy the direct PostgreSQL connection string with SSL enabled.
3. Create a random token for the daily job and keep it in a password manager:

```powershell
py -3.13 -c "import secrets; print(secrets.token_urlsafe(48))"
```

## 3. Create the web service

1. At https://dashboard.render.com choose New > Blueprint and pick the repository. It reads `render.yaml`, which uses the free plan.
2. Paste the connection string as `DATABASE_URL` and the token as `DAILY_TOKEN`.
3. Wait for **Live**, then open `/healthz`, `/docs` and `/?view=dashboard` on the new address.

## 4. Turn on the daily forecast

Only needed for current dates. Add `LIVE_DATES` = `1` to the environment variables in Render first. Without it the app shows the dataset forecast and this job has nothing to save.

In GitHub, open Settings > Secrets and variables > Actions:

- Add a secret `DAILY_TOKEN` with the same token.
- Add a variable `FAVORITA_URL` with the Render address, for example `https://name.onrender.com`.

Then run **Save daily forecasts** once from the Actions tab and check that it turns green. After that it runs every day at 05:17 UTC.

## Good to know

- Free Render services sleep after 15 minutes without visitors, so the first page can be slow. They have 512 MB of memory, so this is for demos only.
- Every push to `main` deploys again.
- If `daily.csv` changes, run `python -m tools.pack_daily` from `backend` before pushing.
- Never commit `.env`, `.django-key`, `db.sqlite3` or the raw data.

## Docker on your own computer

Stop the local app, set `PGPASSWORD` and `DJANGO_SECRET_KEY`, then run `docker compose up --build`.
