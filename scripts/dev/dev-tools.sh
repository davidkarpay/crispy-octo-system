#!/bin/bash

# 2d Chair Development Tools Script
# Provides common development utilities and shortcuts

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Project root directory
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.development.yml"

show_help() {
    echo -e "${BLUE}🛠️  2d Chair Development Tools${NC}"
    echo -e "${BLUE}=============================${NC}\n"
    
    echo -e "${YELLOW}USAGE:${NC}"
    echo -e "  dev-tools <command> [options]\n"
    
    echo -e "${YELLOW}COMMANDS:${NC}"
    echo -e "  ${GREEN}status${NC}           Show status of all services"
    echo -e "  ${GREEN}logs${NC} [service]   Show logs for service (or all services)"
    echo -e "  ${GREEN}shell${NC} <service>  Open shell in service container"
    echo -e "  ${GREEN}restart${NC} [service] Restart service (or all services)"
    echo -e "  ${GREEN}rebuild${NC} [service] Rebuild and restart service"
    echo -e "  ${GREEN}test${NC} [suite]     Run tests (frontend, backend, ai, or all)"
    echo -e "  ${GREEN}lint${NC}            Run linting on all services"
    echo -e "  ${GREEN}format${NC}          Format code in all services"
    echo -e "  ${GREEN}db${NC}              Database utilities"
    echo -e "  ${GREEN}clean${NC}           Clean up Docker resources"
    echo -e "  ${GREEN}health${NC}          Perform health checks"
    echo -e "  ${GREEN}monitor${NC}         Monitor service resource usage"
    echo -e "  ${GREEN}backup${NC}          Backup development data"
    echo -e "  ${GREEN}restore${NC}         Restore development data"
    echo -e "  ${GREEN}help${NC}            Show this help message\n"
    
    echo -e "${YELLOW}EXAMPLES:${NC}"
    echo -e "  dev-tools status"
    echo -e "  dev-tools logs backend"
    echo -e "  dev-tools shell frontend"
    echo -e "  dev-tools restart ai-backend"
    echo -e "  dev-tools test frontend"
    echo -e "  dev-tools db migrate"
}

check_compose_file() {
    if [ ! -f "$COMPOSE_FILE" ]; then
        echo -e "${RED}❌ Docker Compose file not found: $COMPOSE_FILE${NC}"
        exit 1
    fi
}

show_status() {
    echo -e "${BLUE}📊 Service Status${NC}"
    echo -e "${BLUE}================${NC}\n"
    
    cd "$PROJECT_ROOT"
    docker-compose -f "$COMPOSE_FILE" ps
    
    echo -e "\n${BLUE}💻 Resource Usage${NC}"
    docker stats --no-stream --format "table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}" $(docker-compose -f "$COMPOSE_FILE" ps -q) 2>/dev/null || echo "No containers running"
}

show_logs() {
    local service=$1
    cd "$PROJECT_ROOT"
    
    if [ -z "$service" ]; then
        echo -e "${BLUE}📋 Showing logs for all services${NC}"
        docker-compose -f "$COMPOSE_FILE" logs -f --tail=100
    else
        echo -e "${BLUE}📋 Showing logs for: $service${NC}"
        docker-compose -f "$COMPOSE_FILE" logs -f --tail=100 "$service"
    fi
}

open_shell() {
    local service=$1
    
    if [ -z "$service" ]; then
        echo -e "${RED}❌ Please specify a service name${NC}"
        echo -e "${YELLOW}Available services: frontend, backend, ai-backend, api-bridge, devtools${NC}"
        exit 1
    fi
    
    cd "$PROJECT_ROOT"
    echo -e "${BLUE}🐚 Opening shell in: $service${NC}"
    
    # Try bash first, then sh
    docker-compose -f "$COMPOSE_FILE" exec "$service" bash 2>/dev/null || \
    docker-compose -f "$COMPOSE_FILE" exec "$service" sh
}

restart_service() {
    local service=$1
    cd "$PROJECT_ROOT"
    
    if [ -z "$service" ]; then
        echo -e "${BLUE}🔄 Restarting all services${NC}"
        docker-compose -f "$COMPOSE_FILE" restart
    else
        echo -e "${BLUE}🔄 Restarting: $service${NC}"
        docker-compose -f "$COMPOSE_FILE" restart "$service"
    fi
}

rebuild_service() {
    local service=$1
    cd "$PROJECT_ROOT"
    
    if [ -z "$service" ]; then
        echo -e "${BLUE}🏗️  Rebuilding all services${NC}"
        docker-compose -f "$COMPOSE_FILE" up -d --build
    else
        echo -e "${BLUE}🏗️  Rebuilding: $service${NC}"
        docker-compose -f "$COMPOSE_FILE" up -d --build "$service"
    fi
}

