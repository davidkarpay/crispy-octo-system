#!/bin/bash
# 2d Chair Management Script

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Configuration
COMPOSE_FILE="docker-compose.production.yml"
BACKUP_DIR="./backups"

# Functions
print_menu() {
    echo "======================================"
    echo "   2d Chair Management Console"
    echo "======================================"
    echo "1. Start all services"
    echo "2. Stop all services"
    echo "3. Restart all services"
    echo "4. View service status"
    echo "5. View logs"
    echo "6. Backup database"
    echo "7. Restore database"
    echo "8. Update Ollama models"
    echo "9. Generate support bundle"
    echo "10. Run health check"
    echo "11. Clear cache and temp files"
    echo "12. Update application"
    echo "0. Exit"
    echo "======================================"
}

start_services() {
    echo -e "${YELLOW}Starting all services...${NC}"
    docker-compose -f $COMPOSE_FILE up -d
    echo -e "${GREEN}Services started successfully${NC}"
}

stop_services() {
    echo -e "${YELLOW}Stopping all services...${NC}"
    docker-compose -f $COMPOSE_FILE down
    echo -e "${GREEN}Services stopped successfully${NC}"
}

restart_services() {
    echo -e "${YELLOW}Restarting all services...${NC}"
    docker-compose -f $COMPOSE_FILE restart
    echo -e "${GREEN}Services restarted successfully${NC}"
}

view_status() {
    echo -e "${YELLOW}Service Status:${NC}"
    docker-compose -f $COMPOSE_FILE ps
}

view_logs() {
    echo "Select service to view logs:"
    echo "1. All services"
    echo "2. Frontend"
    echo "3. Backend"
    echo "4. AI Backend"
    echo "5. Database"
    echo "6. Ollama"
    
    read -p "Enter choice: " log_choice
    
    case $log_choice in
        1) docker-compose -f $COMPOSE_FILE logs -f ;;
        2) docker-compose -f $COMPOSE_FILE logs -f frontend ;;
        3) docker-compose -f $COMPOSE_FILE logs -f backend ;;
        4) docker-compose -f $COMPOSE_FILE logs -f ai-backend ;;
        5) docker-compose -f $COMPOSE_FILE logs -f postgres ;;
        6) docker-compose -f $COMPOSE_FILE logs -f ollama ;;
        *) echo "Invalid choice" ;;
    esac
}

backup_database() {
    echo -e "${YELLOW}Creating database backup...${NC}"
    
    # Create backup directory if it doesn't exist
    mkdir -p $BACKUP_DIR
    
    # Generate timestamp
    TIMESTAMP=$(date +%Y%m%d_%H%M%S)
    BACKUP_FILE="$BACKUP_DIR/2dchair_backup_$TIMESTAMP.sql"
    
    # Create backup
    docker-compose -f $COMPOSE_FILE exec -T postgres pg_dump -U casemanager casemanagement > $BACKUP_FILE
    
    # Compress backup
    gzip $BACKUP_FILE
    
    echo -e "${GREEN}Backup created: ${BACKUP_FILE}.gz${NC}"
    
    # Clean old backups (keep last 7 days)
    find $BACKUP_DIR -name "2dchair_backup_*.sql.gz" -mtime +7 -delete
    echo -e "${GREEN}Old backups cleaned${NC}"
}

