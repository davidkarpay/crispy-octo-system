# 2d Chair Deployment Guide

## Overview

2d Chair is designed for progressive deployment, starting with single-user installations and scaling to practice-wide VPN mesh networks. This guide provides a clear pathway from individual attorney deployment to collaborative practice infrastructure.

## Deployment Architecture

```
Phase 1: Single-User Deployment (Local)
├── Docker Containers
│   ├── Frontend (React)
│   ├── Backend (Node.js)
│   ├── AI Backend (Python/FastAPI)
│   └── Database (PostgreSQL)
├── Local LLM (Ollama + Mistral)
└── Local Storage

Phase 2: Practice-Wide VPN Mesh
├── Individual Nodes (Each Attorney)
│   └── Full 2d Chair Stack
├── VPN Mesh Network (WireGuard)
└── Shared Services
    ├── Case Discovery
    ├── Document Gateway
    └── Knowledge Base
```

## Phase 1: Single-User Deployment

### System Requirements

**Minimum Hardware:**
- CPU: 4 cores (8 threads recommended)
- RAM: 16GB (32GB recommended for optimal LLM performance)
- Storage: 50GB available space
- OS: Linux, macOS, or Windows with WSL2

**Software Prerequisites:**
- Docker Engine 20.10+
- Docker Compose 2.0+
- Git

### Quick Start

1. **Clone the Repository**
   ```bash
   git clone https://github.com/your-org/crispy-octo-system.git
   cd crispy-octo-system
   ```

2. **Configure Environment**
   ```bash
   cp .env.example .env
   # Edit .env with your settings
   ```

3. **Start the Application**
   ```bash
   docker-compose up -d
   ```

4. **Initialize the Database**
   ```bash
   docker-compose exec backend npm run migrate
   ```

5. **Access the Application**
   - Frontend: http://localhost:3000
   - Backend API: http://localhost:5000
   - AI Backend: http://localhost:8000

### Local LLM Setup

1. **Pull Mistral Model**
   ```bash
   docker-compose exec ai-backend ollama pull mistral
   ```

2. **Verify Model**
   ```bash
   docker-compose exec ai-backend ollama list
   ```

3. **Test LLM Integration**
   ```bash
   curl -X POST http://localhost:8000/api/chat \
     -H "Content-Type: application/json" \
     -d '{"message": "Test legal query"}'
   ```

### Data Privacy & Security

- All data remains on the local machine
- No external API calls for LLM processing
- Encrypted database storage
- JWT-based authentication
- Case-level authorization

### Backup Strategy

1. **Automated Daily Backups**
   ```bash
   # Add to crontab
   0 2 * * * /path/to/backup-script.sh
   ```

2. **Manual Backup**
   ```bash
   docker-compose exec postgres pg_dump -U postgres 2dchair > backup.sql
   ```

## Phase 2: Practice-Wide VPN Deployment

### Architecture Overview

```
Practice VPN Mesh Network
├── Attorney Node A
│   ├── Local 2d Chair Instance
│   ├── WireGuard Client
│   └── Shared Case Access
├── Attorney Node B
│   ├── Local 2d Chair Instance
│   ├── WireGuard Client
│   └── Shared Case Access
└── Central Services
    ├── Discovery Service
    ├── Conflict Checker
    └── Backup Coordinator
```

### VPN Setup Prerequisites

- Static IP or Dynamic DNS for at least one node
- Port forwarding capability (UDP 51820)
- Practice-wide security policies established

### WireGuard Configuration

1. **Generate Keys for Each Attorney**
   ```bash
   wg genkey | tee privatekey | wg pubkey > publickey
   ```

2. **Configure Central Node**
   ```ini
   # /etc/wireguard/wg0.conf
   [Interface]
   Address = 10.0.0.1/24
   ListenPort = 51820
   PrivateKey = [CENTRAL_PRIVATE_KEY]

   [Peer]
   # Attorney A
   PublicKey = [ATTORNEY_A_PUBLIC_KEY]
   AllowedIPs = 10.0.0.2/32

   [Peer]
   # Attorney B
   PublicKey = [ATTORNEY_B_PUBLIC_KEY]
   AllowedIPs = 10.0.0.3/32
   ```

3. **Configure Attorney Nodes**
   ```ini
   # /etc/wireguard/wg0.conf (Attorney A)
   [Interface]
   Address = 10.0.0.2/24
   PrivateKey = [ATTORNEY_A_PRIVATE_KEY]

   [Peer]
   PublicKey = [CENTRAL_PUBLIC_KEY]
   Endpoint = central.lawfirm.com:51820
   AllowedIPs = 10.0.0.0/24
   PersistentKeepalive = 25
   ```

### Service Discovery

1. **Deploy Discovery Service**
   ```yaml
   # docker-compose.discovery.yml
   services:
     discovery:
       image: 2dchair/discovery:latest
       environment:
         - NETWORK_CIDR=10.0.0.0/24
         - SERVICE_PORT=8500
       ports:
         - "8500:8500"
   ```

