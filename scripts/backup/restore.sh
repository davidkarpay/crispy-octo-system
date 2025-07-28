#!/bin/bash
# 2d Chair Restore Script

set -e

# Configuration
BACKUP_DIR="${BACKUP_DIR:-/backups}"
ENCRYPTION_KEY="${BACKUP_ENCRYPTION_KEY:-}"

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

# List available backups
list_backups() {
    log_info "Available backups:"
    echo
    
    # Find all manifest files
    MANIFESTS=$(find "$BACKUP_DIR" -name "manifest_*.json" -type f | sort -r)
    
    if [ -z "$MANIFESTS" ]; then
        log_error "No backups found in $BACKUP_DIR"
        exit 1
    fi
    
    i=1
    for manifest in $MANIFESTS; do
        TIMESTAMP=$(basename "$manifest" | sed 's/manifest_//' | sed 's/.json//')
        DATE=$(jq -r '.date' "$manifest" 2>/dev/null || echo "Unknown date")
        TYPE=$(jq -r '.type' "$manifest" 2>/dev/null || echo "Unknown type")
        ENCRYPTED=$(jq -r '.encrypted' "$manifest" 2>/dev/null || echo "false")
        
        echo "$i) Backup from $DATE (ID: $TIMESTAMP)"
        echo "   Type: $TYPE | Encrypted: $ENCRYPTED"
        echo
        
        i=$((i + 1))
    done
}

# Select backup
select_backup() {
    list_backups
    
    read -p "Select backup number to restore: " SELECTION
    
    MANIFEST=$(find "$BACKUP_DIR" -name "manifest_*.json" -type f | sort -r | sed -n "${SELECTION}p")
    
    if [ -z "$MANIFEST" ]; then
        log_error "Invalid selection"
        exit 1
    fi
    
    TIMESTAMP=$(basename "$MANIFEST" | sed 's/manifest_//' | sed 's/.json//')
    log_info "Selected backup: $TIMESTAMP"
}

# Decrypt file if needed
decrypt_file() {
    local encrypted_file="$1"
    local decrypted_file="${encrypted_file%.enc}"
    
    if [[ "$encrypted_file" == *.enc ]]; then
        if [ -z "$ENCRYPTION_KEY" ]; then
            log_error "Backup is encrypted but no encryption key provided"
            log_error "Set BACKUP_ENCRYPTION_KEY environment variable"
            exit 1
        fi
        
        log_info "Decrypting $encrypted_file..."
        if openssl enc -aes-256-cbc -d -in "$encrypted_file" -out "$decrypted_file" -k "$ENCRYPTION_KEY"; then
            log_success "Decryption successful"
            echo "$decrypted_file"
        else
            log_error "Decryption failed"
            exit 1
        fi
    else
        echo "$encrypted_file"
    fi
}

# Restore database
restore_database() {
    log_info "Restoring database..."
    
    # Get database backup file from manifest
    DB_BACKUP=$(jq -r '.files.database' "$MANIFEST")
    DB_BACKUP_PATH="$BACKUP_DIR/$DB_BACKUP"
    
    if [ ! -f "$DB_BACKUP_PATH" ]; then
        log_error "Database backup file not found: $DB_BACKUP_PATH"
        return 1
    fi
    
    # Decrypt if needed
    DB_BACKUP_PATH=$(decrypt_file "$DB_BACKUP_PATH")
    
    # Decompress if needed
    if [[ "$DB_BACKUP_PATH" == *.gz ]]; then
        log_info "Decompressing database backup..."
        gunzip -c "$DB_BACKUP_PATH" > "${DB_BACKUP_PATH%.gz}"
        DB_BACKUP_PATH="${DB_BACKUP_PATH%.gz}"
    fi
    
    # Stop services that use the database
    log_info "Stopping services..."
    docker-compose -f docker-compose.production.yml stop backend ai-backend
    
    # Drop and recreate database
    log_info "Recreating database..."
    docker-compose -f docker-compose.production.yml exec -T postgres psql -U postgres << EOF
DROP DATABASE IF EXISTS casemanagement;
CREATE DATABASE casemanagement OWNER casemanager;
EOF
    
    # Restore database
    log_info "Restoring database data..."
    if docker-compose -f docker-compose.production.yml exec -T postgres psql -U casemanager -d casemanagement < "$DB_BACKUP_PATH"; then
        log_success "Database restored successfully"
    else
        log_error "Database restore failed"
        return 1
    fi
    
    # Clean up temporary files
    if [[ "$DB_BACKUP_PATH" != *".enc" ]] && [[ "$DB_BACKUP_PATH" != "$BACKUP_DIR/$DB_BACKUP" ]]; then
        rm -f "$DB_BACKUP_PATH"
    fi
}

