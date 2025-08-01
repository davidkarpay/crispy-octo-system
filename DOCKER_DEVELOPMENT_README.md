# 2d Chair Docker Development Environment

A comprehensive Docker-based development environment for the 2d Chair legal assistant application.

## 🚀 Quick Start

```bash
# Start the development environment
./scripts/dev/dev-start.sh

# Access the application
# Frontend: http://localhost:3000
# Backend API: http://localhost:3001
# AI Backend: http://localhost:5000
# Nginx Proxy: http://localhost:8080

# Stop the environment
./scripts/dev/dev-stop.sh
```

## 📋 Prerequisites

- Docker 20.10 or later
- Docker Compose 2.0 or later
- At least 8GB RAM available for Docker
- At least 10GB free disk space

## 🏗️ Architecture

The development environment consists of the following services:

### Core Services
- **Frontend** (React + Vite): Port 3000
- **Backend** (Node.js + Express): Port 3001
- **AI Backend** (Python + Flask): Port 5000
- **API Bridge** (Node.js): Port 3002

### Infrastructure Services
- **PostgreSQL**: Port 5432 (Database)
- **Redis**: Port 6379 (Caching)
- **ChromaDB**: Port 8001 (Vector database)
- **Ollama**: Port 11434 (Local LLM hosting)
- **Nginx**: Port 8080 (Reverse proxy)

### Development Services
- **DevTools**: Development utilities container
- **Test Runner**: Automated testing environment

## 🛠️ Development Scripts

### Primary Scripts

```bash
# Start development environment
./scripts/dev/dev-start.sh

# Stop development environment  
./scripts/dev/dev-stop.sh
./scripts/dev/dev-stop.sh --volumes    # Also remove data volumes
./scripts/dev/dev-stop.sh --images     # Also remove images

# Development utilities
./scripts/dev/dev-tools.sh <command>
```

### Development Tools Commands

```bash
# Service management
dev-tools status                    # Show service status
dev-tools restart [service]         # Restart service(s)
dev-tools rebuild [service]         # Rebuild and restart

# Debugging
dev-tools logs [service]            # View logs
dev-tools shell <service>           # Open shell in container
dev-tools health                    # Health check all services
dev-tools monitor                   # Real-time resource monitoring

# Development tasks
dev-tools test [frontend|backend|ai|all]  # Run tests
dev-tools lint                      # Run linting
dev-tools format                    # Format code

# Database operations
dev-tools db migrate                # Run migrations
dev-tools db seed                   # Seed database
dev-tools db reset                  # Reset database
dev-tools db shell                  # Open database shell

# Maintenance
dev-tools clean                     # Clean Docker resources
dev-tools backup                    # Backup development data
dev-tools restore                   # Restore from backup
```

## 🔧 Service Configuration

### Environment Variables

Each service uses environment-specific configuration:

- **Development**: `.env.development`
- **Testing**: `.env.test`
- **Production**: `.env.production`

### Volume Mounts

Development containers use bind mounts for hot reloading:

```yaml
volumes:
  - ./frontend/src:/app/src          # Frontend source
  - ./backend/src:/app/src           # Backend source
  - ./ai-backend/src:/app/src        # AI backend source
```

### Port Mapping

| Service | Internal Port | External Port | Description |
|---------|---------------|---------------|-------------|
| Frontend | 3000 | 3000 | React development server |
| Backend | 3001 | 3001 | Express API server |
| AI Backend | 5000 | 5000 | Flask AI service |
| API Bridge | 3002 | 3002 | Service bridge |
| Nginx | 80 | 8080 | Reverse proxy |
| PostgreSQL | 5432 | 5432 | Database |
| Redis | 6379 | 6379 | Cache |
| ChromaDB | 8000 | 8001 | Vector database |
| Ollama | 11434 | 11434 | LLM service |

## 🧪 Testing

### Running Tests

```bash
# Run all tests
dev-tools test all

# Run specific test suites
dev-tools test frontend    # React component tests
dev-tools test backend     # Express route tests  
dev-tools test ai          # Python AI service tests
```

### Test Coverage

