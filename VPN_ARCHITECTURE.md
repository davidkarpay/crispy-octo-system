# VPN Architecture for 2d Chair Practice Networks

## Overview

This document provides detailed technical specifications for implementing secure VPN mesh networks that connect multiple 2d Chair instances across a legal practice. The architecture prioritizes data sovereignty, security, and attorney-client privilege while enabling controlled collaboration.

## Network Topology

### Hub-and-Spoke with Mesh Capabilities

```
                    ┌─────────────────┐
                    │ Central Gateway │
                    │   10.0.0.1/24   │
                    │  (Senior Partner)│
                    └────────┬─────────┘
                             │
            ┌────────────────┼────────────────┐
            │                │                │
    ┌───────▼──────┐ ┌───────▼──────┐ ┌──────▼───────┐
    │  Attorney A  │ │  Attorney B  │ │  Attorney C  │
    │ 10.0.0.2/24  │ │ 10.0.0.3/24  │ │ 10.0.0.4/24  │
    │   (Node A)   │ │   (Node B)   │ │   (Node C)   │
    └──────────────┘ └──────────────┘ └──────────────┘
            │                │                │
            └────────────────┴────────────────┘
                    (Mesh Connections)
```

## Technical Implementation

### 1. WireGuard Configuration

#### Central Gateway Configuration
```ini
# /etc/wireguard/wg-practice.conf
[Interface]
Address = 10.0.0.1/24
ListenPort = 51820
PrivateKey = <GATEWAY_PRIVATE_KEY>
PostUp = iptables -A FORWARD -i wg-practice -j ACCEPT
PostUp = iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE
PostDown = iptables -D FORWARD -i wg-practice -j ACCEPT
PostDown = iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE

# Attorney A
[Peer]
PublicKey = <ATTORNEY_A_PUBLIC_KEY>
PresharedKey = <ATTORNEY_A_PSK>
AllowedIPs = 10.0.0.2/32
PersistentKeepalive = 25

# Attorney B
[Peer]
PublicKey = <ATTORNEY_B_PUBLIC_KEY>
PresharedKey = <ATTORNEY_B_PSK>
AllowedIPs = 10.0.0.3/32
PersistentKeepalive = 25

# Attorney C
[Peer]
PublicKey = <ATTORNEY_C_PUBLIC_KEY>
PresharedKey = <ATTORNEY_C_PSK>
AllowedIPs = 10.0.0.4/32
PersistentKeepalive = 25
```

#### Attorney Node Configuration
```ini
# /etc/wireguard/wg-practice.conf (Attorney A Example)
[Interface]
Address = 10.0.0.2/24
PrivateKey = <ATTORNEY_A_PRIVATE_KEY>
DNS = 10.0.0.1

# Gateway
[Peer]
PublicKey = <GATEWAY_PUBLIC_KEY>
PresharedKey = <ATTORNEY_A_PSK>
Endpoint = gateway.lawfirm.com:51820
AllowedIPs = 10.0.0.0/24
PersistentKeepalive = 25

# Direct mesh to Attorney B (optional)
[Peer]
PublicKey = <ATTORNEY_B_PUBLIC_KEY>
AllowedIPs = 10.0.0.3/32
Endpoint = 10.0.0.3:51821
```

### 2. Service Discovery Architecture

#### Consul-based Service Registry
```yaml
# docker-compose.consul.yml
version: '3.8'

services:
  consul:
    image: consul:1.16
    container_name: practice-consul
    ports:
      - "8500:8500"
      - "8600:8600/udp"
    volumes:
      - consul_data:/consul/data
    environment:
      - CONSUL_BIND_INTERFACE=eth0
      - CONSUL_CLIENT_INTERFACE=eth0
    command: "agent -server -ui -bootstrap-expect=1 -client=0.0.0.0"

  registrator:
    image: gliderlabs/registrator:latest
    container_name: service-registrator
    volumes:
      - /var/run/docker.sock:/tmp/docker.sock
    command: "-internal consul://consul:8500"
    depends_on:
      - consul

volumes:
  consul_data:
```

