# 2d Chair AI Backend - Deployment Guide

## Overview

This guide covers secure deployment of the 2d Chair AI Backend with enterprise-grade security for legal environments handling attorney-client privileged information.

## Security Requirements

### Legal Compliance
- **Rule 1.6 (Confidentiality)**: All client communications and case data must be protected
- **Rule 1.1 (Competence)**: Technology must be properly secured and maintained
- **Rule 5.3 (Supervision)**: Complete audit trails and access controls required
- **GDPR/Privacy**: Data protection and user consent mechanisms
- **SOC 2**: Security controls and monitoring

### Security Checklist

**Pre-Deployment Requirements:**
- [ ] Strong JWT secret key configured (min 256-bit)
- [ ] Database encryption at rest enabled
- [ ] HTTPS/TLS configured for all communications
- [ ] File system permissions properly configured
- [ ] Audit logging enabled and configured
- [ ] Backup and recovery procedures tested
- [ ] Rate limiting verified and tuned
- [ ] Security test suite passing (100%)
- [ ] Penetration testing completed
- [ ] Security incident response plan in place

## Environment Configuration

### Production Environment Variables

```bash
# Security
LEGAL_TOOLS_SECRET_KEY=<strong-256-bit-key>
JWT_EXPIRY_HOURS=8
NODE_ENV=production

# Database
DATABASE_URL=postgresql://username:password@db-host:5432/second_chair_prod
DATABASE_SSL=true
DATABASE_CONNECTION_POOL_MAX=20
DATABASE_CONNECTION_POOL_MIN=5

# AI Configuration
OLLAMA_BASE_URL=https://ollama.internal.domain:11434
MODEL_NAME=mistral:latest
OLLAMA_API_KEY=<secure-api-key>

# File Storage
LEGAL_DOCS_BASE_DIR=/secure/legal_docs
MAX_FILE_SIZE=104857600
UPLOAD_ENCRYPTION=AES-256-GCM

# Security
CORS_ALLOWED_ORIGINS=https://app.yourdomain.com
SESSION_TIMEOUT=480
MAX_LOGIN_ATTEMPTS=5
LOCKOUT_DURATION=900

# Monitoring
LOG_LEVEL=INFO
AUDIT_LOG_RETENTION_DAYS=2555  # 7 years for legal compliance
METRICS_ENABLED=true
HEALTH_CHECK_INTERVAL=30

# Rate Limiting (per user)
RATE_LIMIT_SEARCH=20/5m
RATE_LIMIT_DOCUMENT_PROCESSING=5/10m
RATE_LIMIT_TRANSCRIPTION=3/30m
RATE_LIMIT_GLOBAL=100/1h
```

### Database Configuration

#### PostgreSQL Security Setup

```sql
-- Create production database and user
CREATE USER 2d_chair_prod WITH PASSWORD '<secure-password>';
CREATE DATABASE 2d_chair_prod OWNER 2d_chair_prod;

-- Enable SSL
ALTER SYSTEM SET ssl = on;
ALTER SYSTEM SET ssl_cert_file = '/path/to/server.crt';
ALTER SYSTEM SET ssl_key_file = '/path/to/server.key';

-- Configure connection limits
ALTER USER 2d_chair_prod CONNECTION LIMIT 20;

-- Enable audit logging
ALTER SYSTEM SET log_statement = 'all';
ALTER SYSTEM SET log_min_duration_statement = 1000;

-- Restart PostgreSQL to apply changes
SELECT pg_reload_conf();
```

#### Database Encryption

```bash
# Enable transparent data encryption (TDE)
# For AWS RDS:
aws rds modify-db-instance \
    --db-instance-identifier 2d-chair-prod \
    --storage-encrypted \
    --kms-key-id alias/2d-chair-encryption-key

# For self-hosted PostgreSQL with LUKS:
cryptsetup luksFormat /dev/sdb
cryptsetup open /dev/sdb postgres_data
mkfs.ext4 /dev/mapper/postgres_data
mount /dev/mapper/postgres_data /var/lib/postgresql/data
```

## Docker Deployment

### Production Dockerfile

