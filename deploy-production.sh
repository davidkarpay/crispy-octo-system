#!/bin/bash

# 2d Chair Production Deployment Script
# Run this script to deploy the application on your laptop

set -e

echo "🚀 Starting 2d Chair Production Deployment..."

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${RED}❌ Docker is not running. Please start Docker and try again.${NC}"
    exit 1
fi

# Check if docker-compose is available
if ! command -v docker-compose &> /dev/null; then
    echo -e "${RED}❌ docker-compose is not installed. Please install Docker Compose.${NC}"
    exit 1
fi

echo -e "${BLUE}📋 Pre-deployment checks...${NC}"

# Create necessary directories
echo -e "${BLUE}📁 Creating data directories...${NC}"
mkdir -p data/documents
mkdir -p data/transcripts
mkdir -p data/embeddings
mkdir -p data/models
mkdir -p logs/backend
mkdir -p logs/ai
mkdir -p logs/nginx
mkdir -p backups

# Check if .env.production exists
if [ ! -f .env.production ]; then
    echo -e "${YELLOW}⚠️  .env.production not found. Creating from template...${NC}"
    cp .env.production .env.production.example
    echo -e "${YELLOW}📝 Please edit .env.production with your settings before continuing.${NC}"
    echo "Press any key to continue..."
    read -n 1
fi

# Build images
echo -e "${BLUE}🔨 Building Docker images...${NC}"
docker-compose -f docker-compose.production.yml build

# Start the database first
echo -e "${BLUE}🗄️  Starting database...${NC}"
docker-compose -f docker-compose.production.yml up -d postgres redis

# Wait for database to be ready
echo -e "${BLUE}⏳ Waiting for database to be ready...${NC}"
timeout 60 bash -c "until docker-compose -f docker-compose.production.yml exec postgres pg_isready -U casemanager -d casemanagement; do sleep 2; done"

# Start AI services
echo -e "${BLUE}🤖 Starting AI services...${NC}"
docker-compose -f docker-compose.production.yml up -d ollama

# Start main application services
echo -e "${BLUE}🚀 Starting application services...${NC}"
docker-compose -f docker-compose.production.yml up -d backend ai-backend frontend

# Start backup service
echo -e "${BLUE}💾 Starting backup service...${NC}"
docker-compose -f docker-compose.production.yml up -d backup

# Show status
echo -e "${GREEN}✅ Deployment complete!${NC}"
echo ""
echo -e "${GREEN}🌐 Access your application at:${NC}"
echo -e "   🖥️  Frontend: ${BLUE}http://localhost:3000${NC}"
echo -e "   🔌 Backend API: ${BLUE}http://localhost:3001${NC}"
echo -e "   🤖 AI Backend: ${BLUE}http://localhost:8000${NC}"
echo -e "   🗄️  Database: ${BLUE}postgresql://localhost:5432/casemanagement${NC}"
echo ""
echo -e "${GREEN}📊 Monitor your services:${NC}"
echo -e "   📈 View logs: ${BLUE}docker-compose -f docker-compose.production.yml logs -f${NC}"
echo -e "   📋 Check status: ${BLUE}docker-compose -f docker-compose.production.yml ps${NC}"
echo ""
echo -e "${GREEN}🔧 Management commands:${NC}"
echo -e "   🛑 Stop all: ${BLUE}docker-compose -f docker-compose.production.yml down${NC}"
echo -e "   🔄 Restart: ${BLUE}docker-compose -f docker-compose.production.yml restart${NC}"
echo -e "   💾 Backup: ${BLUE}./scripts/backup/backup.sh${NC}"
echo ""
echo -e "${YELLOW}📝 Default login credentials:${NC}"
echo -e "   📧 Email: ${BLUE}test.attorney@example.com${NC}"
echo -e "   🔑 Password: ${BLUE}TestPassword123!${NC}"
echo ""
echo -e "${GREEN}🎉 2d Chair is now running in production mode!${NC}"