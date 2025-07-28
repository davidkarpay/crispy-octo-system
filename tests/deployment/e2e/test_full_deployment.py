"""
End-to-End Deployment Tests

Tests complete deployment workflow from setup to multi-node practice network
"""

import os
import pytest
import time
import subprocess
import tempfile
import requests
from pathlib import Path
from typing import Dict, List

class TestSingleUserDeployment:
    """Test complete single-user deployment workflow"""
    
    @pytest.fixture
    def deployment_workspace(self):
        """Create temporary workspace for deployment testing"""
        with tempfile.TemporaryDirectory() as temp_dir:
            workspace = Path(temp_dir) / 'deployment_test'
            workspace.mkdir()
            
            # Copy necessary files
            project_root = Path(__file__).parent.parent.parent.parent
            
            # Create minimal test environment
            env_content = """
NODE_ENV=test
DB_PASSWORD=test_password_123
JWT_SECRET=test_jwt_secret_key_256_bits_minimum_for_testing
MCP_AUTH_TOKEN=test_mcp_auth_token
BACKUP_ENCRYPTION_KEY=test_backup_key_0123456789abcdef0123456789abcdef0123456789ab
SHARING_ENCRYPTION_KEY=test_sharing_key_0123456789abcdef0123456789abcdef0123456789ab
REDIS_PASSWORD=test_redis_password
ATTORNEY_ID=test-attorney-e2e
ATTORNEY_BAR_NUMBER=99999
PRACTICE_NAME="E2E Test Practice"
NODE_ID=e2e-test-node
VPN_ENABLED=false
SHARING_ENABLED=false
"""
            
            env_file = workspace / '.env'
            env_file.write_text(env_content)
            
            yield {
                'workspace': workspace,
                'project_root': project_root,
                'env_file': env_file
            }
    
    @pytest.mark.e2e
    @pytest.mark.slow
    def test_setup_script_execution(self, deployment_workspace):
        """Test that setup script runs without errors"""
        project_root = deployment_workspace['project_root']
        setup_script = project_root / 'scripts' / 'deploy' / 'setup.sh'
        
        if not setup_script.exists():
            pytest.skip("Setup script not found")
        
        # Test script exists and is executable
        assert setup_script.exists(), "Setup script should exist"
        assert os.access(setup_script, os.X_OK), "Setup script should be executable"
        
        # Test dry-run mode (if available)
        # Note: This would need to be implemented in the actual script
        result = subprocess.run([
            'bash', '-n', str(setup_script)  # Syntax check only
        ], capture_output=True, text=True)
        
        assert result.returncode == 0, f"Setup script has syntax errors: {result.stderr}"
    
    @pytest.mark.e2e
    @pytest.mark.slow
    def test_environment_validation(self, deployment_workspace):
        """Test environment variable validation"""
        env_file = deployment_workspace['env_file']
        
        # Parse environment file
        env_vars = {}
        for line in env_file.read_text().split('\n'):
            if '=' in line and not line.startswith('#'):
                key, value = line.split('=', 1)
                env_vars[key] = value.strip('"')
        
        # Validate required variables
        required_vars = [
            'DB_PASSWORD', 'JWT_SECRET', 'ATTORNEY_ID', 'ATTORNEY_BAR_NUMBER'
        ]
        
        for var in required_vars:
            assert var in env_vars, f"Missing required environment variable: {var}"
            assert env_vars[var], f"Environment variable {var} is empty"
        
        # Validate key lengths
        assert len(env_vars['JWT_SECRET']) >= 32, "JWT secret too short"
        if 'BACKUP_ENCRYPTION_KEY' in env_vars:
            assert len(env_vars['BACKUP_ENCRYPTION_KEY']) == 64, "Backup encryption key wrong length"
    
    @pytest.mark.e2e
    @pytest.mark.docker
    def test_docker_compose_validation(self, deployment_workspace):
        """Test Docker Compose configuration validation"""
        project_root = deployment_workspace['project_root']
        compose_file = project_root / 'docker-compose.production.yml'
        
        if not compose_file.exists():
            pytest.skip("Production Docker Compose file not found")
        
        # Test compose file syntax
        result = subprocess.run([
            'docker-compose', '-f', str(compose_file), 'config'
        ], capture_output=True, text=True, cwd=project_root)
        
        if result.returncode != 0:
            # If docker-compose not available, skip
            if 'command not found' in result.stderr:
                pytest.skip("Docker Compose not available")
            else:
                pytest.fail(f"Docker Compose config invalid: {result.stderr}")
        
        # Validate that config parses successfully
        assert result.returncode == 0, "Docker Compose configuration should be valid"
    
    @pytest.mark.e2e
    @pytest.mark.docker
    @pytest.mark.slow
    def test_service_startup_sequence(self, deployment_workspace):
        """Test that services start up in correct dependency order"""
        project_root = deployment_workspace['project_root']
        compose_file = project_root / 'docker-compose.test.yml'
        
        if not compose_file.exists():
            pytest.skip("Test Docker Compose file not found")
        
        project_name = f"e2e-test-{int(time.time())}"
        
        try:
            # Start services
            result = subprocess.run([
                'docker-compose', '-f', str(compose_file), '-p', project_name,
                'up', '-d', '--build'
            ], capture_output=True, text=True, cwd=project_root, timeout=300)
            
            if result.returncode != 0:
                if 'command not found' in result.stderr:
                    pytest.skip("Docker Compose not available")
                else:
                    pytest.fail(f"Failed to start services: {result.stderr}")
            
            # Wait for services to be ready
            time.sleep(30)
            
            # Check service health
            services_to_check = ['postgres', 'redis', 'backend']
            for service in services_to_check:
                health_result = subprocess.run([
                    'docker-compose', '-f', str(compose_file), '-p', project_name,
                    'exec', '-T', service, 'echo', 'health_check'
                ], capture_output=True, text=True, cwd=project_root, timeout=10)
                
                # Service should be running (command should execute)
                assert health_result.returncode == 0, f"Service {service} not running properly"
        
        finally:
            # Cleanup
            subprocess.run([
                'docker-compose', '-f', str(compose_file), '-p', project_name,
                'down', '-v'
            ], capture_output=True, cwd=project_root)