```dockerfile
FROM python:3.9-slim

# Security: Create non-root user
RUN groupadd -r legalai && useradd -r -g legalai legalai

# Install system dependencies
RUN apt-get update && apt-get install -y \
    postgresql-client \
    tesseract-ocr \
    libtesseract-dev \
    ffmpeg \
    && rm -rf /var/lib/apt/lists/*

# Set working directory
WORKDIR /app

# Copy requirements and install Python dependencies
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY src/ ./src/
COPY .env.production .env

# Create secure directories
RUN mkdir -p /secure/legal_docs /var/log/legalai && \
    chown -R legalai:legalai /app /secure /var/log/legalai && \
    chmod 700 /secure/legal_docs

# Switch to non-root user
USER legalai

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=40s --retries=3 \
    CMD python -c "import requests; requests.get('http://localhost:5000/health')"

# Expose port
EXPOSE 5000

# Start application
CMD ["gunicorn", "--bind", "0.0.0.0:5000", "--workers", "4", "--timeout", "300", "src.app:app"]
```

### Docker Compose (Production)

```yaml
version: '3.8'

services:
  ai-backend:
    build: 
      context: .
      dockerfile: Dockerfile.production
    image: 2d-chair-ai:latest
    container_name: 2d-chair-ai-prod
    restart: unless-stopped
    environment:
      - NODE_ENV=production
    env_file:
      - .env.production
    volumes:
      - legal_docs:/secure/legal_docs:rw
      - audit_logs:/var/log/legalai:rw
      - ./ssl:/ssl:ro
    ports:
      - "5000:5000"
    networks:
      - legal-internal
    depends_on:
      - postgres
      - redis
    deploy:
      resources:
        limits:
          memory: 4G
          cpus: '2.0'
        reservations:
          memory: 2G
          cpus: '1.0'

  postgres:
    image: postgres:15-alpine
    container_name: postgres-prod
    restart: unless-stopped
    environment:
      POSTGRES_DB: second_chair_prod
      POSTGRES_USER: second_chair_prod
      POSTGRES_PASSWORD_FILE: /run/secrets/db_password
    secrets:
      - db_password
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./sql/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    ports:
      - "5432:5432"
    networks:
      - legal-internal
    command: >
      postgres 
      -c ssl=on 
      -c ssl_cert_file=/ssl/server.crt 
      -c ssl_key_file=/ssl/server.key
      -c log_statement=all
      -c log_connections=on
      -c log_checkpoints=on

  redis:
    image: redis:7-alpine
    container_name: redis-prod
    restart: unless-stopped
    command: >
      redis-server 
      --requirepass $(cat /run/secrets/redis_password)
      --appendonly yes
      --appendfsync everysec
    secrets:
      - redis_password
    volumes:
      - redis_data:/data
    networks:
      - legal-internal

  nginx:
    image: nginx:alpine
    container_name: nginx-prod
    restart: unless-stopped
    ports:
      - "443:443"
      - "80:80"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - ./ssl:/ssl:ro
      - ./logs/nginx:/var/log/nginx
    networks:
      - legal-internal
    depends_on:
      - ai-backend

volumes:
  postgres_data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /encrypted/postgres_data
  redis_data:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /encrypted/redis_data
  legal_docs:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /encrypted/legal_docs
  audit_logs:
    driver: local
    driver_opts:
      type: none
      o: bind
      device: /encrypted/audit_logs

networks:
  legal-internal:
    driver: bridge
    internal: true

secrets:
  db_password:
    file: ./secrets/db_password.txt
  redis_password:
    file: ./secrets/redis_password.txt
```

## Nginx Configuration

### SSL/TLS Configuration