# Restore files
restore_files() {
    log_info "Restoring files..."
    
    # Get files backup from manifest
    FILES_BACKUP=$(jq -r '.files.files' "$MANIFEST")
    FILES_BACKUP_PATH="$BACKUP_DIR/$FILES_BACKUP"
    
    if [ ! -f "$FILES_BACKUP_PATH" ]; then
        log_error "Files backup not found: $FILES_BACKUP_PATH"
        return 1
    fi
    
    # Decrypt if needed
    FILES_BACKUP_PATH=$(decrypt_file "$FILES_BACKUP_PATH")
    
    # Backup current files
    log_info "Backing up current files..."
    mv /app/data /app/data.old.$(date +%Y%m%d_%H%M%S) 2>/dev/null || true
    
    # Create data directory
    mkdir -p /app/data
    
    # Extract files
    log_info "Extracting files..."
    if tar -xzf "$FILES_BACKUP_PATH" -C /app/data; then
        log_success "Files restored successfully"
    else
        log_error "Files restore failed"
        return 1
    fi
    
    # Clean up temporary files
    if [[ "$FILES_BACKUP_PATH" != *".enc" ]] && [[ "$FILES_BACKUP_PATH" != "$BACKUP_DIR/$FILES_BACKUP" ]]; then
        rm -f "$FILES_BACKUP_PATH"
    fi
}

# Verify checksums
verify_checksums() {
    log_info "Verifying backup checksums..."
    
    # Get expected checksums from manifest
    DB_CHECKSUM=$(jq -r '.checksums.database' "$MANIFEST")
    FILES_CHECKSUM=$(jq -r '.checksums.files' "$MANIFEST")
    
    # Get backup files
    DB_BACKUP=$(jq -r '.files.database' "$MANIFEST")
    FILES_BACKUP=$(jq -r '.files.files' "$MANIFEST")
    
    # Verify database backup
    if [ -f "$BACKUP_DIR/$DB_BACKUP" ]; then
        ACTUAL_DB_CHECKSUM=$(sha256sum "$BACKUP_DIR/$DB_BACKUP" | cut -d' ' -f1)
        if [ "$DB_CHECKSUM" != "$ACTUAL_DB_CHECKSUM" ]; then
            log_error "Database backup checksum mismatch!"
            log_error "Expected: $DB_CHECKSUM"
            log_error "Actual: $ACTUAL_DB_CHECKSUM"
            return 1
        fi
    fi
    
    # Verify files backup
    if [ -f "$BACKUP_DIR/$FILES_BACKUP" ]; then
        ACTUAL_FILES_CHECKSUM=$(sha256sum "$BACKUP_DIR/$FILES_BACKUP" | cut -d' ' -f1)
        if [ "$FILES_CHECKSUM" != "$ACTUAL_FILES_CHECKSUM" ]; then
            log_error "Files backup checksum mismatch!"
            log_error "Expected: $FILES_CHECKSUM"
            log_error "Actual: $ACTUAL_FILES_CHECKSUM"
            return 1
        fi
    fi
    
    log_success "Checksums verified"
}

# Restart services
restart_services() {
    log_info "Restarting services..."
    docker-compose -f docker-compose.production.yml up -d
    
    log_info "Waiting for services to be ready..."
    sleep 20
    
    # Check service health
    if docker-compose -f docker-compose.production.yml exec backend curl -f http://localhost:3001/health > /dev/null 2>&1; then
        log_success "Services restarted successfully"
    else
        log_error "Services may not be running properly"
    fi
}

# Main restore process
main() {
    echo "======================================"
    echo "   2d Chair Restore Process"
    echo "======================================"
    echo
    
    # Check if jq is installed
    if ! command -v jq &> /dev/null; then
        log_error "jq is required but not installed"
        exit 1
    fi
    
    # Select backup
    select_backup
    
    # Verify checksums
    verify_checksums || exit 1
    
    # Confirm restore
    echo
    log_error "WARNING: This will overwrite all current data!"
    read -p "Are you sure you want to restore from backup $TIMESTAMP? (yes/no): " CONFIRM
    
    if [ "$CONFIRM" != "yes" ]; then
        log_info "Restore cancelled"
        exit 0
    fi
    
    # Perform restore
    restore_database || exit 1
    restore_files || exit 1
    
    # Restart services
    restart_services
    
    log_success "Restore completed successfully!"
    log_info "Please verify that all data has been restored correctly"
}

# Run main function
main