```bash
# Frontend coverage
docker-compose -f docker-compose.development.yml exec frontend npm run test:coverage

# Backend coverage
docker-compose -f docker-compose.development.yml exec backend npm run test:coverage

# AI backend coverage
docker-compose -f docker-compose.development.yml exec ai-backend pytest --cov=src
```

## 🐛 Debugging

### Viewing Logs

```bash
# All services
dev-tools logs

# Specific service
dev-tools logs backend
dev-tools logs ai-backend
dev-tools logs frontend
```

### Shell Access

```bash
# Open bash shell in service
dev-tools shell frontend
dev-tools shell backend
dev-tools shell ai-backend

# Development tools container
dev-tools shell devtools
```

### Health Checks

```bash
# Check all service health
dev-tools health

# Manual health check endpoints
curl http://localhost:3001/health    # Backend
curl http://localhost:5000/health    # AI Backend
curl http://localhost:3002/health    # API Bridge
```

## 💾 Data Management

### Persistent Data

The following data persists between container restarts:

- PostgreSQL database (`postgres_data` volume)
- Redis data (`redis_data` volume)
- ChromaDB embeddings (`chromadb_data` volume)
- Ollama models (`ollama_data` volume)
- Backend uploads (`./backend/uploads`)
- AI backend data (`./ai-backend/data`)

### Backup & Restore

```bash
# Create backup
dev-tools backup

# Restore from backup
dev-tools restore
```

Backups are stored in `./backups/YYYYMMDD_HHMMSS/` and include:
- Database dump
- Uploaded files
- AI embeddings and models

## 🔒 Security

### Development Security Features

- Non-root users in all containers
- Network isolation between services
- Environment variable injection
- Health checks for all services
- Resource limits and constraints

### Legal Ethics Compliance

The API Bridge service includes legal ethics compliance middleware that:
- Validates ethical boundaries for AI responses
- Logs all AI interactions for audit trails
- Implements client confidentiality controls
- Enforces professional responsibility standards

## 🚀 Performance

### Resource Requirements

| Service | CPU | Memory | Storage |
|---------|-----|--------|---------|
| Frontend | 0.5 cores | 512MB | 1GB |
| Backend | 1 core | 1GB | 2GB |
| AI Backend | 2 cores | 4GB | 5GB |
| PostgreSQL | 1 core | 1GB | 5GB |
| ChromaDB | 1 core | 2GB | 10GB |
| Ollama | 4 cores | 8GB | 20GB |

### Optimization

- Multi-stage Docker builds reduce image sizes
- Bind mounts enable hot reloading without rebuilds
- Health checks ensure service availability
- Resource limits prevent memory leaks

## 🔧 Customization

### Adding New Services

1. Define service in `docker-compose.development.yml`
2. Create `Dockerfile.dev` in service directory
3. Add health check endpoint
4. Update Nginx configuration if needed
5. Add to dev-tools script commands

### Environment Configuration

Create environment-specific files:

```bash
# Development
.env.development

# Testing  
.env.test

# Local overrides
.env.local
```

## 📚 Additional Resources

- [Docker Compose Documentation](https://docs.docker.com/compose/)
- [2d Chair Architecture Guide](./ARCHITECTURE.md)
- [API Documentation](./API_DOCUMENTATION.md)
- [Testing Guide](./TESTING.md)

## 🆘 Troubleshooting

### Common Issues

**Port conflicts:**
```bash
# Check what's using ports
lsof -i :3000
lsof -i :3001
lsof -i :5000

# Stop conflicting services
dev-tools stop
```

**Permission errors:**
```bash
# Fix directory permissions
sudo chown -R $USER:$USER ./data
sudo chown -R $USER:$USER ./backend/uploads
```

**Container won't start:**
```bash
# Check logs
dev-tools logs <service>

# Rebuild image
dev-tools rebuild <service>
```

**Database connection issues:**
```bash
# Check database status
dev-tools db shell

# Reset database
dev-tools db reset
```

**Out of disk space:**
```bash
# Clean Docker resources
dev-tools clean

# Remove unused volumes
docker volume prune -f
```

### Getting Help

- Check service logs: `dev-tools logs <service>`
- Run health checks: `dev-tools health`
- Monitor resources: `dev-tools monitor`
- Open shell for debugging: `dev-tools shell <service>`

For additional support, check the main project README or create an issue in the repository.