#### Service Registration Script
```python
#!/usr/bin/env python3
# register_2dchair_service.py

import consul
import socket
import os

def register_service():
    c = consul.Consul(host='10.0.0.1', port=8500)
    
    # Get local node information
    hostname = socket.gethostname()
    node_ip = os.environ.get('NODE_IP', '10.0.0.2')
    attorney_id = os.environ.get('ATTORNEY_ID', 'attorney-a')
    
    # Register 2d Chair services
    services = [
        {
            'name': '2dchair-api',
            'service_id': f'{attorney_id}-api',
            'address': node_ip,
            'port': 5000,
            'tags': ['api', 'backend', attorney_id],
            'check': {
                'http': f'http://{node_ip}:5000/health',
                'interval': '30s'
            }
        },
        {
            'name': '2dchair-ai',
            'service_id': f'{attorney_id}-ai',
            'address': node_ip,
            'port': 8000,
            'tags': ['ai', 'ml', attorney_id],
            'check': {
                'http': f'http://{node_ip}:8000/health',
                'interval': '30s'
            }
        }
    ]
    
    for service in services:
        c.agent.service.register(**service)
        print(f"Registered {service['name']} for {attorney_id}")

if __name__ == '__main__':
    register_service()
```

### 3. Secure Case Sharing Protocol

#### Case Sharing API
```javascript
// src/services/caseSharing.js
const consul = require('consul')();
const crypto = require('crypto');

class CaseSharing {
  constructor() {
    this.consul = consul;
    this.encryptionKey = process.env.SHARING_ENCRYPTION_KEY;
  }

  async shareCase(caseId, targetAttorneyId, permissions) {
    // Find target attorney's service
    const services = await this.consul.catalog.service.nodes('2dchair-api');
    const targetService = services.find(s => s.ServiceTags.includes(targetAttorneyId));
    
    if (!targetService) {
      throw new Error(`Attorney ${targetAttorneyId} not found in network`);
    }

    // Encrypt case data
    const caseData = await this.getCaseData(caseId);
    const encryptedData = this.encryptData(caseData);

    // Send sharing request
    const response = await fetch(`http://${targetService.ServiceAddress}:${targetService.ServicePort}/api/shared-cases`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Sharing-Token': this.generateSharingToken(caseId, targetAttorneyId)
      },
      body: JSON.stringify({
        caseId,
        sourceAttorneyId: process.env.ATTORNEY_ID,
        permissions,
        encryptedData
      })
    });

    return response.json();
  }

  encryptData(data) {
    const iv = crypto.randomBytes(16);
    const cipher = crypto.createCipheriv('aes-256-gcm', Buffer.from(this.encryptionKey, 'hex'), iv);
    
    let encrypted = cipher.update(JSON.stringify(data), 'utf8', 'hex');
    encrypted += cipher.final('hex');
    
    const authTag = cipher.getAuthTag();
    
    return {
      encrypted,
      iv: iv.toString('hex'),
      authTag: authTag.toString('hex')
    };
  }

  generateSharingToken(caseId, targetAttorneyId) {
    const payload = {
      caseId,
      source: process.env.ATTORNEY_ID,
      target: targetAttorneyId,
      timestamp: Date.now()
    };
    
    return crypto
      .createHmac('sha256', this.encryptionKey)
      .update(JSON.stringify(payload))
      .digest('hex');
  }
}

module.exports = CaseSharing;
```

### 4. Distributed Database Synchronization

#### PostgreSQL Logical Replication Setup
```sql
-- On source node (Attorney A)
ALTER SYSTEM SET wal_level = logical;
ALTER SYSTEM SET max_replication_slots = 10;
ALTER SYSTEM SET max_wal_senders = 10;

-- Create publication for shared cases
CREATE PUBLICATION shared_cases_pub 
FOR TABLE cases, case_documents, case_notes
WHERE (shared = true);

