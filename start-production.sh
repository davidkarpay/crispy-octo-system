#!/bin/bash

# Start 2d Chair + ChairVPN Production Environment
echo "🚀 Starting 2d Chair + ChairVPN Production Environment..."

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker and try again."
    exit 1
fi

# Check if environment file exists
if [ ! -f .env.docker ]; then
    echo "❌ .env.docker not found. Please create it from the template."
    exit 1
fi

# Validate required environment variables
echo "🔍 Validating environment configuration..."
required_vars=("OPENAI_API_KEY" "JWT_SECRET" "SHARING_ENCRYPTION_KEY")
for var in "${required_vars[@]}"; do
    if ! grep -q "^${var}=" .env.docker || grep -q "^${var}=demo-" .env.docker; then
        echo "⚠️  Please set ${var} in .env.docker"
    fi
done

# Create required directories
echo "📁 Creating required directories..."
mkdir -p data/embeddings data/documents uploads logs backup

# Build and start production services
echo "🔨 Building and starting production services..."
docker-compose -f docker-compose.full.yml up --build -d

# Wait for services to be healthy
echo "⏳ Waiting for services to be ready..."
sleep 30

# Check service status
echo "📊 Service Status:"
docker-compose -f docker-compose.full.yml ps

# Run health checks
echo "🏥 Running health checks..."
services=("frontend:3000" "backend:3001/health" "ai-backend:5000/health")
for service in "${services[@]}"; do
    name=$(echo $service | cut -d: -f1)
    endpoint=$(echo $service | cut -d: -f2)
    
    if curl -f -s "http://localhost:${endpoint}" > /dev/null; then
        echo "   ✅ ${name} is healthy"
    else
        echo "   ❌ ${name} is not responding"
    fi
done

# Show access URLs
echo ""
echo "🎉 Production environment is ready!"
echo ""
echo "📋 Access URLs:"
echo "   • Frontend (2d Chair):    http://localhost:3000"
echo "   • Backend API:            http://localhost:3001"
echo "   • AI Backend:             http://localhost:5000"
echo "   • VPN API:                http://localhost:4000"
echo "   • VPN Server:             udp://localhost:1194"
echo "   • Consul (Discovery):     http://localhost:8500"
echo "   • Prometheus:             http://localhost:9090"
echo "   • Grafana:                http://localhost:3002"
echo ""
echo "👤 Default Login:"
echo "   • Application: admin@example.com / password123"
echo "   • Grafana:     admin / admin123"
echo ""
echo "📊 Key Features Available:"
echo "   • 🤖 AI-powered CSV bulk import with smart field mapping"
echo "   • 📅 Automatic hearing tracking and duplicate prevention"
echo "   • 🔒 Secure VPN integration with client certificate management"
echo "   • 🌐 External access ready (configure router/firewall as needed)"
echo ""
echo "🔧 Management Commands:"
echo "   • Stop:     docker-compose -f docker-compose.full.yml down"
echo "   • Logs:     docker-compose -f docker-compose.full.yml logs -f [service]"
echo "   • Backup:   docker-compose -f docker-compose.full.yml exec backup /app/backup.sh"
echo ""
echo "📚 Documentation:"
echo "   • Docker Guide:     ./DOCKER_README.md"
echo "   • CSV Import Guide: ./CSV_IMPORT_GUIDE.md"
echo "   • Main README:      ./README.md"
echo ""