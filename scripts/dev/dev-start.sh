#!/bin/bash

# 2d Chair Development Environment Startup Script
# This script starts the complete Docker development environment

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

echo -e "${BLUE}🔧 2d Chair Development Environment${NC}"
echo -e "${BLUE}====================================${NC}"

# Check if Docker is running
if ! docker info >/dev/null 2>&1; then
    echo -e "${RED}❌ Docker is not running. Please start Docker and try again.${NC}"
    exit 1
fi

# Check if docker-compose file exists
if [ ! -f "$COMPOSE_FILE" ]; then
    echo -e "${RED}❌ Docker Compose file not found: $COMPOSE_FILE${NC}"
    exit 1
fi

echo -e "${YELLOW}📋 Checking prerequisites...${NC}"

# Create required directories
echo -e "${BLUE}📁 Creating required directories...${NC}"
mkdir -p "$PROJECT_ROOT/data/embeddings"
mkdir -p "$PROJECT_ROOT/data/documents"
mkdir -p "$PROJECT_ROOT/backend/uploads"
mkdir -p "$PROJECT_ROOT/backend/logs"
mkdir -p "$PROJECT_ROOT/ai-backend/data/embeddings"
mkdir -p "$PROJECT_ROOT/ai-backend/logs"
mkdir -p "$PROJECT_ROOT/api-bridge/logs"

# Set proper permissions
echo -e "${BLUE}🔒 Setting directory permissions...${NC}"
chmod -R 755 "$PROJECT_ROOT/data"
chmod -R 755 "$PROJECT_ROOT/backend/uploads"
chmod -R 755 "$PROJECT_ROOT/backend/logs"
chmod -R 755 "$PROJECT_ROOT/ai-backend/logs"
chmod -R 755 "$PROJECT_ROOT/api-bridge/logs"

# Build and start services
echo -e "${YELLOW}🏗️  Building and starting development services...${NC}"
cd "$PROJECT_ROOT"

# Pull base images first
echo -e "${BLUE}📥 Pulling base images...${NC}"
docker-compose -f "$COMPOSE_FILE" pull

# Build development images
echo -e "${BLUE}🔨 Building development images...${NC}"
docker-compose -f "$COMPOSE_FILE" build

# Start all services
echo -e "${BLUE}🚀 Starting all services...${NC}"
docker-compose -f "$COMPOSE_FILE" up -d

# Wait for services to be healthy
echo -e "${YELLOW}⏳ Waiting for services to be ready...${NC}"
sleep 10

# Check service health
echo -e "${BLUE}🏥 Checking service health...${NC}"

services=("database" "redis" "chromadb" "backend" "ai-backend" "api-bridge" "frontend" "nginx")
healthy_services=()
unhealthy_services=()

for service in "${services[@]}"; do
    if docker-compose -f "$COMPOSE_FILE" ps "$service" | grep -q "Up"; then
        healthy_services+=("$service")
        echo -e "${GREEN}✅ $service: Running${NC}"
    else
        unhealthy_services+=("$service")
        echo -e "${RED}❌ $service: Not running${NC}"
    fi
done

# Display connection information
echo -e "\n${GREEN}🎉 Development Environment Started!${NC}"
echo -e "${GREEN}===================================${NC}\n"

echo -e "${BLUE}📍 Service URLs:${NC}"
echo -e "   Frontend:     http://localhost:3000"
echo -e "   Backend API:  http://localhost:3001"
echo -e "   AI Backend:   http://localhost:5000"
echo -e "   API Bridge:   http://localhost:3002"
echo -e "   Nginx Proxy:  http://localhost:8080"
echo -e "   ChromaDB:     http://localhost:8001"
echo -e "   Ollama:       http://localhost:11434"

echo -e "\n${BLUE}💾 Database Services:${NC}"
echo -e "   PostgreSQL:   localhost:5432"
echo -e "   Redis:        localhost:6379"

echo -e "\n${BLUE}🛠️  Development Tools:${NC}"
echo -e "   DevTools:     docker-compose -f $COMPOSE_FILE exec devtools bash"
echo -e "   Test Runner:  docker-compose -f $COMPOSE_FILE exec test-runner npm test"

echo -e "\n${BLUE}📝 Useful Commands:${NC}"
echo -e "   View logs:    docker-compose -f $COMPOSE_FILE logs -f [service]"
echo -e "   Stop all:     docker-compose -f $COMPOSE_FILE down"
echo -e "   Restart:      docker-compose -f $COMPOSE_FILE restart [service]"
echo -e "   Shell access: docker-compose -f $COMPOSE_FILE exec [service] bash"

if [ ${#unhealthy_services[@]} -gt 0 ]; then
    echo -e "\n${YELLOW}⚠️  Some services failed to start:${NC}"
    for service in "${unhealthy_services[@]}"; do
        echo -e "${RED}   - $service${NC}"
    done
    echo -e "\n${YELLOW}Check logs with: docker-compose -f $COMPOSE_FILE logs [service]${NC}"
fi

echo -e "\n${GREEN}✨ Ready for development!${NC}"