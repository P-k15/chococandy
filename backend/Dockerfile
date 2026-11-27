FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    DJANGO_SETTINGS_MODULE=config.settings.prod \
    PORT=8000

WORKDIR /app

RUN addgroup --system appgroup && adduser --system --ingroup appgroup appuser \
    && mkdir -p /app/staticfiles /app/media

COPY requirements.txt /app/requirements.txt
RUN pip install --upgrade pip && pip install -r /app/requirements.txt

COPY --chown=appuser:appgroup . /app

# Collect static assets into /app/staticfiles using inline build-only placeholders
# so zero build-time placeholders leak into runtime environment variables.
RUN SECRET_KEY="build-only-collectstatic-placeholder-key-0123456789abcdef0123456789" \
    DATABASE_NAME="build_only" \
    DATABASE_USER="build_only" \
    DATABASE_PASSWORD="BuildOnlyUnusedSecret!987654321" \
    DATABASE_HOST="127.0.0.1" \
    ALLOWED_HOSTS="localhost" \
    CORS_ALLOWED_ORIGINS="https://chococandy.pages.dev" \
    FRONTEND_URL="https://chococandy.pages.dev" \
    python manage.py collectstatic --noinput --settings=config.settings.prod \
    && chown -R appuser:appgroup /app/staticfiles /app/media

USER appuser

EXPOSE 8000

CMD ["sh", "-c", "gunicorn config.wsgi:application --bind 0.0.0.0:${PORT:-8000} --workers ${WEB_CONCURRENCY:-2} --threads ${GUNICORN_THREADS:-2} --timeout 120 --access-logfile - --error-logfile -"]