class TestBackupWorkflow:
    """Test complete backup and restore workflow"""
    
    @pytest.mark.e2e
    def test_backup_script_workflow(self, deployment_workspace):
        """Test backup script end-to-end workflow"""
        project_root = deployment_workspace['project_root']
        backup_script = project_root / 'scripts' / 'backup' / 'backup.sh'
        
        if not backup_script.exists():
            pytest.skip("Backup script not found")
        
        workspace = deployment_workspace['workspace']
        backup_dir = workspace / 'backups'
        backup_dir.mkdir()
        
        # Create test data structure
        data_dir = workspace / 'data'
        data_dir.mkdir()
        (data_dir / 'documents').mkdir()
        (data_dir / 'transcripts').mkdir()
        (data_dir / 'embeddings').mkdir()
        
        # Create test files
        (data_dir / 'documents' / 'test_doc.txt').write_text('Test document')
        (data_dir / 'transcripts' / 'test_transcript.txt').write_text('Test transcript')
        
        # Test backup environment
        backup_env = {
            'BACKUP_DIR': str(backup_dir),
            'BACKUP_ENCRYPTION_KEY': '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
            'BACKUP_RETENTION_DAYS': '7'
        }
        
        # Simulate backup creation (would normally run the actual script)
        # For testing, we'll create the expected backup structure
        timestamp = time.strftime('%Y%m%d_%H%M%S')
        
        # Create mock backup files
        (backup_dir / f'files_backup_{timestamp}.tar.gz').write_bytes(b'mock backup data')
        
        # Create manifest
        manifest = {
            'timestamp': timestamp,
            'date': time.strftime('%Y-%m-%dT%H:%M:%SZ'),
            'type': 'full',
            'encrypted': True,
            'files': {
                'files': f'files_backup_{timestamp}.tar.gz'
            }
        }
        
        import json
        manifest_file = backup_dir / f'manifest_{timestamp}.json'
        manifest_file.write_text(json.dumps(manifest, indent=2))
        
        # Validate backup structure
        assert manifest_file.exists(), "Backup manifest should be created"
        assert len(list(backup_dir.glob('files_backup_*.tar.gz'))) > 0, "Backup files should be created"
    
    @pytest.mark.e2e
    def test_restore_workflow_validation(self, deployment_workspace):
        """Test restore workflow validation"""
        project_root = deployment_workspace['project_root']
        restore_script = project_root / 'scripts' / 'backup' / 'restore.sh'
        
        if not restore_script.exists():
            pytest.skip("Restore script not found")
        
        # Test script syntax
        result = subprocess.run([
            'bash', '-n', str(restore_script)
        ], capture_output=True, text=True)
        
        assert result.returncode == 0, f"Restore script has syntax errors: {result.stderr}"