restore_database() {
    echo -e "${YELLOW}Available backups:${NC}"
    ls -la $BACKUP_DIR/*.sql.gz 2>/dev/null || echo "No backups found"
    
    read -p "Enter backup filename to restore: " backup_file
    
    if [ -f "$backup_file" ]; then
        echo -e "${RED}WARNING: This will overwrite the current database!${NC}"
        read -p "Are you sure? (y/N) " -n 1 -r
        echo
        
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            echo -e "${YELLOW}Restoring database...${NC}"
            gunzip -c $backup_file | docker-compose -f $COMPOSE_FILE exec -T postgres psql -U casemanager casemanagement
            echo -e "${GREEN}Database restored successfully${NC}"
        fi
    else
        echo -e "${RED}Backup file not found${NC}"
    fi
}

update_models() {
    echo -e "${YELLOW}Updating Ollama models...${NC}"
    
    docker-compose -f $COMPOSE_FILE exec ollama ollama pull mistral
    docker-compose -f $COMPOSE_FILE exec ollama ollama pull nomic-embed-text
    
    echo -e "${GREEN}Models updated successfully${NC}"
}

generate_support_bundle() {
    echo -e "${YELLOW}Generating support bundle...${NC}"
    
    BUNDLE_DIR="support_bundle_$(date +%Y%m%d_%H%M%S)"
    mkdir -p $BUNDLE_DIR
    
    # Collect logs
    docker-compose -f $COMPOSE_FILE logs --no-color > $BUNDLE_DIR/docker_logs.txt
    
    # Collect service status
    docker-compose -f $COMPOSE_FILE ps > $BUNDLE_DIR/service_status.txt
    
    # Collect system info
    echo "System Information" > $BUNDLE_DIR/system_info.txt
    echo "==================" >> $BUNDLE_DIR/system_info.txt
    uname -a >> $BUNDLE_DIR/system_info.txt
    echo "" >> $BUNDLE_DIR/system_info.txt
    echo "Docker Version:" >> $BUNDLE_DIR/system_info.txt
    docker --version >> $BUNDLE_DIR/system_info.txt
    echo "" >> $BUNDLE_DIR/system_info.txt
    echo "Docker Compose Version:" >> $BUNDLE_DIR/system_info.txt
    docker-compose --version >> $BUNDLE_DIR/system_info.txt
    
    # Copy environment (sanitized)
    grep -v "PASSWORD\|SECRET\|KEY" .env > $BUNDLE_DIR/env_sanitized.txt
    
    # Create archive
    tar -czf ${BUNDLE_DIR}.tar.gz $BUNDLE_DIR
    rm -rf $BUNDLE_DIR
    
    echo -e "${GREEN}Support bundle created: ${BUNDLE_DIR}.tar.gz${NC}"
}

health_check() {
    echo -e "${YELLOW}Running health checks...${NC}"
    
    # Check Docker
    if docker ps > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Docker is running${NC}"
    else
        echo -e "${RED}✗ Docker is not running${NC}"
    fi
    
    # Check services
    services=("frontend:3000" "backend:3001" "ai-backend:8000" "postgres:5432" "ollama:11434")
    
    for service in "${services[@]}"; do
        IFS=':' read -r name port <<< "$service"
        if curl -f -s "http://localhost:$port/health" > /dev/null 2>&1 || nc -z localhost $port 2>/dev/null; then
            echo -e "${GREEN}✓ $name is healthy (port $port)${NC}"
        else
            echo -e "${RED}✗ $name is not responding (port $port)${NC}"
        fi
    done
    
    # Check disk space
    DISK_USAGE=$(df -h . | awk 'NR==2 {print $5}' | sed 's/%//')
    if [ $DISK_USAGE -lt 80 ]; then
        echo -e "${GREEN}✓ Disk usage is healthy ($DISK_USAGE%)${NC}"
    else
        echo -e "${RED}✗ High disk usage ($DISK_USAGE%)${NC}"
    fi
}

clear_cache() {
    echo -e "${YELLOW}Clearing cache and temporary files...${NC}"
    
    # Clear Redis cache
    docker-compose -f $COMPOSE_FILE exec redis redis-cli FLUSHALL
    
    # Clear temporary files
    find ./data -name "*.tmp" -delete
    find ./logs -name "*.log" -mtime +7 -delete
    
    echo -e "${GREEN}Cache and temporary files cleared${NC}"
}

update_application() {
    echo -e "${YELLOW}Updating application...${NC}"
    
    # Pull latest changes
    git pull origin main
    
    # Rebuild services
    docker-compose -f $COMPOSE_FILE build --no-cache
    
    # Restart services
    docker-compose -f $COMPOSE_FILE up -d
    
    echo -e "${GREEN}Application updated successfully${NC}"
}

# Main loop
while true; do
    print_menu
    read -p "Enter your choice: " choice
    
    case $choice in
        1) start_services ;;
        2) stop_services ;;
        3) restart_services ;;
        4) view_status ;;
        5) view_logs ;;
        6) backup_database ;;
        7) restore_database ;;
        8) update_models ;;
        9) generate_support_bundle ;;
        10) health_check ;;
        11) clear_cache ;;
        12) update_application ;;
        0) echo "Exiting..."; exit 0 ;;
        *) echo -e "${RED}Invalid choice${NC}" ;;
    esac
    
    echo
    read -p "Press Enter to continue..."
done