run_tests() {
    local suite=$1
    cd "$PROJECT_ROOT"
    
    case "$suite" in
        "frontend"|"")
            echo -e "${BLUE}🧪 Running frontend tests${NC}"
            docker-compose -f "$COMPOSE_FILE" exec frontend npm test
            ;;
        "backend")
            echo -e "${BLUE}🧪 Running backend tests${NC}"
            docker-compose -f "$COMPOSE_FILE" exec backend npm test
            ;;
        "ai")
            echo -e "${BLUE}🧪 Running AI backend tests${NC}"
            docker-compose -f "$COMPOSE_FILE" exec ai-backend python -m pytest
            ;;
        "all")
            echo -e "${BLUE}🧪 Running all tests${NC}"
            docker-compose -f "$COMPOSE_FILE" exec frontend npm test &
            docker-compose -f "$COMPOSE_FILE" exec backend npm test &
            docker-compose -f "$COMPOSE_FILE" exec ai-backend python -m pytest &
            wait
            ;;
        *)
            echo -e "${RED}❌ Unknown test suite: $suite${NC}"
            echo -e "${YELLOW}Available suites: frontend, backend, ai, all${NC}"
            exit 1
            ;;
    esac
}

run_lint() {
    echo -e "${BLUE}🔍 Running linting${NC}"
    cd "$PROJECT_ROOT"
    
    echo -e "${CYAN}Frontend linting...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec frontend npm run lint || true
    
    echo -e "${CYAN}Backend linting...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec backend npm run lint || true
    
    echo -e "${CYAN}AI backend linting...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec ai-backend flake8 src/ || true
}

format_code() {
    echo -e "${BLUE}✨ Formatting code${NC}"
    cd "$PROJECT_ROOT"
    
    echo -e "${CYAN}Frontend formatting...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec frontend npm run format || true
    
    echo -e "${CYAN}Backend formatting...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec backend npm run format || true
    
    echo -e "${CYAN}AI backend formatting...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec ai-backend black src/ || true
}

database_utils() {
    local action=$1
    cd "$PROJECT_ROOT"
    
    case "$action" in
        "migrate"|"")
            echo -e "${BLUE}🗄️  Running database migrations${NC}"
            docker-compose -f "$COMPOSE_FILE" exec backend npm run migrate
            ;;
        "seed")
            echo -e "${BLUE}🌱 Seeding database${NC}"
            docker-compose -f "$COMPOSE_FILE" exec backend npm run seed
            ;;
        "reset")
            echo -e "${RED}⚠️  Resetting database${NC}"
            read -p "Are you sure? This will delete all data. Type 'yes' to confirm: " -r
            if [[ $REPLY == "yes" ]]; then
                docker-compose -f "$COMPOSE_FILE" exec backend npm run db:reset
            else
                echo -e "${YELLOW}Database reset cancelled${NC}"
            fi
            ;;
        "shell")
            echo -e "${BLUE}🐚 Opening database shell${NC}"
            docker-compose -f "$COMPOSE_FILE" exec database psql -U postgres -d postgres
            ;;
        *)
            echo -e "${YELLOW}Database utilities:${NC}"
            echo -e "  migrate  - Run migrations"
            echo -e "  seed     - Seed database"
            echo -e "  reset    - Reset database"
            echo -e "  shell    - Open database shell"
            ;;
    esac
}

clean_docker() {
    echo -e "${BLUE}🧹 Cleaning Docker resources${NC}"
    
    echo -e "${CYAN}Removing stopped containers...${NC}"
    docker container prune -f
    
    echo -e "${CYAN}Removing unused images...${NC}"
    docker image prune -f
    
    echo -e "${CYAN}Removing unused networks...${NC}"
    docker network prune -f
    
    echo -e "${CYAN}Removing unused volumes...${NC}"
    docker volume prune -f
    
    echo -e "${GREEN}✅ Docker cleanup complete${NC}"
}

