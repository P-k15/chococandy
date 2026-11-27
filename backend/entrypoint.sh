#!/bin/sh
set -e

# ==============================================================================
# CHOCOCANDY Production Docker Entrypoint Script
# ==============================================================================
# Automatically applies pending database schema migrations on container startup
# before starting the Gunicorn application server.
#
# Process architecture:
# 1. Runs 'python manage.py migrate --noinput --settings=config.settings.prod'.
# 2. Exits immediately if migrations fail, preventing the container from serving
#    traffic with an inconsistent or outdated database schema.
# 3. Uses 'exec' to replace the entrypoint shell process with Gunicorn, ensuring
#    Gunicorn runs as PID 1 to handle OS termination signals (SIGTERM, SIGINT) gracefully.
# ==============================================================================

# Allow explicitly skipping migrations if needed (e.g. worker container or emergency bypass)
if [ "${SKIP_MIGRATIONS}" = "true" ] || [ "${SKIP_MIGRATIONS}" = "True" ] || [ "${SKIP_MIGRATIONS}" = "1" ]; then
    echo "==> [CHOCOCANDY] SKIP_MIGRATIONS is set. Skipping database migrations."
else
    echo "==> [CHOCOCANDY] Running database migrations..."
    if python manage.py migrate --noinput --settings=config.settings.prod; then
        echo "==> [CHOCOCANDY] Database migrations applied successfully."
    else
        echo "==> [CHOCOCANDY] ERROR: Database migrations failed! Aborting container startup." >&2
        exit 1
    fi
fi

# If custom command arguments are passed, execute them with PID 1 replacement.
# Otherwise, start Gunicorn with the standard production flags.
if [ $# -gt 0 ]; then
    echo "==> [CHOCOCANDY] Starting custom command: $@"
    exec "$@"
else
    echo "==> [CHOCOCANDY] Starting Gunicorn application server..."
    exec gunicorn config.wsgi:application \
        --bind "0.0.0.0:${PORT:-8000}" \
        --workers "${WEB_CONCURRENCY:-2}" \
        --threads "${GUNICORN_THREADS:-2}" \
        --timeout 120 \
        --access-logfile - \
        --error-logfile -
fi
