#!/usr/bin/env python3
"""
VPN Network Monitor for 2d Chair Practice Network

Monitors WireGuard VPN connections and reports status to Consul
"""

import os
import sys
import json
import time
import subprocess
import requests
import logging
from datetime import datetime
from typing import Dict, List, Optional

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

class VPNMonitor:
    def __init__(self):
        self.interface = os.getenv('VPN_INTERFACE', 'wg0')
        self.consul_url = os.getenv('CONSUL_URL', 'http://consul:8500')
        self.webhook_url = os.getenv('ALERT_WEBHOOK_URL')
        self.check_interval = int(os.getenv('CHECK_INTERVAL', '60'))
        
    def get_wireguard_status(self) -> Dict:
        """Get WireGuard interface status"""
        try:
            # Get interface info
            result = subprocess.run(
                ['wg', 'show', self.interface, 'dump'],
                capture_output=True,
                text=True,
                timeout=10
            )
            
            if result.returncode != 0:
                return {'status': 'down', 'peers': []}
            
            lines = result.stdout.strip().split('\n')
            if not lines or not lines[0]:
                return {'status': 'down', 'peers': []}
            
            # Parse interface line
            interface_data = lines[0].split('\t')
            interface_info = {
                'private_key': interface_data[0][:8] + '...',
                'public_key': interface_data[1][:8] + '...',
                'listen_port': interface_data[2] if len(interface_data) > 2 else 'N/A',
                'fwmark': interface_data[3] if len(interface_data) > 3 else 'N/A'
            }
            
            # Parse peer lines
            peers = []
            for line in lines[1:]:
                if not line:
                    continue
                    
                peer_data = line.split('\t')
                if len(peer_data) >= 6:
                    last_handshake = int(peer_data[4]) if peer_data[4] != '0' else 0
                    peer = {
                        'public_key': peer_data[0][:8] + '...',
                        'preshared_key': 'yes' if peer_data[1] != '(none)' else 'no',
                        'endpoint': peer_data[2],
                        'allowed_ips': peer_data[3],
                        'last_handshake': last_handshake,
                        'last_handshake_human': datetime.fromtimestamp(last_handshake).isoformat() if last_handshake > 0 else 'never',
                        'rx_bytes': int(peer_data[5]),
                        'tx_bytes': int(peer_data[6]),
                        'persistent_keepalive': peer_data[7] if len(peer_data) > 7 else 'off',
                        'status': 'connected' if last_handshake > 0 and (time.time() - last_handshake) < 180 else 'disconnected'
                    }
                    peers.append(peer)
            
            return {
                'status': 'up',
                'interface': interface_info,
                'peers': peers,
                'total_peers': len(peers),
                'connected_peers': len([p for p in peers if p['status'] == 'connected']),
                'timestamp': datetime.now().isoformat()
            }
            
        except Exception as e:
            logger.error(f"Error getting WireGuard status: {e}")
            return {'status': 'error', 'error': str(e)}
    
    def check_network_connectivity(self) -> Dict:
        """Check connectivity to practice network"""
        connectivity = {
            'consul': False,
            'gateway': False,
            'practice_members': []
        }
        
        # Check Consul
        try:
            response = requests.get(f'{self.consul_url}/v1/status/leader', timeout=5)
            connectivity['consul'] = response.status_code == 200
        except:
            pass
        
        # Check gateway (assuming 10.0.0.1)
        try:
            result = subprocess.run(['ping', '-c', '1', '-W', '3', '10.0.0.1'], 
                                  capture_output=True, timeout=10)
            connectivity['gateway'] = result.returncode == 0
        except:
            pass
        
        # Check practice members
        if connectivity['consul']:
            try:
                response = requests.get(f'{self.consul_url}/v1/catalog/service/2dchair-api', timeout=5)
                if response.status_code == 200:
                    services = response.json()
                    for service in services:
                        member_ip = service['ServiceAddress']
                        try:
                            result = subprocess.run(['ping', '-c', '1', '-W', '3', member_ip],
                                                  capture_output=True, timeout=5)
                            connectivity['practice_members'].append({
                                'attorney_id': service.get('ServiceMeta', {}).get('attorney_id', 'unknown'),
                                'ip': member_ip,
                                'reachable': result.returncode == 0
                            })
                        except:
                            connectivity['practice_members'].append({
                                'attorney_id': service.get('ServiceMeta', {}).get('attorney_id', 'unknown'),
                                'ip': member_ip,
                                'reachable': False
                            })
            except:
                pass
        
        return connectivity
    
    def report_status_to_consul(self, status: Dict):
        """Report VPN status to Consul KV store"""
        try:
            key = f"vpn/status/{os.getenv('ATTORNEY_ID', 'unknown')}"
            response = requests.put(
                f'{self.consul_url}/v1/kv/{key}',
                json=status,
                timeout=5
            )
            if response.status_code == 200:
                logger.debug("Status reported to Consul")
            else:
                logger.warning(f"Failed to report to Consul: {response.status_code}")
        except Exception as e:
            logger.error(f"Error reporting to Consul: {e}")
    
    def send_alert(self, message: str, severity: str = 'warning'):
        """Send alert notification"""
        if not self.webhook_url:
            return
        
        try:
            payload = {
                'text': message,
                'severity': severity,
                'source': 'vpn-monitor',
                'attorney_id': os.getenv('ATTORNEY_ID', 'unknown'),
                'timestamp': datetime.now().isoformat()
            }
            
            response = requests.post(self.webhook_url, json=payload, timeout=5)
            if response.status_code == 200:
                logger.info(f"Alert sent: {message}")
            else:
                logger.warning(f"Failed to send alert: {response.status_code}")
        except Exception as e:
            logger.error(f"Error sending alert: {e}")
    
    def analyze_and_alert(self, vpn_status: Dict, connectivity: Dict):
        """Analyze status and send alerts if necessary"""
        alerts = []
        
        # Check VPN interface
        if vpn_status['status'] != 'up':
            alerts.append(('critical', f"VPN interface {self.interface} is down"))
        
        # Check peer connections
        if vpn_status['status'] == 'up':
            total_peers = vpn_status.get('total_peers', 0)
            connected_peers = vpn_status.get('connected_peers', 0)
            
            if total_peers > 0 and connected_peers == 0:
                alerts.append(('critical', "No VPN peers connected"))
            elif connected_peers < total_peers:
                disconnected = total_peers - connected_peers
                alerts.append(('warning', f"{disconnected} VPN peers disconnected"))
        
        # Check Consul connectivity
        if not connectivity['consul']:
            alerts.append(('critical', "Cannot reach Consul service discovery"))
        
        # Check gateway connectivity
        if not connectivity['gateway']:
            alerts.append(('critical', "Cannot reach VPN gateway"))
        
        # Check practice member connectivity
        unreachable_members = [m for m in connectivity['practice_members'] if not m['reachable']]
        if unreachable_members:
            member_names = [m['attorney_id'] for m in unreachable_members]
            alerts.append(('warning', f"Cannot reach practice members: {', '.join(member_names)}"))
        
        # Send alerts
        for severity, message in alerts:
            self.send_alert(message, severity)
    
    def run_monitoring_loop(self):
        """Main monitoring loop"""
        logger.info(f"Starting VPN monitoring for interface {self.interface}")
        logger.info(f"Check interval: {self.check_interval} seconds")
        
        while True:
            try:
                # Get VPN status
                vpn_status = self.get_wireguard_status()
                logger.info(f"VPN Status: {vpn_status['status']}")
                
                if vpn_status['status'] == 'up':
                    logger.info(f"Peers: {vpn_status['connected_peers']}/{vpn_status['total_peers']} connected")
                
                # Check network connectivity
                connectivity = self.check_network_connectivity()
                logger.info(f"Consul: {'✓' if connectivity['consul'] else '✗'}, "
                           f"Gateway: {'✓' if connectivity['gateway'] else '✗'}")
                
                # Combined status
                combined_status = {
                    'vpn': vpn_status,
                    'connectivity': connectivity,
                    'last_check': datetime.now().isoformat()
                }
                
                # Report to Consul
                self.report_status_to_consul(combined_status)
                
                # Analyze and send alerts
                self.analyze_and_alert(vpn_status, connectivity)
                
                time.sleep(self.check_interval)
                
            except KeyboardInterrupt:
                logger.info("Monitoring stopped by user")
                break
            except Exception as e:
                logger.error(f"Error in monitoring loop: {e}")
                time.sleep(30)  # Wait before retrying

def main():
    """Main entry point"""
    monitor = VPNMonitor()
    
    if len(sys.argv) > 1 and sys.argv[1] == 'once':
        # Run once for testing
        vpn_status = monitor.get_wireguard_status()
        connectivity = monitor.check_network_connectivity()
        
        print("VPN Status:")
        print(json.dumps(vpn_status, indent=2))
        print("\nConnectivity:")
        print(json.dumps(connectivity, indent=2))
    else:
        # Run monitoring loop
        monitor.run_monitoring_loop()

if __name__ == '__main__':
    main()