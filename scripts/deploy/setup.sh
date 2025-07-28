#!/bin/bash
# 2d Chair Single-User Deployment Setup Script

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Functions
print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${YELLOW}→ $1${NC}"
}

# Check prerequisites
check_prerequisites() {
    print_info "Checking prerequisites..."
    
    # Check Docker
    if ! command -v docker &> /dev/null; then
        print_error "Docker is not installed. Please install Docker first."
        exit 1
    fi
    print_success "Docker found"
    
    # Check Docker Compose
    if ! command -v docker-compose &> /dev/null && ! docker compose version &> /dev/null; then
        print_error "Docker Compose is not installed. Please install Docker Compose first."
        exit 1
    fi
    print_success "Docker Compose found"
    
    # Check available memory
    if [[ "$OSTYPE" == "darwin"* ]]; then
        TOTAL_MEM=$(sysctl hw.memsize | awk '{print $2/1024/1024/1024}')
    else
        TOTAL_MEM=$(free -g | awk '/^Mem:/{print $2}')
    fi
    
    if (( $(echo "$TOTAL_MEM < 16" | bc -l) )); then
        print_error "Warning: Less than 16GB RAM detected. Performance may be impacted."
        read -p "Continue anyway? (y/N) " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            exit 1
        fi
    else
        print_success "Sufficient memory detected: ${TOTAL_MEM}GB"
    fi
}

# Setup environment
setup_environment() {
    print_info "Setting up environment..."
    
    # Create .env file if it doesn't exist
    if [ ! -f .env ]; then
        cp .env.example .env
        print_success "Created .env file from template"
        
        # Generate secure keys
        print_info "Generating secure keys..."
        JWT_SECRET=$(openssl rand -hex 32)
        MCP_AUTH_TOKEN=$(openssl rand -hex 32)
        BACKUP_ENCRYPTION_KEY=$(openssl rand -hex 32)
        SHARING_ENCRYPTION_KEY=$(openssl rand -hex 32)
        DB_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-25)
        REDIS_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-25)
        
        # Update .env file with generated keys
        if [[ "$OSTYPE" == "darwin"* ]]; then
            # macOS
            sed -i '' "s/your_secure_db_password/${DB_PASSWORD}/g" .env
            sed -i '' "s/your_jwt_secret_key_256_bits_minimum/${JWT_SECRET}/g" .env
            sed -i '' "s/your_mcp_auth_token_here/${MCP_AUTH_TOKEN}/g" .env
            sed -i '' "s/your_backup_encryption_key_here/${BACKUP_ENCRYPTION_KEY}/g" .env
            sed -i '' "s/your_sharing_encryption_key_here/${SHARING_ENCRYPTION_KEY}/g" .env
            sed -i '' "s/your_redis_password_here/${REDIS_PASSWORD}/g" .env
            sed -i '' "s/your-webui-secret-key-change-in-production/${JWT_SECRET}/g" .env
        else
            # Linux
            sed -i "s/your_secure_db_password/${DB_PASSWORD}/g" .env
            sed -i "s/your_jwt_secret_key_256_bits_minimum/${JWT_SECRET}/g" .env
            sed -i "s/your_mcp_auth_token_here/${MCP_AUTH_TOKEN}/g" .env
            sed -i "s/your_backup_encryption_key_here/${BACKUP_ENCRYPTION_KEY}/g" .env
            sed -i "s/your_sharing_encryption_key_here/${SHARING_ENCRYPTION_KEY}/g" .env
            sed -i "s/your_redis_password_here/${REDIS_PASSWORD}/g" .env
            sed -i "s/your-webui-secret-key-change-in-production/${JWT_SECRET}/g" .env
        fi
        
        print_success "Generated secure keys"
    else
        print_info ".env file already exists, skipping creation"
    fi
    
    # Create necessary directories
    mkdir -p data/{documents,transcripts,embeddings,models} logs/{backend,ai,nginx} backups nginx/ssl
    print_success "Created data and log directories"
}