health_check() {
    echo -e "${BLUE}🏥 Health Check${NC}"
    echo -e "${BLUE}==============${NC}\n"
    
    cd "$PROJECT_ROOT"
    
    services=("database" "redis" "chromadb" "backend" "ai-backend" "api-bridge" "frontend" "nginx")
    
    for service in "${services[@]}"; do
        if docker-compose -f "$COMPOSE_FILE" ps "$service" | grep -q "Up"; then
            echo -e "${GREEN}✅ $service: Running${NC}"
            
            # Additional health checks
            case "$service" in
                "backend")
                    curl -s http://localhost:3001/health >/dev/null 2>&1 && echo -e "   ${GREEN}HTTP: OK${NC}" || echo -e "   ${RED}HTTP: Failed${NC}"
                    ;;
                "ai-backend")
                    curl -s http://localhost:5000/health >/dev/null 2>&1 && echo -e "   ${GREEN}HTTP: OK${NC}" || echo -e "   ${RED}HTTP: Failed${NC}"
                    ;;
                "frontend")
                    curl -s http://localhost:3000 >/dev/null 2>&1 && echo -e "   ${GREEN}HTTP: OK${NC}" || echo -e "   ${RED}HTTP: Failed${NC}"
                    ;;
            esac
        else
            echo -e "${RED}❌ $service: Not running${NC}"
        fi
    done
}

monitor_services() {
    echo -e "${BLUE}📊 Service Monitor${NC}"
    echo -e "${BLUE}=================${NC}\n"
    
    cd "$PROJECT_ROOT"
    
    # Real-time monitoring
    watch -n 2 "docker stats --no-stream --format 'table {{.Name}}\t{{.CPUPerc}}\t{{.MemUsage}}\t{{.NetIO}}\t{{.BlockIO}}' \$(docker-compose -f $COMPOSE_FILE ps -q) 2>/dev/null || echo 'No containers running'"
}

backup_data() {
    echo -e "${BLUE}💾 Backing up development data${NC}"
    
    local backup_dir="$PROJECT_ROOT/backups/$(date +%Y%m%d_%H%M%S)"
    mkdir -p "$backup_dir"
    
    cd "$PROJECT_ROOT"
    
    # Backup database
    echo -e "${CYAN}Backing up database...${NC}"
    docker-compose -f "$COMPOSE_FILE" exec -T database pg_dump -U postgres postgres > "$backup_dir/database.sql"
    
    # Backup uploads
    echo -e "${CYAN}Backing up uploads...${NC}"
    docker cp "$(docker-compose -f "$COMPOSE_FILE" ps -q backend):/app/uploads" "$backup_dir/uploads" 2>/dev/null || true
    
    # Backup embeddings
    echo -e "${CYAN}Backing up embeddings...${NC}"
    docker cp "$(docker-compose -f "$COMPOSE_FILE" ps -q ai-backend):/app/data" "$backup_dir/ai-data" 2>/dev/null || true
    
    echo -e "${GREEN}✅ Backup created: $backup_dir${NC}"
}

restore_data() {
    echo -e "${BLUE}📥 Restoring development data${NC}"
    
    # List available backups
    if [ -d "$PROJECT_ROOT/backups" ]; then
        echo -e "${CYAN}Available backups:${NC}"
        ls -la "$PROJECT_ROOT/backups/"
        echo
        read -p "Enter backup directory name: " backup_name
        
        local backup_dir="$PROJECT_ROOT/backups/$backup_name"
        
        if [ -d "$backup_dir" ]; then
            cd "$PROJECT_ROOT"
            
            # Restore database
            if [ -f "$backup_dir/database.sql" ]; then
                echo -e "${CYAN}Restoring database...${NC}"
                docker-compose -f "$COMPOSE_FILE" exec -T database psql -U postgres postgres < "$backup_dir/database.sql"
            fi
            
            echo -e "${GREEN}✅ Restore complete${NC}"
        else
            echo -e "${RED}❌ Backup directory not found: $backup_dir${NC}"
        fi
    else
        echo -e "${YELLOW}No backups found${NC}"
    fi
}

# Main command processing
case "$1" in
    "status")
        check_compose_file
        show_status
        ;;
    "logs")
        check_compose_file
        show_logs "$2"
        ;;
    "shell")
        check_compose_file
        open_shell "$2"
        ;;
    "restart")
        check_compose_file
        restart_service "$2"
        ;;
    "rebuild")
        check_compose_file
        rebuild_service "$2"
        ;;
    "test")
        check_compose_file
        run_tests "$2"
        ;;
    "lint")
        check_compose_file
        run_lint
        ;;
    "format")
        check_compose_file
        format_code
        ;;
    "db")
        check_compose_file
        database_utils "$2"
        ;;
    "clean")
        clean_docker
        ;;
    "health")
        check_compose_file
        health_check
        ;;
    "monitor")
        check_compose_file
        monitor_services
        ;;
    "backup")
        check_compose_file
        backup_data
        ;;
    "restore")
        check_compose_file
        restore_data
        ;;
    "help"|"")
        show_help
        ;;
    *)
        echo -e "${RED}❌ Unknown command: $1${NC}"
        show_help
        exit 1
        ;;
esac