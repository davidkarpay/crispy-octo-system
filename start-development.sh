#!/bin/bash

# Start 2d Chair + ChairVPN Development Environment
echo "🚀 Starting 2d Chair + ChairVPN Development Environment..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if environment file exists
if [ ! -f .env.docker ]; then
    echo "⚠️  .env.docker not found. Creating from template..."
    cp .env.docker.template .env.docker 2>/dev/null || echo "Please create .env.docker file"
fi

# Create required directories
echo "📁 Creating required directories..."
mkdir -p data/embeddings data/documents uploads logs

# Build and start development services
echo "🔨 Building and starting services..."
docker-compose -f docker-compose.dev.yml up --build -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check service status
echo "📊 Service Status:"
docker-compose -f docker-compose.dev.yml ps

# Show logs for any failed services
failed_services=$(docker-compose -f docker-compose.dev.yml ps --services --filter "status=exited")
if [ ! -z "$failed_services" ]; then
    echo "❌ Failed services detected. Showing logs:"
    for service in $failed_services; do
        echo "--- Logs for $service ---"
        docker-compose -f docker-compose.dev.yml logs --tail=20 $service
    done
fi

# Show access URLs
echo ""
echo "🎉 Development environment is ready!"
echo ""
echo "📋 Access URLs:"
echo "   • Frontend (2d Chair):    http://localhost:3000"
echo "   • Backend API:            http://localhost:3001"
echo "   • AI Backend:             http://localhost:5000"
echo "   • Database:               localhost:5432"
echo "   • Redis:                  localhost:6379"
echo ""
echo "👤 Default Login:"
echo "   • Email:    admin@example.com"
echo "   • Password: password123"
echo ""
echo "🔧 Management Commands:"
echo "   • Stop:     docker-compose -f docker-compose.dev.yml down"
echo "   • Logs:     docker-compose -f docker-compose.dev.yml logs -f [service]"
echo "   • Rebuild:  docker-compose -f docker-compose.dev.yml up --build -d"
echo ""
echo "📊 CSV Import Features:"
echo "   • Bulk client/case import with AI field mapping"
echo "   • Automatic hearing creation and duplicate prevention"
echo "   • Download CSV template: http://localhost:3001/api/clients/csv-template"
echo ""
echo "📚 Documentation:"
echo "   • Docker Guide:     ./DOCKER_README.md"
echo "   • CSV Import Guide: ./CSV_IMPORT_GUIDE.md"
echo "   • Main README:      ./README.md"
echo ""
echo "📚 Volume mounts enabled for live development!"