```nginx
# /etc/nginx/nginx.conf
events {
    worker_connections 1024;
}

http {
    # Security headers
    add_header X-Frame-Options DENY always;
    add_header X-Content-Type-Options nosniff always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline';" always;

    # Rate limiting
    limit_req_zone $binary_remote_addr zone=api:10m rate=10r/s;
    limit_req_zone $binary_remote_addr zone=auth:10m rate=5r/s;

    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-RSA-AES256-GCM-SHA512:DHE-RSA-AES256-GCM-SHA512:ECDHE-RSA-AES256-GCM-SHA384:DHE-RSA-AES256-GCM-SHA384;
    ssl_prefer_server_ciphers off;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 10m;

    upstream ai_backend {
        server ai-backend:5000 max_fails=3 fail_timeout=30s;
    }

    server {
        listen 80;
        server_name your-domain.com;
        return 301 https://$server_name$request_uri;
    }

    server {
        listen 443 ssl http2;
        server_name your-domain.com;

        ssl_certificate /ssl/server.crt;
        ssl_certificate_key /ssl/server.key;

        # Client IP preservation
        real_ip_header X-Forwarded-For;
        set_real_ip_from 10.0.0.0/8;
        set_real_ip_from 172.16.0.0/12;
        set_real_ip_from 192.168.0.0/16;

        # Logging
        access_log /var/log/nginx/access.log combined;
        error_log /var/log/nginx/error.log warn;

        # API routes
        location /api/ {
            limit_req zone=api burst=20 nodelay;
            
            proxy_pass http://ai_backend;
            proxy_http_version 1.1;
            proxy_set_header Upgrade $http_upgrade;
            proxy_set_header Connection 'upgrade';
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
            proxy_cache_bypass $http_upgrade;
            
            # Timeouts
            proxy_connect_timeout 60s;
            proxy_send_timeout 60s;
            proxy_read_timeout 60s;
        }

        # Authentication routes (stricter rate limiting)
        location /api/auth/ {
            limit_req zone=auth burst=10 nodelay;
            
            proxy_pass http://ai_backend;
            proxy_http_version 1.1;
            proxy_set_header Host $host;
            proxy_set_header X-Real-IP $remote_addr;
            proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
            proxy_set_header X-Forwarded-Proto $scheme;
        }

        # File upload size limit
        client_max_body_size 100M;
        client_body_timeout 60s;
        client_header_timeout 60s;
    }
}
```

## Monitoring and Logging

### Log Configuration

```python
# src/config/logging.py
import logging
import logging.handlers
import os
from datetime import datetime

def setup_logging():
    """Configure comprehensive logging for legal compliance"""
    
    # Create logs directory
    log_dir = "/var/log/legalai"
    os.makedirs(log_dir, exist_ok=True)
    
    # Main application logger
    app_logger = logging.getLogger('legalai')
    app_logger.setLevel(logging.INFO)
    
    # Security audit logger
    audit_logger = logging.getLogger('legalai.security')
    audit_logger.setLevel(logging.INFO)
    
    # Formatters
    detailed_formatter = logging.Formatter(
        '%(asctime)s - %(name)s - %(levelname)s - %(filename)s:%(lineno)d - %(message)s'
    )
    
    audit_formatter = logging.Formatter(
        '%(asctime)s - AUDIT - %(levelname)s - %(message)s'
    )
    
    # Application log handler (rotate daily, keep 7 years)
    app_handler = logging.handlers.TimedRotatingFileHandler(
        f"{log_dir}/application.log",
        when='midnight',
        interval=1,
        backupCount=2555,  # 7 years
        utc=True
    )
    app_handler.setFormatter(detailed_formatter)
    app_logger.addHandler(app_handler)
    
    # Security audit log handler (never rotate, archive monthly)
    audit_handler = logging.handlers.TimedRotatingFileHandler(
        f"{log_dir}/security_audit.log",
        when='midnight',
        interval=1,
        backupCount=2555,
        utc=True
    )
    audit_handler.setFormatter(audit_formatter)
    audit_logger.addHandler(audit_handler)
    
    # Console handler for development
    if os.getenv('NODE_ENV') != 'production':
        console_handler = logging.StreamHandler()
        console_handler.setFormatter(detailed_formatter)
        app_logger.addHandler(console_handler)
    
    return app_logger, audit_logger
```

### Health Check Endpoint

