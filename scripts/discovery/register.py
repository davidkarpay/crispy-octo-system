#!/usr/bin/env python3
"""
2d Chair Service Discovery Registration Script

This script registers the local 2d Chair instance with the practice's
service discovery system (Consul) for VPN mesh networking.
"""

import os
import sys
import json
import time
import socket
import requests
import logging
from typing import Dict, List, Optional

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class ServiceDiscovery:
    def __init__(self):
        self.consul_url = os.getenv('DISCOVERY_URL', 'http://10.0.0.1:8500')
        self.node_ip = os.getenv('VPN_NODE_IP', self.get_local_ip())
        self.attorney_id = os.getenv('ATTORNEY_ID', 'attorney-unknown')
        self.practice_name = os.getenv('PRACTICE_NAME', 'Unknown Practice')
        self.node_id = os.getenv('NODE_ID', 'standalone')
        
        # Service definitions
        self.services = [
            {
                'ID': f'{self.attorney_id}-api',
                'Name': '2dchair-api',
                'Address': self.node_ip,
                'Port': 3001,
                'Tags': ['api', 'backend', self.attorney_id, self.node_id],
                'Check': {
                    'HTTP': f'http://{self.node_ip}:3001/health',
                    'Interval': '30s',
                    'Timeout': '10s'
                },
                'Meta': {
                    'attorney_id': self.attorney_id,
                    'practice_name': self.practice_name,
                    'node_id': self.node_id,
                    'version': self.get_version()
                }
            },
            {
                'ID': f'{self.attorney_id}-ai',
                'Name': '2dchair-ai',
                'Address': self.node_ip,
                'Port': 8000,
                'Tags': ['ai', 'ml', self.attorney_id, self.node_id],
                'Check': {
                    'HTTP': f'http://{self.node_ip}:8000/health',
                    'Interval': '30s',
                    'Timeout': '10s'
                },
                'Meta': {
                    'attorney_id': self.attorney_id,
                    'practice_name': self.practice_name,
                    'node_id': self.node_id,
                    'version': self.get_version()
                }
            },
            {
                'ID': f'{self.attorney_id}-frontend',
                'Name': '2dchair-frontend',
                'Address': self.node_ip,
                'Port': 3000,
                'Tags': ['frontend', 'web', self.attorney_id, self.node_id],
                'Check': {
                    'HTTP': f'http://{self.node_ip}:3000',
                    'Interval': '30s',
                    'Timeout': '10s'
                },
                'Meta': {
                    'attorney_id': self.attorney_id,
                    'practice_name': self.practice_name,
                    'node_id': self.node_id,
                    'version': self.get_version()
                }
            }
        ]
    
    def get_local_ip(self) -> str:
        """Get the local IP address"""
        try:
            # Connect to a remote address to determine local IP
            s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
            s.connect(("8.8.8.8", 80))
            ip = s.getsockname()[0]
            s.close()
            return ip
        except Exception:
            return "127.0.0.1"
    
    def get_version(self) -> str:
        """Get the application version"""
        try:
            with open('/app/VERSION', 'r') as f:
                return f.read().strip()
        except:
            return 'unknown'
    
    def check_consul_health(self) -> bool:
        """Check if Consul is available"""
        try:
            response = requests.get(f'{self.consul_url}/v1/status/leader', timeout=5)
            return response.status_code == 200
        except:
            return False
    
    def register_service(self, service: Dict) -> bool:
        """Register a single service with Consul"""
        try:
            url = f'{self.consul_url}/v1/agent/service/register'
            response = requests.put(url, json=service, timeout=10)
            
            if response.status_code == 200:
                logger.info(f"Successfully registered service: {service['Name']} ({service['ID']})")
                return True
            else:
                logger.error(f"Failed to register service {service['Name']}: {response.status_code}")
                return False
        except Exception as e:
            logger.error(f"Error registering service {service['Name']}: {e}")
            return False
    
    def deregister_service(self, service_id: str) -> bool:
        """Deregister a service from Consul"""
        try:
            url = f'{self.consul_url}/v1/agent/service/deregister/{service_id}'
            response = requests.put(url, timeout=10)
            
            if response.status_code == 200:
                logger.info(f"Successfully deregistered service: {service_id}")
                return True
            else:
                logger.error(f"Failed to deregister service {service_id}: {response.status_code}")
                return False
        except Exception as e:
            logger.error(f"Error deregistering service {service_id}: {e}")
            return False
    
    def register_all_services(self) -> bool:
        """Register all services"""
        logger.info(f"Registering services for attorney: {self.attorney_id}")
        logger.info(f"Node IP: {self.node_ip}")
        logger.info(f"Consul URL: {self.consul_url}")
        
        success_count = 0
        for service in self.services:
            if self.register_service(service):
                success_count += 1
        
        if success_count == len(self.services):
            logger.info("All services registered successfully")
            return True
        else:
            logger.error(f"Only {success_count}/{len(self.services)} services registered")
            return False
    
    def deregister_all_services(self) -> bool:
        """Deregister all services"""
        logger.info(f"Deregistering services for attorney: {self.attorney_id}")
        
        success_count = 0
        for service in self.services:
            if self.deregister_service(service['ID']):
                success_count += 1
        
        if success_count == len(self.services):
            logger.info("All services deregistered successfully")
            return True
        else:
            logger.error(f"Only {success_count}/{len(self.services)} services deregistered")
            return False
    
    def list_services(self) -> List[Dict]:
        """List all registered services"""
        try:
            url = f'{self.consul_url}/v1/agent/services'
            response = requests.get(url, timeout=10)
            
            if response.status_code == 200:
                return list(response.json().values())
            else:
                logger.error(f"Failed to list services: {response.status_code}")
                return []
        except Exception as e:
            logger.error(f"Error listing services: {e}")
            return []
    
    def find_practice_members(self) -> List[Dict]:
        """Find other practice members"""
        try:
            url = f'{self.consul_url}/v1/catalog/service/2dchair-api'
            response = requests.get(url, timeout=10)
            
            if response.status_code == 200:
                services = response.json()
                # Filter out self
                return [s for s in services if s.get('ServiceMeta', {}).get('attorney_id') != self.attorney_id]
            else:
                logger.error(f"Failed to find practice members: {response.status_code}")
                return []
        except Exception as e:
            logger.error(f"Error finding practice members: {e}")
            return []
    
    def health_check_loop(self):
        """Continuous health check and re-registration loop"""
        logger.info("Starting health check loop...")
        
        while True:
            try:
                if not self.check_consul_health():
                    logger.warning("Consul is not available")
                    time.sleep(30)
                    continue
                
                # Check if services are still registered
                registered_services = self.list_services()
                our_service_ids = [s['ID'] for s in self.services]
                registered_ids = [s['ID'] for s in registered_services]
                
                missing_services = set(our_service_ids) - set(registered_ids)
                
                if missing_services:
                    logger.warning(f"Services missing from registry: {missing_services}")
                    self.register_all_services()
                
                time.sleep(60)  # Check every minute
                
            except KeyboardInterrupt:
                logger.info("Health check loop interrupted")
                break
            except Exception as e:
                logger.error(f"Error in health check loop: {e}")
                time.sleep(30)