# Setup attorney information
setup_attorney() {
    print_info "Setting up attorney information..."
    
    read -p "Enter attorney bar number: " BAR_NUMBER
    read -p "Enter attorney ID (e.g., john-doe): " ATTORNEY_ID
    read -p "Enter practice name: " PRACTICE_NAME
    
    if [[ "$OSTYPE" == "darwin"* ]]; then
        sed -i '' "s/ATTORNEY_BAR_NUMBER=.*/ATTORNEY_BAR_NUMBER=${BAR_NUMBER}/g" .env
        sed -i '' "s/ATTORNEY_ID=.*/ATTORNEY_ID=${ATTORNEY_ID}/g" .env
        sed -i '' "s/PRACTICE_NAME=.*/PRACTICE_NAME=\"${PRACTICE_NAME}\"/g" .env
    else
        sed -i "s/ATTORNEY_BAR_NUMBER=.*/ATTORNEY_BAR_NUMBER=${BAR_NUMBER}/g" .env
        sed -i "s/ATTORNEY_ID=.*/ATTORNEY_ID=${ATTORNEY_ID}/g" .env
        sed -i "s/PRACTICE_NAME=.*/PRACTICE_NAME=\"${PRACTICE_NAME}\"/g" .env
    fi
    
    print_success "Attorney information configured"
}

# Pull and setup Ollama models
setup_ollama() {
    print_info "Setting up Ollama models..."
    
    # Start Ollama service first
    docker-compose -f docker-compose.production.yml up -d ollama
    
    # Wait for Ollama to be ready
    print_info "Waiting for Ollama to start..."
    sleep 10
    
    # Pull models
    print_info "Pulling Mistral model (this may take a while)..."
    docker-compose -f docker-compose.production.yml exec ollama ollama pull mistral
    print_success "Mistral model downloaded"
    
    print_info "Pulling embedding model..."
    docker-compose -f docker-compose.production.yml exec ollama ollama pull nomic-embed-text
    print_success "Embedding model downloaded"
}

# Initialize database
init_database() {
    print_info "Initializing database..."
    
    # Start only postgres first
    docker-compose -f docker-compose.production.yml up -d postgres
    
    # Wait for postgres to be ready
    print_info "Waiting for PostgreSQL to be ready..."
    sleep 10
    
    # Run migrations if they exist
    if [ -d "backend/migrations" ]; then
        print_info "Running database migrations..."
        docker-compose -f docker-compose.production.yml exec postgres psql -U casemanager -d casemanagement -f /docker-entrypoint-initdb.d/001_initial_schema.sql
        print_success "Database initialized"
    fi
}

# Create nginx configuration
create_nginx_config() {
    print_info "Creating nginx configuration..."
    
    cat > nginx/nginx.conf << 'EOF'
events {
    worker_connections 1024;
}

http {
    upstream frontend {
        server frontend:80;
    }
    
    upstream backend {
        server backend:3001;
    }
    
    upstream ai_backend {
        server ai-backend:8000;
    }
    
    server {
        listen 80;
        server_name localhost;
        
        # Frontend
        location / {
            proxy_pass http://frontend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        }
        
        # Backend API
        location /api {
            proxy_pass http://backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        }
        
        # AI Backend API
        location /ai {
            proxy_pass http://ai_backend;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        }
    }
}
EOF
    
    print_success "Nginx configuration created"
}

# Start services
start_services() {
    print_info "Starting all services..."
    
    docker-compose -f docker-compose.production.yml up -d
    
    print_info "Waiting for services to be ready..."
    sleep 20
    
    # Check service health
    print_info "Checking service health..."
    
    SERVICES=("frontend:3000" "backend:3001" "ai-backend:8000" "postgres:5432" "ollama:11434")
    
    for service in "${SERVICES[@]}"; do
        IFS=':' read -r name port <<< "$service"
        if curl -f -s "http://localhost:$port" > /dev/null 2>&1 || nc -z localhost $port 2>/dev/null; then
            print_success "$name is running on port $port"
        else
            print_error "$name may not be running properly on port $port"
        fi
    done
}

# Main setup flow
main() {
    echo "======================================"
    echo "   2d Chair Deployment Setup"
    echo "======================================"
    echo
    
    check_prerequisites
    setup_environment
    setup_attorney
    create_nginx_config
    init_database
    setup_ollama
    start_services
    
    echo
    echo "======================================"
    echo "   Setup Complete!"
    echo "======================================"
    echo
    print_success "2d Chair is now running!"
    echo
    echo "Access the application at:"
    echo "  → Frontend: http://localhost:3000"
    echo "  → Backend API: http://localhost:3001"
    echo "  → AI Backend: http://localhost:8000"
    echo
    echo "Default login:"
    echo "  → Use your attorney bar number to register"
    echo
    echo "Next steps:"
    echo "  1. Access http://localhost:3000 and create your account"
    echo "  2. Configure any external integrations in Settings"
    echo "  3. Review security settings in your .env file"
    echo "  4. Set up automated backups (see scripts/backup/)"
    echo
    print_info "Run 'docker-compose -f docker-compose.production.yml logs -f' to view logs"
}

# Run main function
main