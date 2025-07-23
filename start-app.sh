#!/bin/bash

echo "🚀 Starting Second Chair Case Management System..."

# Set environment variables
export DATABASE_URL="postgresql://secondchair:secondchair123@localhost:5432/secondchair"
export JWT_SECRET="second-chair-jwt-secret-key"
export NODE_ENV="development"
export PORT="3001"
export VITE_API_URL="http://localhost:3001"

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
NC='\033[0m' # No Color

echo "📊 Checking prerequisites..."

# Check if PostgreSQL container is running
if docker ps | grep -q "secondchair-postgres"; then
    echo -e "${GREEN}✅ PostgreSQL database is running${NC}"
else
    echo -e "${BLUE}🔄 Starting PostgreSQL database...${NC}"
    docker run -d --name secondchair-postgres \
        -e POSTGRES_DB=secondchair \
        -e POSTGRES_USER=secondchair \
        -e POSTGRES_PASSWORD=secondchair123 \
        -p 5432:5432 postgres:15
    
    echo "⏳ Waiting for database to be ready..."
    sleep 10
fi

# Check if Node.js dependencies are installed
if [ ! -d "backend/node_modules" ]; then
    echo -e "${BLUE}📦 Installing backend dependencies...${NC}"
    cd backend && npm install && cd ..
fi

if [ ! -d "frontend/node_modules" ]; then
    echo -e "${BLUE}📦 Installing frontend dependencies...${NC}"
    cd frontend && npm install && cd ..
fi

echo -e "${GREEN}🎯 Starting Second Chair Case Management System${NC}"
echo ""
echo "🔗 Access URLs:"
echo "   📱 Frontend:  http://localhost:3000"
echo "   🔌 Backend:   http://localhost:3001"  
echo "   🗄️  Database:  postgresql://localhost:5432/secondchair"
echo ""
echo "📋 Default Login Credentials:"
echo "   📧 Email:     test.attorney@example.com"
echo "   🔑 Password:  TestPassword123!"
echo ""
echo -e "${BLUE}Press Ctrl+C to stop all services${NC}"
echo ""

# Start backend in background
echo "🔧 Starting backend API server..."
cd backend
npm start &
BACKEND_PID=$!
cd ..

# Give backend time to start
sleep 5

# Start frontend in background  
echo "🎨 Starting frontend development server..."
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

# Function to cleanup processes on exit
cleanup() {
    echo ""
    echo -e "${RED}🛑 Shutting down Second Chair...${NC}"
    kill $BACKEND_PID 2>/dev/null
    kill $FRONTEND_PID 2>/dev/null
    echo -e "${GREEN}✅ All services stopped${NC}"
    exit 0
}

# Trap Ctrl+C
trap cleanup INT

# Keep script running
echo -e "${GREEN}✅ Second Chair is now running!${NC}"
echo "View the logs below, or press Ctrl+C to stop:"
echo ""

# Wait for processes to finish
wait