def main():
    """Main entry point"""
    if len(sys.argv) < 2:
        print("Usage: register.py [register|deregister|list|discover|health]")
        sys.exit(1)
    
    command = sys.argv[1].lower()
    discovery = ServiceDiscovery()
    
    # Check if VPN is enabled
    if os.getenv('VPN_ENABLED', 'false').lower() != 'true':
        logger.info("VPN not enabled, skipping service discovery")
        sys.exit(0)
    
    # Check Consul availability
    if not discovery.check_consul_health():
        logger.error("Consul is not available")
        sys.exit(1)
    
    if command == 'register':
        if discovery.register_all_services():
            logger.info("Registration completed successfully")
        else:
            logger.error("Registration failed")
            sys.exit(1)
    
    elif command == 'deregister':
        if discovery.deregister_all_services():
            logger.info("Deregistration completed successfully")
        else:
            logger.error("Deregistration failed")
            sys.exit(1)
    
    elif command == 'list':
        services = discovery.list_services()
        print(json.dumps(services, indent=2))
    
    elif command == 'discover':
        members = discovery.find_practice_members()
        print("Practice members:")
        for member in members:
            meta = member.get('ServiceMeta', {})
            print(f"  - {meta.get('attorney_id', 'unknown')} at {member['ServiceAddress']}:{member['ServicePort']}")
    
    elif command == 'health':
        discovery.health_check_loop()
    
    else:
        print(f"Unknown command: {command}")
        sys.exit(1)

if __name__ == '__main__':
    main()