```python
# src/routes/health.py
from flask import Blueprint, jsonify
import psutil
import os
from datetime import datetime

health_bp = Blueprint('health', __name__)

@health_bp.route('/health')
def health_check():
    """Comprehensive health check for monitoring"""
    
    try:
        # Database connectivity
        db_healthy = check_database_connection()
        
        # AI model availability
        model_healthy = check_ollama_connection()
        
        # File system access
        storage_healthy = check_storage_access()
        
        # System resources
        cpu_percent = psutil.cpu_percent(interval=1)
        memory = psutil.virtual_memory()
        disk = psutil.disk_usage('/secure/legal_docs')
        
        health_status = {
            'status': 'healthy' if all([db_healthy, model_healthy, storage_healthy]) else 'unhealthy',
            'timestamp': datetime.utcnow().isoformat(),
            'version': os.getenv('APP_VERSION', '1.0.0'),
            'components': {
                'database': 'healthy' if db_healthy else 'unhealthy',
                'ai_model': 'healthy' if model_healthy else 'unhealthy',
                'storage': 'healthy' if storage_healthy else 'unhealthy'
            },
            'metrics': {
                'cpu_usage_percent': cpu_percent,
                'memory_usage_percent': memory.percent,
                'disk_usage_percent': (disk.used / disk.total) * 100,
                'uptime_seconds': os.popen('cat /proc/uptime').read().split()[0]
            }
        }
        
        status_code = 200 if health_status['status'] == 'healthy' else 503
        return jsonify(health_status), status_code
        
    except Exception as e:
        return jsonify({
            'status': 'unhealthy',
            'error': str(e),
            'timestamp': datetime.utcnow().isoformat()
        }), 503
```

## Backup and Recovery

### Automated Backup Script

```bash
#!/bin/bash
# /opt/scripts/backup_legal_data.sh

set -euo pipefail

# Configuration
BACKUP_DIR="/encrypted/backups"
RETENTION_DAYS=2555  # 7 years legal requirement
DB_NAME="second_chair_prod"
DB_USER="second_chair_prod"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)

# Create backup directory
mkdir -p "$BACKUP_DIR"

# Database backup
echo "Starting database backup..."
pg_dump -h localhost -U "$DB_USER" -W "$DB_NAME" | \
    gzip > "$BACKUP_DIR/database_${TIMESTAMP}.sql.gz"

# Legal documents backup
echo "Starting legal documents backup..."
tar -czf "$BACKUP_DIR/legal_docs_${TIMESTAMP}.tar.gz" /secure/legal_docs/

# Audit logs backup
echo "Starting audit logs backup..."
tar -czf "$BACKUP_DIR/audit_logs_${TIMESTAMP}.tar.gz" /var/log/legalai/

# Encrypt backups
echo "Encrypting backups..."
for file in "$BACKUP_DIR"/*_"$TIMESTAMP".*; do
    gpg --cipher-algo AES256 --compress-algo 2 --symmetric \
        --output "${file}.gpg" "$file"
    rm "$file"  # Remove unencrypted version
done

# Clean old backups
echo "Cleaning old backups..."
find "$BACKUP_DIR" -name "*.gpg" -mtime +$RETENTION_DAYS -delete

# Verify backup integrity
echo "Verifying backup integrity..."
for file in "$BACKUP_DIR"/*_"$TIMESTAMP".*.gpg; do
    if ! gpg --list-packets "$file" > /dev/null 2>&1; then
        echo "ERROR: Backup verification failed for $file"
        exit 1
    fi
done

echo "Backup completed successfully: $TIMESTAMP"

# Log backup completion
logger -t legal_backup "Backup completed: $TIMESTAMP"
```

## Security Monitoring

### Security Event Monitoring

