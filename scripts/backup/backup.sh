#!/bin/bash
# 2d Chair Backup Script

set -e

# Configuration
BACKUP_DIR="${BACKUP_DIR:-/backups}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"
RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-7}"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Functions
log_info() {
    echo -e "${YELLOW}[$(date +'%Y-%m-%d %H:%M:%S')] INFO: $1${NC}"
}

log_success() {
    echo -e "${GREEN}[$(date +'%Y-%m-%d %H:%M:%S')] SUCCESS: $1${NC}"
}

log_error() {
    echo -e "${RED}[$(date +'%Y-%m-%d %H:%M:%S')] ERROR: $1${NC}"
}

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Backup database
backup_database() {
    log_info "Starting database backup..."
    
    DB_BACKUP_FILE="$BACKUP_DIR/db_backup_$TIMESTAMP.sql"
    
    # Dump database
    if pg_dump -h postgres -U casemanager -d casemanagement > "$DB_BACKUP_FILE"; then
        log_success "Database backup completed"
        
        # Compress
        gzip "$DB_BACKUP_FILE"
        DB_BACKUP_FILE="$DB_BACKUP_FILE.gz"
        
        # Encrypt if key is provided
        if [ -n "$ENCRYPTION_KEY" ]; then
            log_info "Encrypting database backup..."
            openssl enc -aes-256-cbc -salt -in "$DB_BACKUP_FILE" -out "$DB_BACKUP_FILE.enc" -k "$ENCRYPTION_KEY"
            rm "$DB_BACKUP_FILE"
            DB_BACKUP_FILE="$DB_BACKUP_FILE.enc"
        fi
        
        log_success "Database backup saved to: $DB_BACKUP_FILE"
    else
        log_error "Database backup failed"
        return 1
    fi
}

# Backup files
backup_files() {
    log_info "Starting file backup..."
    
    FILES_BACKUP_FILE="$BACKUP_DIR/files_backup_$TIMESTAMP.tar.gz"
    
    # Create tar archive of data directory
    if tar -czf "$FILES_BACKUP_FILE" -C /app/data documents transcripts embeddings 2>/dev/null; then
        log_success "Files backup completed"
        
        # Encrypt if key is provided
        if [ -n "$ENCRYPTION_KEY" ]; then
            log_info "Encrypting files backup..."
            openssl enc -aes-256-cbc -salt -in "$FILES_BACKUP_FILE" -out "$FILES_BACKUP_FILE.enc" -k "$ENCRYPTION_KEY"
            rm "$FILES_BACKUP_FILE"
            FILES_BACKUP_FILE="$FILES_BACKUP_FILE.enc"
        fi
        
        log_success "Files backup saved to: $FILES_BACKUP_FILE"
    else
        log_error "Files backup failed"
        return 1
    fi
}

# Backup configurations
backup_configs() {
    log_info "Starting configuration backup..."
    
    CONFIG_BACKUP_FILE="$BACKUP_DIR/config_backup_$TIMESTAMP.tar.gz"
    
    # Create tar archive of config files (excluding sensitive data)
    if tar -czf "$CONFIG_BACKUP_FILE" \
        --exclude='*.env' \
        --exclude='*password*' \
        --exclude='*secret*' \
        /app/config 2>/dev/null; then
        
        log_success "Configuration backup completed"
        log_success "Config backup saved to: $CONFIG_BACKUP_FILE"
    else
        log_info "No configuration files to backup or backup failed"
    fi
}

# Create backup manifest
create_manifest() {
    log_info "Creating backup manifest..."
    
    MANIFEST_FILE="$BACKUP_DIR/manifest_$TIMESTAMP.json"
    
    cat > "$MANIFEST_FILE" << EOF
{
    "timestamp": "$TIMESTAMP",
    "date": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "version": "$(cat /app/VERSION 2>/dev/null || echo 'unknown')",
    "type": "full",
    "encrypted": $([ -n "$ENCRYPTION_KEY" ] && echo "true" || echo "false"),
    "files": {
        "database": "$(basename $DB_BACKUP_FILE)",
        "files": "$(basename $FILES_BACKUP_FILE)",
        "config": "$(basename $CONFIG_BACKUP_FILE 2>/dev/null || echo 'none')"
    },
    "checksums": {
        "database": "$(sha256sum $DB_BACKUP_FILE | cut -d' ' -f1)",
        "files": "$(sha256sum $FILES_BACKUP_FILE | cut -d' ' -f1)"
    }
}
EOF
    
    log_success "Manifest created: $MANIFEST_FILE"
}

# Clean old backups
cleanup_old_backups() {
    log_info "Cleaning up old backups (keeping last $RETENTION_DAYS days)..."
    
    # Remove old database backups
    find "$BACKUP_DIR" -name "db_backup_*.gz*" -mtime +$RETENTION_DAYS -delete
    
    # Remove old file backups
    find "$BACKUP_DIR" -name "files_backup_*.tar.gz*" -mtime +$RETENTION_DAYS -delete
    
    # Remove old config backups
    find "$BACKUP_DIR" -name "config_backup_*.tar.gz" -mtime +$RETENTION_DAYS -delete
    
    # Remove old manifests
    find "$BACKUP_DIR" -name "manifest_*.json" -mtime +$RETENTION_DAYS -delete
    
    log_success "Old backups cleaned up"
}

# Verify backup
verify_backup() {
    log_info "Verifying backup integrity..."
    
    # Check if files exist
    if [ ! -f "$DB_BACKUP_FILE" ]; then
        log_error "Database backup file missing"
        return 1
    fi
    
    if [ ! -f "$FILES_BACKUP_FILE" ]; then
        log_error "Files backup file missing"
        return 1
    fi
    
    # Check file sizes
    DB_SIZE=$(stat -f%z "$DB_BACKUP_FILE" 2>/dev/null || stat -c%s "$DB_BACKUP_FILE")
    FILES_SIZE=$(stat -f%z "$FILES_BACKUP_FILE" 2>/dev/null || stat -c%s "$FILES_BACKUP_FILE")
    
    if [ "$DB_SIZE" -lt 1000 ]; then
        log_error "Database backup suspiciously small: $DB_SIZE bytes"
        return 1
    fi
    
    if [ "$FILES_SIZE" -lt 1000 ]; then
        log_error "Files backup suspiciously small: $FILES_SIZE bytes"
        return 1
    fi
    
    log_success "Backup verification passed"
}

# Main backup process
main() {
    log_info "Starting 2d Chair backup process..."
    
    # Perform backups
    backup_database || exit 1
    backup_files || exit 1
    backup_configs
    
    # Create manifest
    create_manifest
    
    # Verify backup
    verify_backup || exit 1
    
    # Clean old backups
    cleanup_old_backups
    
    log_success "Backup process completed successfully!"
    log_info "Backup location: $BACKUP_DIR"
    
    # Send notification if webhook is configured
    if [ -n "$BACKUP_WEBHOOK_URL" ]; then
        curl -X POST "$BACKUP_WEBHOOK_URL" \
            -H "Content-Type: application/json" \
            -d "{\"text\":\"2d Chair backup completed successfully\",\"timestamp\":\"$TIMESTAMP\"}" \
            2>/dev/null || true
    fi
}

# Run main function
main