-- On target node (Attorney B)
CREATE SUBSCRIPTION shared_cases_sub
CONNECTION 'host=10.0.0.2 port=5432 user=replicator password=secure_password dbname=2dchair'
PUBLICATION shared_cases_pub;
```

#### Conflict Resolution Strategy
```python
# src/sync/conflict_resolver.py
class ConflictResolver:
    def __init__(self):
        self.strategies = {
            'last_write_wins': self.last_write_wins,
            'merge': self.merge_changes,
            'manual': self.flag_for_manual_review
        }
    
    def resolve_conflict(self, local_record, remote_record, strategy='last_write_wins'):
        resolver = self.strategies.get(strategy, self.last_write_wins)
        return resolver(local_record, remote_record)
    
    def last_write_wins(self, local, remote):
        if local['updated_at'] > remote['updated_at']:
            return local
        return remote
    
    def merge_changes(self, local, remote):
        # Merge non-conflicting fields
        merged = {}
        for field in set(local.keys()) | set(remote.keys()):
            if field in ['id', 'case_id']:
                merged[field] = local.get(field, remote.get(field))
            elif local.get(field) == remote.get(field):
                merged[field] = local.get(field)
            else:
                # Field conflict - use more recent
                if local.get('updated_at', 0) > remote.get('updated_at', 0):
                    merged[field] = local.get(field)
                else:
                    merged[field] = remote.get(field)
        return merged
```

### 5. Network Security Policies

#### Firewall Rules (iptables)
```bash
#!/bin/bash
# practice-firewall.sh

# Allow WireGuard
iptables -A INPUT -p udp --dport 51820 -j ACCEPT

# Allow internal VPN traffic
iptables -A INPUT -s 10.0.0.0/24 -j ACCEPT
iptables -A FORWARD -s 10.0.0.0/24 -d 10.0.0.0/24 -j ACCEPT

# Allow specific services from VPN
iptables -A INPUT -s 10.0.0.0/24 -p tcp --dport 5000 -j ACCEPT  # API
iptables -A INPUT -s 10.0.0.0/24 -p tcp --dport 8000 -j ACCEPT  # AI
iptables -A INPUT -s 10.0.0.0/24 -p tcp --dport 5432 -j ACCEPT  # PostgreSQL
iptables -A INPUT -s 10.0.0.0/24 -p tcp --dport 8500 -j ACCEPT  # Consul

# Drop all other incoming
iptables -A INPUT -j DROP
```

#### Network Segmentation
```yaml
# docker-compose.network.yml
version: '3.8'

networks:
  frontend_net:
    driver: bridge
    ipam:
      config:
        - subnet: 172.20.0.0/24
  
  backend_net:
    driver: bridge
    internal: true
    ipam:
      config:
        - subnet: 172.21.0.0/24
  
  data_net:
    driver: bridge
    internal: true
    ipam:
      config:
        - subnet: 172.22.0.0/24

services:
  frontend:
    networks:
      - frontend_net
      - backend_net
  
  backend:
    networks:
      - backend_net
      - data_net
  
  database:
    networks:
      - data_net
```

### 6. Monitoring and Alerting

#### Prometheus Configuration
```yaml
# prometheus.yml
global:
  scrape_interval: 15s

scrape_configs:
  - job_name: 'wireguard'
    static_configs:
      - targets: ['localhost:9586']
    metrics_path: '/metrics'
  
  - job_name: '2dchair-nodes'
    consul_sd_configs:
      - server: '10.0.0.1:8500'
        services: ['2dchair-api', '2dchair-ai']
    relabel_configs:
      - source_labels: [__meta_consul_service]
        target_label: service
      - source_labels: [__meta_consul_node]
        target_label: node
```

#### VPN Health Monitoring Script
```python
#!/usr/bin/env python3
# monitor_vpn_health.py

import subprocess
import json
import requests
from datetime import datetime

def check_wireguard_status():
    try:
        result = subprocess.run(['wg', 'show', 'wg-practice', 'dump'], 
                              capture_output=True, text=True)
        lines = result.stdout.strip().split('\n')[1:]  # Skip interface line
        
        peers = []
        for line in lines:
            fields = line.split('\t')
            peer = {
                'public_key': fields[0][:8] + '...',
                'endpoint': fields[2],
                'last_handshake': int(fields[4]),
                'rx_bytes': int(fields[5]),
                'tx_bytes': int(fields[6]),
                'status': 'connected' if int(fields[4]) > 0 else 'disconnected'
            }
            peers.append(peer)
        
        return {'status': 'ok', 'peers': peers}
    except Exception as e:
        return {'status': 'error', 'message': str(e)}

