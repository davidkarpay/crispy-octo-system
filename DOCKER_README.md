# 🐳 2d Chair + ChairVPN Docker Setup

Complete containerized development and production environment for the 2d Chair case management system with integrated ChairVPN functionality and advanced CSV bulk import capabilities.

## 🚀 Quick Start

### Development Environment
```bash
# Clone and enter the project
cd /path/to/crispy-octo-system

# Start development environment
./start-development.sh

# Access the application
open http://localhost:3000
```

### Production Environment
```bash
# Configure environment
cp .env.docker.template .env.docker
# Edit .env.docker with your production values

# Start production environment
./start-production.sh
```

## 📦 What's Included

### Core Services
- **Frontend** (React + Vite) - Port 3000
- **Backend** (Node.js + Express) - Port 3001  
- **AI Backend** (Python + FastAPI) - Port 5000
- **Database** (PostgreSQL 15) - Port 5432
- **Redis** (Caching/Sessions) - Port 6379

### Key Features
- **🤖 AI-Powered CSV Import** - Intelligent field mapping for any CSV format
- **📅 Hearing Tracking** - Automatic hearing creation for duplicate cases
- **🔒 Duplicate Prevention** - No duplicate case numbers, smart hearing deduplication
- **🌐 Network Ready** - Configured for external IP access and internet hosting
- **📊 Complete Case Management** - Clients, cases, hearings, documents, and tasks

### ChairVPN Components
- **VPN Server** (OpenVPN) - Port 1194/UDP
- **VPN API** (Management) - Port 4000
- **VPN Monitor** (Health/Discovery)

### Monitoring & Management
- **Consul** (Service Discovery) - Port 8500
- **Prometheus** (Metrics) - Port 9090
- **Grafana** (Dashboards) - Port 3002
- **Backup Service** (Automated backups)

## 🔧 Configuration Files

### Environment Files
- `.env.docker` - Main environment configuration
- `docker-compose.dev.yml` - Development stack (lighter)
- `docker-compose.full.yml` - Full production stack

### Key Environment Variables
```bash
# Database
DATABASE_URL=postgresql://secondchair:secondchair123@db:5432/secondchair

# Security
JWT_SECRET=your-jwt-secret-here
SHARING_ENCRYPTION_KEY=your-encryption-key-here

# AI
OPENAI_API_KEY=your-openai-key-here

# VPN
VPN_CONFIG_PATH=/vpn-configs
OVPN_SERVER_URL=udp://your-server:1194
```

## 🏗️ Architecture

```
┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Frontend      │    │   Backend API   │    │   AI Backend    │
│   (React)       │────│   (Node.js)     │────│   (Python)      │
│   Port 3000     │    │   Port 3001     │    │   Port 5000     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
         │                       │                       │
         └───────────────────────┼───────────────────────┘
                                 │
                    ┌─────────────────┐
                    │   PostgreSQL    │
                    │   Port 5432     │
                    └─────────────────┘

┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   VPN Server    │    │   VPN API       │    │   VPN Monitor   │
│   (OpenVPN)     │────│   (Node.js)     │────│   (Python)      │
│   Port 1194     │    │   Port 4000     │    │   Internal      │
└─────────────────┘    └─────────────────┘    └─────────────────┘

┌─────────────────┐    ┌─────────────────┐    ┌─────────────────┐
│   Consul        │    │   Prometheus    │    │   Grafana       │
│   Port 8500     │    │   Port 9090     │    │   Port 3002     │
└─────────────────┘    └─────────────────┘    └─────────────────┘
```

## 📊 CSV Bulk Import System

### AI-Powered Field Mapping
The system includes an intelligent CSV import feature that can handle any CSV format:

```bash
# Upload CSV files via the web interface or API
curl -X POST http://localhost:3001/api/clients/bulk-upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@your_data.csv"
```

### Supported Import Features
- **🤖 Automatic Field Detection** - AI maps CSV columns to database fields
- **👥 Client Creation** - Creates new clients or links to existing ones
- **⚖️ Case Management** - Creates cases with automatic duplicate prevention
- **📅 Hearing Tracking** - Automatically creates hearing records from CSV data
- **🔄 Duplicate Handling** - Prevents duplicate cases, creates additional hearings
- **📝 Import Reporting** - Detailed success/failure reporting with error details

### CSV Column Mapping Examples
The AI automatically maps columns like:
- `"Case number"` → `caseNumber`
- `"First name"` → `firstName` 
- `"Last name"` → `lastName`
- `"Next Hearing Date"` → `nextHearingDate`
- `"Next Hearing Type"` → `nextHearingType`
- `"Highest Charge"` → `charges`

### Download CSV Template
```bash
curl -H "Authorization: Bearer YOUR_TOKEN" \
  http://localhost:3001/api/clients/csv-template > template.csv
```

## 🔨 Development Workflow

### Live Development
The development setup includes volume mounts for hot reloading:

```bash
# Start development environment
./start-development.sh

# Code changes are automatically reflected:
# - Frontend: Vite HMR (instant updates)
# - Backend: Nodemon (auto-restart)
# - AI Backend: Auto-reload enabled

# View logs
docker-compose -f docker-compose.dev.yml logs -f backend
docker-compose -f docker-compose.dev.yml logs -f frontend
```