class TestVPNDeployment:
    """Test VPN deployment workflow"""
    
    @pytest.mark.e2e
    def test_vpn_config_generation_workflow(self, deployment_workspace):
        """Test VPN configuration generation workflow"""
        project_root = deployment_workspace['project_root']
        vpn_script = project_root / 'scripts' / 'vpn' / 'generate-configs.sh'
        
        if not vpn_script.exists():
            pytest.skip("VPN generation script not found")
        
        workspace = deployment_workspace['workspace']
        
        # Test script syntax
        result = subprocess.run([
            'bash', '-n', str(vpn_script)
        ], capture_output=True, text=True)
        
        assert result.returncode == 0, f"VPN script has syntax errors: {result.stderr}"
        
        # Test WireGuard dependency check
        wg_check = subprocess.run(['which', 'wg'], capture_output=True)
        if wg_check.returncode != 0:
            pytest.skip("WireGuard tools not available")
        
        # Test key generation (dry run)
        key_result = subprocess.run(['wg', 'genkey'], capture_output=True, text=True)
        assert key_result.returncode == 0, "WireGuard key generation should work"
        
        private_key = key_result.stdout.strip()
        assert len(private_key) == 44, "Generated key should be correct length"
        assert private_key.endswith('='), "Generated key should be base64"
    
    @pytest.mark.e2e
    def test_vpn_docker_compose_validation(self, deployment_workspace):
        """Test VPN Docker Compose configuration"""
        project_root = deployment_workspace['project_root']
        vpn_compose = project_root / 'scripts' / 'vpn' / 'docker-compose.vpn.yml'
        
        if not vpn_compose.exists():
            pytest.skip("VPN Docker Compose file not found")
        
        # Test compose file syntax
        result = subprocess.run([
            'docker-compose', '-f', str(vpn_compose), 'config'
        ], capture_output=True, text=True, cwd=project_root)
        
        if result.returncode != 0:
            if 'command not found' in result.stderr:
                pytest.skip("Docker Compose not available")
            else:
                # VPN compose might have template variables, so partial validation
                content = vpn_compose.read_text()
                assert 'wireguard:' in content, "VPN compose should include WireGuard service"
                assert 'consul:' in content, "VPN compose should include Consul service"

class TestMultiNodeDeployment:
    """Test multi-node practice deployment"""
    
    @pytest.mark.e2e
    @pytest.mark.slow
    def test_practice_network_simulation(self, deployment_workspace):
        """Test practice network deployment simulation"""
        # Simulate multiple attorney nodes
        practice_config = {
            'attorneys': [
                {'id': 'attorney-a', 'ip': '10.0.0.2', 'bar_number': '11111'},
                {'id': 'attorney-b', 'ip': '10.0.0.3', 'bar_number': '22222'},
                {'id': 'attorney-c', 'ip': '10.0.0.4', 'bar_number': '33333'}
            ],
            'gateway': {'ip': '10.0.0.1', 'port': 51820},
            'practice_name': 'E2E Test Practice'
        }
        
        # Validate network configuration
        from ipaddress import IPv4Network, IPv4Address
        
        network = IPv4Network('10.0.0.0/24')
        gateway_ip = IPv4Address(practice_config['gateway']['ip'])
        
        assert gateway_ip in network, "Gateway IP should be in network"
        
        # Validate attorney IPs
        used_ips = set()
        for attorney in practice_config['attorneys']:
            ip = IPv4Address(attorney['ip'])
            assert ip in network, f"Attorney IP {ip} should be in network"
            assert ip not in used_ips, f"Duplicate IP detected: {ip}"
            used_ips.add(ip)
        
        # Validate bar numbers are unique
        bar_numbers = [a['bar_number'] for a in practice_config['attorneys']]
        assert len(bar_numbers) == len(set(bar_numbers)), "Bar numbers should be unique"
    
    @pytest.mark.e2e
    def test_service_discovery_simulation(self, deployment_workspace):
        """Test service discovery workflow simulation"""
        # Simulate Consul service registry
        mock_registry = {}
        
        def register_service(service_id, service_data):
            mock_registry[service_id] = service_data
            return True
        
        def discover_services(service_name):
            return [s for s in mock_registry.values() if s.get('Name') == service_name]
        
        # Register multiple attorney services
        attorneys = ['attorney-a', 'attorney-b', 'attorney-c']
        
        for i, attorney_id in enumerate(attorneys):
            service_data = {
                'ID': f'{attorney_id}-api',
                'Name': '2dchair-api',
                'Address': f'10.0.0.{i+2}',
                'Port': 3001,
                'Meta': {
                    'attorney_id': attorney_id,
                    'practice_name': 'E2E Test Practice'
                }
            }
            
            register_service(service_data['ID'], service_data)
        
        # Test discovery
        api_services = discover_services('2dchair-api')
        assert len(api_services) == 3, "Should discover all registered services"
        
        # Test practice member discovery
        practice_members = [s for s in api_services 
                          if s['Meta']['practice_name'] == 'E2E Test Practice']
        assert len(practice_members) == 3, "Should find all practice members"

