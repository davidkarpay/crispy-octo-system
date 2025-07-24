#!/bin/bash

# Second Chair - Open WebUI Integration Startup Script
# This script sets up and starts the complete Second Chair system with Open WebUI

set -e

echo "🏛️  Second Chair Case Management System - Open WebUI Setup"
echo "========================================================="

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Function to print colored output
print_status() {
    echo -e "${BLUE}[INFO]${NC} $1"
}

print_success() {
    echo -e "${GREEN}[SUCCESS]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARNING]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if Docker is running
check_docker() {
    print_status "Checking Docker..."
    if ! docker info > /dev/null 2>&1; then
        print_error "Docker is not running. Please start Docker and try again."
        exit 1
    fi
    print_success "Docker is running"
}

# Check if docker-compose is available
check_docker_compose() {
    print_status "Checking Docker Compose..."
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        print_error "Docker Compose is not available. Please install Docker Compose."
        exit 1
    fi
    print_success "Docker Compose is available"
}

# Create environment file if it doesn't exist
setup_environment() {
    print_status "Setting up environment..."
    
    if [ ! -f .env ]; then
        print_warning ".env file not found. Creating from example..."
        cp .env.example .env
        print_warning "Please edit .env file with your configuration before continuing."
        read -p "Press Enter to continue after editing .env file..."
    fi

    if [ ! -f api-bridge/.env ]; then
        print_status "Creating API bridge environment file..."
        cp api-bridge/.env.example api-bridge/.env
    fi

    print_success "Environment files ready"
}

# Pull required Docker images
pull_images() {
    print_status "Pulling required Docker images..."
    docker pull ollama/ollama:latest
    docker pull ghcr.io/open-webui/open-webui:main
    docker pull redis:7-alpine
    print_success "Docker images pulled"
}

# Start Ollama and pull Mistral model
setup_ollama() {
    print_status "Starting Ollama service..."
    docker-compose -f docker-compose.open-webui.yml up -d ollama
    
    print_status "Waiting for Ollama to be ready..."
    sleep 10
    
    print_status "Pulling Mistral model (this may take a while)..."
    docker exec second-chair-ollama ollama pull mistral
    
    # Optional: Pull other models
    read -p "Would you like to pull additional models? (llama2, codellama) [y/N]: " -n 1 -r
    echo
    if [[ $REPLY =~ ^[Yy]$ ]]; then
        print_status "Pulling additional models..."
        docker exec second-chair-ollama ollama pull llama2
        docker exec second-chair-ollama ollama pull codellama
    fi
    
    print_success "Ollama setup complete"
}

# Build and start all services
start_services() {
    print_status "Building and starting all services..."
    
    # Build API bridge
    print_status "Building API bridge..."
    cd api-bridge && npm install && cd ..
    
    # Start all services
    docker-compose -f docker-compose.open-webui.yml up -d
    
    print_success "All services started"
}

# Wait for services to be ready
wait_for_services() {
    print_status "Waiting for services to be ready..."
    
    # Wait for Open WebUI
    while ! curl -f http://localhost:3000/health > /dev/null 2>&1; do
        print_status "Waiting for Open WebUI..."
        sleep 5
    done
    
    # Wait for API Bridge
    while ! curl -f http://localhost:3001/health > /dev/null 2>&1; do
        print_status "Waiting for API Bridge..."
        sleep 5
    done
    
    print_success "All services are ready"
}

# Display access information
show_access_info() {
    echo ""
    echo "🎉 Second Chair system is now running!"
    echo "======================================"
    echo ""
    echo "🖥️  Open WebUI:     http://localhost:3000"
    echo "🔌 API Bridge:     http://localhost:3001"
    echo "🦙 Ollama API:     http://localhost:11434"
    echo ""
    echo "📋 Getting Started:"
    echo "1. Open http://localhost:3000 in your browser"
    echo "2. Create an account in Open WebUI"
    echo "3. Start chatting with Mistral for legal assistance"
    echo ""
    echo "📁 File Uploads:"
    echo "- Upload PDFs, Word docs, and text files"
    echo "- Ask questions about uploaded documents"
    echo "- Get legal analysis and strategy recommendations"
    echo ""
    echo "🔧 Advanced Usage:"
    echo "- Configure your GitHub Pages frontend to use the API Bridge"
    echo "- Set VITE_API_BRIDGE_URL to http://localhost:3001"
    echo "- Use the OpenWebUIService in your React components"
    echo ""
    echo "🛑 To stop all services:"
    echo "   docker-compose -f docker-compose.open-webui.yml down"
    echo ""
    print_success "Setup complete!"
}

# Cleanup function
cleanup() {
    print_status "Stopping services..."
    docker-compose -f docker-compose.open-webui.yml down
    print_success "Services stopped"
}

# Main execution
main() {
    # Handle interrupts
    trap cleanup INT TERM

    check_docker
    check_docker_compose
    setup_environment
    pull_images
    setup_ollama
    start_services
    wait_for_services
    show_access_info
    
    echo ""
    print_status "Press Ctrl+C to stop all services"
    
    # Keep script running
    while true; do
        sleep 30
        # Check if services are still running
        if ! docker-compose -f docker-compose.open-webui.yml ps | grep -q "Up"; then
            print_error "Some services have stopped. Restarting..."
            docker-compose -f docker-compose.open-webui.yml up -d
        fi
    done
}

# Check if we're being sourced or executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi