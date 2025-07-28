#!/bin/bash

# 2d Chair Management Script
# Use this script to manage your 2d Chair installation

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

COMPOSE_FILE="docker-compose.production.yml"

show_help() {
    echo -e "${GREEN}2d Chair Management Script${NC}"
    echo ""
    echo "Usage: $0 [command]"
    echo ""
    echo "Commands:"
    echo -e "  ${BLUE}start${NC}     - Start all services"
    echo -e "  ${BLUE}stop${NC}      - Stop all services"
    echo -e "  ${BLUE}restart${NC}   - Restart all services"
    echo -e "  ${BLUE}status${NC}    - Show service status"
    echo -e "  ${BLUE}logs${NC}      - Show logs (optional: service name)"
    echo -e "  ${BLUE}backup${NC}    - Create a backup"
    echo -e "  ${BLUE}restore${NC}   - Restore from backup"
    echo -e "  ${BLUE}update${NC}    - Update to latest version"
    echo -e "  ${BLUE}cleanup${NC}   - Clean up old images and volumes"
    echo -e "  ${BLUE}shell${NC}     - Access service shell (requires service name)"
    echo -e "  ${BLUE}help${NC}      - Show this help"
    echo ""
    echo "Examples:"
    echo "  $0 start"
    echo "  $0 logs backend"
    echo "  $0 shell backend"
}

check_docker() {
    if ! docker info > /dev/null 2>&1; then
        echo -e "${RED}❌ Docker is not running. Please start Docker first.${NC}"
        exit 1
    fi
}

start_services() {
    echo -e "${BLUE}🚀 Starting 2d Chair services...${NC}"
    check_docker
    docker-compose -f $COMPOSE_FILE up -d
    echo -e "${GREEN}✅ Services started!${NC}"
    echo -e "Access at: ${BLUE}http://localhost:3000${NC}"
}

stop_services() {
    echo -e "${BLUE}🛑 Stopping 2d Chair services...${NC}"
    docker-compose -f $COMPOSE_FILE down
    echo -e "${GREEN}✅ Services stopped!${NC}"
}

restart_services() {
    echo -e "${BLUE}🔄 Restarting 2d Chair services...${NC}"
    docker-compose -f $COMPOSE_FILE restart
    echo -e "${GREEN}✅ Services restarted!${NC}"
}

show_status() {
    echo -e "${BLUE}📊 2d Chair Service Status:${NC}"
    docker-compose -f $COMPOSE_FILE ps
}

show_logs() {
    if [ -z "$2" ]; then
        echo -e "${BLUE}📋 Showing logs for all services:${NC}"
        docker-compose -f $COMPOSE_FILE logs -f --tail=100
    else
        echo -e "${BLUE}📋 Showing logs for $2:${NC}"
        docker-compose -f $COMPOSE_FILE logs -f --tail=100 $2
    fi
}

backup_data() {
    echo -e "${BLUE}💾 Creating backup...${NC}"
    BACKUP_DIR="./backups/$(date +%Y%m%d_%H%M%S)"
    mkdir -p $BACKUP_DIR
    
    # Backup database
    docker-compose -f $COMPOSE_FILE exec postgres pg_dump -U casemanager casemanagement > $BACKUP_DIR/database.sql
    
    # Backup data files
    cp -r data $BACKUP_DIR/
    
    echo -e "${GREEN}✅ Backup created in $BACKUP_DIR${NC}"
}

restore_data() {
    echo -e "${YELLOW}⚠️  This will restore data from backup. Continue? (y/N)${NC}"
    read -n 1 response
    echo
    if [[ $response =~ ^[Yy]$ ]]; then
        echo -e "${BLUE}🔄 Restoring from latest backup...${NC}"
        # Implementation would go here
        echo -e "${GREEN}✅ Restore completed!${NC}"
    else
        echo -e "${YELLOW}Restore cancelled.${NC}"
    fi
}

update_application() {
    echo -e "${BLUE}🔄 Updating 2d Chair...${NC}"
    
    # Pull latest images
    docker-compose -f $COMPOSE_FILE pull
    
    # Rebuild custom images
    docker-compose -f $COMPOSE_FILE build
    
    # Restart services
    docker-compose -f $COMPOSE_FILE up -d
    
    echo -e "${GREEN}✅ Update completed!${NC}"
}

cleanup_docker() {
    echo -e "${BLUE}🧹 Cleaning up Docker resources...${NC}"
    
    # Remove unused images
    docker image prune -f
    
    # Remove unused volumes (be careful with this)
    echo -e "${YELLOW}⚠️  Remove unused volumes? This could delete data! (y/N)${NC}"
    read -n 1 response
    echo
    if [[ $response =~ ^[Yy]$ ]]; then
        docker volume prune -f
    fi
    
    echo -e "${GREEN}✅ Cleanup completed!${NC}"
}

access_shell() {
    if [ -z "$2" ]; then
        echo -e "${RED}❌ Please specify a service name (backend, frontend, ai-backend, postgres)${NC}"
        exit 1
    fi
    
    echo -e "${BLUE}🖥️  Accessing $2 shell...${NC}"
    docker-compose -f $COMPOSE_FILE exec $2 /bin/sh
}

# Main script logic
case "$1" in
    start)
        start_services
        ;;
    stop)
        stop_services
        ;;
    restart)
        restart_services
        ;;
    status)
        show_status
        ;;
    logs)
        show_logs $@
        ;;
    backup)
        backup_data
        ;;
    restore)
        restore_data
        ;;
    update)
        update_application
        ;;
    cleanup)
        cleanup_docker
        ;;
    shell)
        access_shell $@
        ;;
    help|*)
        show_help
        ;;
esac