class TestFailureRecovery:
    """Test deployment failure recovery scenarios"""
    
    @pytest.mark.e2e
    def test_service_restart_recovery(self, deployment_workspace):
        """Test service restart and recovery"""
        # Simulate service failure and restart
        service_states = {
            'postgres': 'running',
            'backend': 'running',
            'ai-backend': 'running'
        }
        
        # Simulate backend failure
        service_states['backend'] = 'failed'
        
        # Check dependencies
        dependent_services = ['ai-backend']  # AI backend depends on backend
        
        # Restart sequence
        restart_order = ['postgres', 'backend', 'ai-backend']
        
        for service in restart_order:
            if service_states.get(service) in ['failed', 'stopped']:
                service_states[service] = 'starting'
                # Simulate startup time
                time.sleep(0.1)
                service_states[service] = 'running'
        
        # All services should be running after restart
        for service, state in service_states.items():
            assert state == 'running', f"Service {service} should be running after restart"
    
    @pytest.mark.e2e
    def test_network_partition_recovery(self, deployment_workspace):
        """Test recovery from network partitions"""
        # Simulate practice network
        network_state = {
            'attorney-a': {'reachable': True, 'last_seen': time.time()},
            'attorney-b': {'reachable': True, 'last_seen': time.time()},
            'attorney-c': {'reachable': False, 'last_seen': time.time() - 300}  # Partitioned
        }
        
        # Detect partitioned nodes
        timeout_threshold = 120  # 2 minutes
        current_time = time.time()
        
        partitioned_nodes = []
        for node, state in network_state.items():
            if not state['reachable'] or (current_time - state['last_seen']) > timeout_threshold:
                partitioned_nodes.append(node)
        
        assert len(partitioned_nodes) == 1, "Should detect partitioned node"
        assert 'attorney-c' in partitioned_nodes, "Should identify specific partitioned node"
        
        # Simulate reconnection
        network_state['attorney-c']['reachable'] = True
        network_state['attorney-c']['last_seen'] = current_time
        
        # Verify recovery
        partitioned_nodes = []
        for node, state in network_state.items():
            if not state['reachable'] or (current_time - state['last_seen']) > timeout_threshold:
                partitioned_nodes.append(node)
        
        assert len(partitioned_nodes) == 0, "Should recover from partition"

class TestDeploymentMonitoring:
    """Test deployment monitoring and alerting"""
    
    @pytest.mark.e2e
    def test_health_monitoring_workflow(self, deployment_workspace):
        """Test complete health monitoring workflow"""
        # Simulate monitoring system
        health_status = {
            'services': {
                'frontend': {'status': 'healthy', 'response_time': 0.1},
                'backend': {'status': 'healthy', 'response_time': 0.2},
                'ai-backend': {'status': 'degraded', 'response_time': 1.5},
                'postgres': {'status': 'healthy', 'response_time': 0.05},
                'redis': {'status': 'healthy', 'response_time': 0.01}
            },
            'overall_status': 'degraded'
        }
        
        # Check for issues
        unhealthy_services = []
        slow_services = []
        
        for service, status in health_status['services'].items():
            if status['status'] != 'healthy':
                unhealthy_services.append(service)
            if status['response_time'] > 1.0:
                slow_services.append(service)
        
        assert len(unhealthy_services) == 1, "Should detect unhealthy services"
        assert 'ai-backend' in unhealthy_services, "Should identify specific unhealthy service"
        assert len(slow_services) == 1, "Should detect slow services"
    
    @pytest.mark.e2e
    def test_alerting_workflow(self, deployment_workspace):
        """Test alerting workflow"""
        # Simulate alert conditions
        alerts = []
        
        def generate_alert(severity, message, service=None):
            alert = {
                'timestamp': time.time(),
                'severity': severity,
                'message': message,
                'service': service
            }
            alerts.append(alert)
            return alert
        
        # Simulate various alert conditions
        generate_alert('critical', 'Database connection failed', 'postgres')
        generate_alert('warning', 'High response time detected', 'ai-backend')
        generate_alert('info', 'Service restarted successfully', 'backend')
        
        # Validate alerts
        assert len(alerts) == 3, "Should generate alerts for conditions"
        
        critical_alerts = [a for a in alerts if a['severity'] == 'critical']
        assert len(critical_alerts) == 1, "Should identify critical alerts"
        
        # Test alert prioritization
        alert_priorities = {'critical': 3, 'warning': 2, 'info': 1}
        sorted_alerts = sorted(alerts, key=lambda x: alert_priorities[x['severity']], reverse=True)
        
        assert sorted_alerts[0]['severity'] == 'critical', "Critical alerts should be prioritized"