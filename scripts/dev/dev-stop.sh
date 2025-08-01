#!/bin/bash

# 2d Chair Development Environment Stop Script
# This script stops the Docker development environment

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Project root directory
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
COMPOSE_FILE="$PROJECT_ROOT/docker-compose.development.yml"

echo -e "${BLUE}🛑 2d Chair Development Environment Stop${NC}"
echo -e "${BLUE}=======================================${NC}"

# Check if docker-compose file exists
if [ ! -f "$COMPOSE_FILE" ]; then
    echo -e "${RED}❌ Docker Compose file not found: $COMPOSE_FILE${NC}"
    exit 1
fi

cd "$PROJECT_ROOT"

# Parse command line arguments
REMOVE_VOLUMES=false
REMOVE_IMAGES=false
SHOW_HELP=false

while [[ $# -gt 0 ]]; do
    case $1 in
        -v|--volumes)
            REMOVE_VOLUMES=true
            shift
            ;;
        -i|--images)
            REMOVE_IMAGES=true
            shift
            ;;
        -h|--help)
            SHOW_HELP=true
            shift
            ;;
        *)
            echo -e "${RED}Unknown option: $1${NC}"
            SHOW_HELP=true
            shift
            ;;
    esac
done

if [ "$SHOW_HELP" = true ]; then
    echo -e "\n${BLUE}Usage: $0 [OPTIONS]${NC}"
    echo -e "\n${BLUE}Options:${NC}"
    echo -e "  -v, --volumes    Remove volumes (⚠️  This will delete all data!)"
    echo -e "  -i, --images     Remove development images"
    echo -e "  -h, --help       Show this help message"
    echo -e "\n${YELLOW}Examples:${NC}"
    echo -e "  $0                    # Stop services only"
    echo -e "  $0 --volumes          # Stop services and remove volumes"
    echo -e "  $0 --images           # Stop services and remove images"
    echo -e "  $0 --volumes --images # Stop services, remove volumes and images"
    exit 0
fi

# Stop services
echo -e "${YELLOW}🛑 Stopping development services...${NC}"
docker-compose -f "$COMPOSE_FILE" down

if [ "$REMOVE_VOLUMES" = true ]; then
    echo -e "${RED}⚠️  Removing volumes (this will delete all data)...${NC}"
    read -p "Are you sure? This will delete all database data and uploads. Type 'yes' to confirm: " -r
    if [[ $REPLY == "yes" ]]; then
        docker-compose -f "$COMPOSE_FILE" down -v
        echo -e "${GREEN}✅ Volumes removed${NC}"
    else
        echo -e "${YELLOW}Volume removal cancelled${NC}"
    fi
fi

if [ "$REMOVE_IMAGES" = true ]; then
    echo -e "${YELLOW}🗑️  Removing development images...${NC}"
    
    # Get image names from compose file
    images=$(docker-compose -f "$COMPOSE_FILE" images -q)
    
    if [ -n "$images" ]; then
        echo "$images" | xargs docker rmi -f 2>/dev/null || true
        echo -e "${GREEN}✅ Development images removed${NC}"
    else
        echo -e "${YELLOW}No images to remove${NC}"
    fi
fi

# Clean up any orphaned containers
echo -e "${YELLOW}🧹 Cleaning up orphaned containers...${NC}"
docker container prune -f >/dev/null 2>&1 || true

# Show final status
echo -e "\n${GREEN}✅ Development environment stopped${NC}"

# Show remaining containers if any
running_containers=$(docker-compose -f "$COMPOSE_FILE" ps -q)
if [ -n "$running_containers" ]; then
    echo -e "\n${YELLOW}⚠️  Some containers are still running:${NC}"
    docker-compose -f "$COMPOSE_FILE" ps
else
    echo -e "${GREEN}All containers stopped successfully${NC}"
fi

echo -e "\n${BLUE}💡 To start again: ./scripts/dev/dev-start.sh${NC}"