def check_service_health():
    services = {
        'consul': 'http://10.0.0.1:8500/v1/status/leader',
        'api': 'http://localhost:5000/health',
        'ai': 'http://localhost:8000/health'
    }
    
    health = {}
    for name, url in services.items():
        try:
            resp = requests.get(url, timeout=5)
            health[name] = 'healthy' if resp.status_code == 200 else 'unhealthy'
        except:
            health[name] = 'unreachable'
    
    return health

def send_alert(message, severity='warning'):
    # Send to practice alerting system
    webhook_url = 'https://alerts.lawfirm.internal/webhook'
    payload = {
        'text': message,
        'severity': severity,
        'source': 'vpn-monitor',
        'timestamp': datetime.utcnow().isoformat()
    }
    requests.post(webhook_url, json=payload)

if __name__ == '__main__':
    vpn_status = check_wireguard_status()
    service_health = check_service_health()
    
    # Check for issues
    if vpn_status['status'] != 'ok':
        send_alert(f"VPN Error: {vpn_status.get('message')}", 'critical')
    
    disconnected_peers = [p for p in vpn_status.get('peers', []) 
                         if p['status'] == 'disconnected']
    if disconnected_peers:
        send_alert(f"{len(disconnected_peers)} peers disconnected", 'warning')
    
    unhealthy_services = [s for s, status in service_health.items() 
                         if status != 'healthy']
    if unhealthy_services:
        send_alert(f"Services unhealthy: {', '.join(unhealthy_services)}", 'critical')
```

## Deployment Checklist

### Initial Setup
- [ ] Generate WireGuard keys for all attorneys
- [ ] Configure central gateway with static IP/DDNS
- [ ] Set up firewall rules on all nodes
- [ ] Deploy Consul for service discovery
- [ ] Configure automated backups

### Per-Attorney Setup
- [ ] Install WireGuard and configure VPN
- [ ] Deploy 2d Chair stack with VPN settings
- [ ] Register services with Consul
- [ ] Test connectivity to other nodes
- [ ] Configure case sharing permissions

### Security Verification
- [ ] Verify encryption of all VPN traffic
- [ ] Test firewall rules block unauthorized access
- [ ] Confirm case sharing requires authentication
- [ ] Validate attorney-client privilege protections
- [ ] Test backup and recovery procedures

### Monitoring Setup
- [ ] Deploy Prometheus/Grafana stack
- [ ] Configure VPN health monitoring
- [ ] Set up alerting for critical issues
- [ ] Create runbooks for common problems
- [ ] Schedule regular security audits

## Troubleshooting Guide

### Common Issues

1. **VPN Connection Drops**
   ```bash
   # Check WireGuard status
   sudo wg show wg-practice
   
   # Restart interface
   sudo wg-quick down wg-practice
   sudo wg-quick up wg-practice
   
   # Check logs
   sudo journalctl -u wg-quick@wg-practice -f
   ```

2. **Service Discovery Failures**
   ```bash
   # Check Consul status
   consul members
   
   # Re-register service
   python3 /opt/2dchair/scripts/register_service.py
   
   # Query services
   curl http://10.0.0.1:8500/v1/catalog/service/2dchair-api
   ```

3. **Case Sharing Issues**
   ```sql
   -- Check replication status
   SELECT * FROM pg_stat_replication;
   SELECT * FROM pg_subscription;
   
   -- Check sharing permissions
   SELECT * FROM case_shares WHERE case_id = 'xxx';
   ```

4. **Performance Problems**
   ```bash
   # Check network latency
   ping -c 10 10.0.0.1
   
   # Test bandwidth
   iperf3 -c 10.0.0.1
   
   # Monitor resource usage
   docker stats
   ```

## Best Practices

1. **Key Management**
   - Rotate WireGuard keys quarterly
   - Use unique pre-shared keys per peer
   - Store keys in secure key management system

2. **Network Hygiene**
   - Regular security scans of all nodes
   - Monitor for unusual traffic patterns
   - Keep WireGuard and all software updated

3. **Data Governance**
   - Clear policies on case sharing
   - Regular audits of shared data
   - Automated cleanup of old shared cases

4. **Disaster Recovery**
   - Test failover procedures monthly
   - Maintain off-site encrypted backups
   - Document recovery procedures

---

This architecture provides a secure, scalable foundation for connecting 2d Chair instances across a legal practice while maintaining the highest standards of security and attorney-client privilege.