2. **Register Local Instance**
   ```bash
   curl -X PUT http://10.0.0.1:8500/v1/agent/service/register \
     -d '{
       "ID": "attorney-a-2dchair",
       "Name": "2dchair",
       "Address": "10.0.0.2",
       "Port": 5000
     }'
   ```

### Shared Case Management

1. **Configure Case Sharing**
   ```yaml
   # config/sharing.yml
   sharing:
     enabled: true
     discovery_url: "http://10.0.0.1:8500"
     sync_interval: 300
     conflict_check: true
   ```

2. **Set Sharing Permissions**
   ```sql
   -- Grant case access to another attorney
   INSERT INTO case_shares (case_id, shared_with_attorney_id, permission_level)
   VALUES ('case-123', 'attorney-b', 'read');
   ```

### Conflict Detection

The system automatically checks for conflicts when:
- Creating new cases
- Sharing cases between attorneys
- Syncing client information

```javascript
// Automatic conflict checking
const checkConflict = async (clientName, caseType) => {
  const conflicts = await discoveryService.query({
    service: '2dchair',
    endpoint: '/api/conflicts/check',
    data: { clientName, caseType }
  });
  return conflicts;
};
```

### Distributed Backup

1. **Configure Backup Nodes**
   ```yaml
   backup:
     nodes:
       - attorney-a: 10.0.0.2
       - attorney-b: 10.0.0.3
     replication_factor: 2
     encryption: true
   ```

2. **Automated Sync**
   ```bash
   # Runs on each node
   0 */6 * * * /usr/local/bin/sync-backups.sh
   ```

## Security Considerations

### Network Security
- WireGuard provides strong encryption (ChaCha20-Poly1305)
- Pre-shared keys for additional security
- Firewall rules limit access to VPN network only

### Data Security
- End-to-end encryption for shared data
- Attorney-specific encryption keys
- Audit logging for all access

### Compliance
- HIPAA-compliant configuration available
- Attorney-client privilege protection
- Data residency controls

## Monitoring & Maintenance

### Health Checks
```bash
# Check all services
docker-compose ps

# Check VPN connectivity
wg show

# Check discovery service
curl http://10.0.0.1:8500/v1/health/service/2dchair
```

### Performance Tuning

1. **LLM Performance**
   ```yaml
   # Adjust in docker-compose.yml
   ai-backend:
     deploy:
       resources:
         limits:
           memory: 16G
         reservations:
           memory: 8G
   ```

2. **Database Optimization**
   ```sql
   -- Regular maintenance
   VACUUM ANALYZE;
   REINDEX DATABASE 2dchair;
   ```

## Troubleshooting

### Common Issues

1. **LLM Out of Memory**
   - Solution: Increase Docker memory limits
   - Alternative: Use smaller model (mistral-7b-instruct)

2. **VPN Connection Failed**
   - Check firewall rules
   - Verify UDP 51820 is open
   - Test with `wg show`

3. **Service Discovery Issues**
   - Verify all nodes can reach discovery service
   - Check service registration

### Support Resources

- Documentation: [Link to docs]
- Community Forum: [Link to forum]
- Issue Tracker: [Link to GitHub issues]

## Appendix: Configuration Examples

### Full docker-compose.yml for Single User
```yaml
version: '3.8'

services:
  frontend:
    build: ./frontend
    ports:
      - "3000:80"
    depends_on:
      - backend

  backend:
    build: ./backend
    ports:
      - "5000:5000"
    environment:
      - DATABASE_URL=postgresql://postgres:password@postgres:5432/2dchair
      - JWT_SECRET=${JWT_SECRET}
    depends_on:
      - postgres

  ai-backend:
    build: ./ai-backend
    ports:
      - "8000:8000"
    volumes:
      - ./data:/app/data
    environment:
      - OLLAMA_HOST=ollama:11434

  postgres:
    image: postgres:15
    environment:
      - POSTGRES_DB=2dchair
      - POSTGRES_PASSWORD=password
    volumes:
      - postgres_data:/var/lib/postgresql/data

  ollama:
    image: ollama/ollama
    volumes:
      - ollama_data:/root/.ollama

volumes:
  postgres_data:
  ollama_data:
```

### Practice-Wide Configuration Template
```yaml
# docker-compose.practice.yml
version: '3.8'

services:
  2dchair:
    extends:
      file: docker-compose.yml
      service: backend
    environment:
      - PRACTICE_MODE=true
      - DISCOVERY_URL=http://10.0.0.1:8500
      - NODE_ID=${ATTORNEY_ID}

  vpn:
    image: linuxserver/wireguard
    cap_add:
      - NET_ADMIN
      - SYS_MODULE
    volumes:
      - ./wireguard:/config
    sysctls:
      - net.ipv4.conf.all.src_valid_mark=1
```

---

This deployment guide provides a clear pathway from individual attorney use to practice-wide collaboration while maintaining data sovereignty and security.