### Database Management
```bash
# Access database directly
docker-compose -f docker-compose.dev.yml exec db psql -U secondchair -d secondchair

# Run migrations
docker-compose -f docker-compose.dev.yml exec backend npm run migrate

# Backup database
docker-compose -f docker-compose.dev.yml exec db pg_dump -U secondchair secondchair > backup.sql
```

### AI Backend Development
```bash
# Install new Python packages
docker-compose -f docker-compose.dev.yml exec ai-backend pip install package-name

# Update requirements.txt
docker-compose -f docker-compose.dev.yml exec ai-backend pip freeze > requirements.txt

# Rebuild embeddings
docker-compose -f docker-compose.dev.yml exec ai-backend python src/embeddings/rebuild.py
```

## 🔒 Security Features

### Production Security
- Non-root users in all containers
- Health checks for all services
- Encrypted secrets management
- Network isolation between services
- Resource limits and constraints

### VPN Security
- Client certificate management
- Encrypted configuration storage
- Network traffic isolation
- Connection monitoring and logging

## 📊 Monitoring

### Health Checks
All services include built-in health checks:
```bash
# Check service health
curl http://localhost:3001/health  # Backend
curl http://localhost:5000/health  # AI Backend
curl http://localhost:4000/health  # VPN API
```

### Metrics & Logs
- **Prometheus**: Metrics collection at http://localhost:9090
- **Grafana**: Dashboards at http://localhost:3002 (admin/admin123)
- **Consul**: Service discovery at http://localhost:8500

### Log Management
```bash
# View all logs
docker-compose -f docker-compose.full.yml logs -f

# View specific service logs
docker-compose -f docker-compose.full.yml logs -f backend

# Follow logs from specific time
docker-compose -f docker-compose.full.yml logs -f --since="2025-01-01T00:00:00Z"
```

## 🗂️ Data Persistence

### Volumes
- `postgres_data`: Database files
- `redis_data`: Cache data
- `vpn_data`: VPN configurations
- `uploads_data`: File uploads
- `ai_embeddings`: Vector embeddings
- `backup_data`: Automated backups

### Backup Strategy
```bash
# Manual backup
docker-compose -f docker-compose.full.yml exec backup /app/backup.sh

# Automated backups run daily at 2 AM
# Retention: 7 days (configurable)

# Restore from backup
docker-compose -f docker-compose.full.yml exec backup /app/restore.sh /backups/backup-file.tar.gz
```

## 🚀 Deployment

### New Machine Setup
1. **Install Docker & Docker Compose**
2. **Clone repository**
3. **Copy configuration**:
   ```bash
   scp -r /path/to/crispy-octo-system user@new-machine:/home/user/
   ```
4. **Start environment**:
   ```bash
   cd crispy-octo-system
   ./start-production.sh
   ```

### Environment Migration
```bash
# Export data from old environment
docker-compose -f docker-compose.full.yml exec backup /app/backup.sh

# Copy backup to new machine
scp backups/latest-backup.tar.gz user@new-machine:/path/

# Import on new machine
docker-compose -f docker-compose.full.yml exec backup /app/restore.sh /backups/latest-backup.tar.gz
```

## 🔧 Troubleshooting

### Common Issues

**Services won't start:**
```bash
# Check Docker daemon
systemctl status docker

# Check available ports
netstat -tulpn | grep :3000

# View service logs
docker-compose logs service-name
```

**Database connection issues:**
```bash
# Verify database is running
docker-compose exec db pg_isready -U secondchair

# Check connection from backend
docker-compose exec backend npm run db:test
```

**VPN connectivity issues:**
```bash
# Check VPN server status
docker-compose exec openvpn ovpn_status

# View VPN logs
docker-compose logs openvpn

# Test VPN API
curl http://localhost:4000/api/status
```

### Resource Requirements
- **Minimum**: 4GB RAM, 2 CPU cores, 20GB disk
- **Recommended**: 8GB RAM, 4 CPU cores, 50GB disk
- **Production**: 16GB RAM, 8 CPU cores, 100GB disk

## 📝 Default Credentials

### Application
- **Email**: admin@example.com
- **Password**: password123

### Monitoring
- **Grafana**: admin / admin123
- **Database**: secondchair / secondchair123

### First Steps
1. **Change default passwords**
2. **Set up SSL certificates**  
3. **Configure firewall rules**
4. **Set up monitoring alerts**

## 🤝 Contributing

### Development Setup
```bash
# Start development environment
./start-development.sh

# Make your changes with live reload

# Test your changes
docker-compose -f docker-compose.dev.yml exec backend npm test
docker-compose -f docker-compose.dev.yml exec ai-backend python -m pytest

# Commit and push
git add .
git commit -m "Your changes"
git push
```

### Adding New Services
1. Create Dockerfile for the service
2. Add service to docker-compose.yml files
3. Update environment configuration
4. Add health checks and monitoring
5. Update this documentation

## 📞 Support

For issues with the containerized setup:
1. Check logs: `docker-compose logs service-name`
2. Verify configuration: `.env.docker`
3. Check resource usage: `docker stats`
4. Review this documentation
5. Create an issue with full logs and configuration