```python
# src/middleware/security_monitor.py
import logging
from functools import wraps
from flask import request, g
from datetime import datetime

security_logger = logging.getLogger('legalai.security')

def log_security_event(event_type, details, user_id=None, risk_level='INFO'):
    """Log security events for monitoring and compliance"""
    
    event_data = {
        'timestamp': datetime.utcnow().isoformat(),
        'event_type': event_type,
        'user_id': user_id or getattr(g, 'user_id', 'anonymous'),
        'ip_address': request.remote_addr,
        'user_agent': request.headers.get('User-Agent', ''),
        'request_path': request.path,
        'risk_level': risk_level,
        'details': details
    }
    
    # Log with appropriate level
    if risk_level == 'CRITICAL':
        security_logger.critical(f"SECURITY_EVENT: {event_data}")
    elif risk_level == 'HIGH':
        security_logger.error(f"SECURITY_EVENT: {event_data}")
    elif risk_level == 'MEDIUM':
        security_logger.warning(f"SECURITY_EVENT: {event_data}")
    else:
        security_logger.info(f"SECURITY_EVENT: {event_data}")
    
    # Send alerts for high-risk events
    if risk_level in ['CRITICAL', 'HIGH']:
        send_security_alert(event_data)

def send_security_alert(event_data):
    """Send immediate alerts for critical security events"""
    # Implement alerting mechanism (email, Slack, PagerDuty, etc.)
    pass

# Decorator for monitoring authentication events
def monitor_auth(f):
    @wraps(f)
    def decorated_function(*args, **kwargs):
        try:
            result = f(*args, **kwargs)
            
            # Log successful authentication
            if hasattr(result, 'status_code') and result.status_code == 200:
                log_security_event('AUTH_SUCCESS', {
                    'endpoint': request.endpoint,
                    'method': request.method
                })
            
            return result
            
        except Exception as e:
            # Log authentication failures
            log_security_event('AUTH_FAILURE', {
                'endpoint': request.endpoint,
                'method': request.method,
                'error': str(e)
            }, risk_level='HIGH')
            raise
    
    return decorated_function
```

## Deployment Commands

### Initial Deployment

```bash
# 1. Prepare server
sudo mkdir -p /encrypted/{postgres_data,redis_data,legal_docs,audit_logs,backups}
sudo chmod 700 /encrypted/*

# 2. Copy configuration files
scp -r ./docker-compose.prod.yml server:/opt/2d-chair/
scp -r ./nginx/ server:/opt/2d-chair/
scp -r ./ssl/ server:/opt/2d-chair/
scp -r ./secrets/ server:/opt/2d-chair/

# 3. Deploy application
cd /opt/2d-chair
docker-compose -f docker-compose.prod.yml up -d

# 4. Run initial security tests
docker exec 2d-chair-ai-prod python src/mcp/test_secure_integration.py

# 5. Verify health
curl -k https://your-domain.com/health

# 6. Setup backup cron job
(crontab -l 2>/dev/null; echo "0 2 * * * /opt/scripts/backup_legal_data.sh") | crontab -
```

### Updates and Maintenance

```bash
# Rolling update
docker-compose -f docker-compose.prod.yml pull
docker-compose -f docker-compose.prod.yml up -d --no-deps ai-backend

# Database migrations
docker exec 2d-chair-ai-prod python src/migrations/migrate.py

# Security patch deployment
docker build -t 2d-chair-ai:latest-security .
docker tag 2d-chair-ai:latest-security 2d-chair-ai:latest
docker-compose -f docker-compose.prod.yml up -d --no-deps ai-backend
```

## Compliance and Auditing

### Legal Compliance Checklist

- [ ] All attorney-client communications encrypted at rest and in transit
- [ ] Complete audit trail of all system access and data modifications
- [ ] User access controls based on case assignment and role
- [ ] Regular security assessments and penetration testing
- [ ] Incident response plan documented and tested
- [ ] Data retention policies comply with legal requirements (7+ years)
- [ ] Backup and recovery procedures tested monthly
- [ ] Staff security training completed and documented

### Monitoring Metrics

**Security Metrics:**
- Failed authentication attempts per hour
- Privilege violation detections per day
- Rate limit violations per user
- Unusual access patterns
- File access outside authorized directories

**Performance Metrics:**
- API response times (95th percentile)
- Document processing throughput
- Database query performance
- System resource utilization
- Error rates by endpoint

**Compliance Metrics:**
- Audit log completeness
- Backup success rates
- Security scan results
- User access review completion
- Incident response times

This deployment guide ensures the 2d Chair AI Backend meets enterprise security standards required for legal software handling confidential attorney-client information.