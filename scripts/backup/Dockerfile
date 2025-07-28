FROM alpine:3.18

# Install required packages
RUN apk add --no-cache \
    bash \
    postgresql-client \
    openssl \
    curl \
    jq \
    tzdata \
    dcron

# Create backup user and directories
RUN adduser -D -s /bin/bash backup && \
    mkdir -p /backups /app/scripts && \
    chown -R backup:backup /backups /app

# Copy backup scripts
COPY backup.sh restore.sh /app/scripts/
RUN chmod +x /app/scripts/*.sh

# Copy cron job configuration
RUN echo "${BACKUP_SCHEDULE:-0 2 * * *} /app/scripts/backup.sh >> /var/log/backup.log 2>&1" > /etc/crontabs/backup

# Set working directory
WORKDIR /app

# Switch to backup user
USER backup

# Default command runs crond in foreground
CMD ["crond", "-f", "-l", "2"]