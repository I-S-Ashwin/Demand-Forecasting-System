FROM node:24-bookworm-slim AS web
WORKDIR /web
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.13-slim-bookworm
RUN apt-get update && apt-get install -y --no-install-recommends libgomp1 && rm -rf /var/lib/apt/lists/*
WORKDIR /app/backend
COPY backend/requirements-cloud.txt requirements.txt
RUN pip install --no-cache-dir -r requirements.txt
COPY backend/ ./
RUN python -c "import forecast as f; f.joblib.dump((f.sales,f.flags), f.cache)"
COPY --from=web /web/dist /app/frontend/dist
EXPOSE 8002
CMD ["sh","-c","python manage.py migrate --noinput && exec python -m uvicorn main:app --host 0.0.0.0 --port ${PORT:-8002}"]
