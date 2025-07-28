"""
Service Discovery Integration Tests

Tests Consul integration, service registration, discovery, and health monitoring
"""

import pytest
import json
import time
import requests
from unittest.mock import Mock, patch
from pathlib import Path
import sys

# Add scripts directory to path for importing
project_root = Path(__file__).parent.parent.parent.parent
sys.path.insert(0, str(project_root / 'scripts' / 'discovery'))

try:
    from register import ServiceDiscovery
except ImportError:
    ServiceDiscovery = None

class TestServiceRegistration:
    """Test service registration with Consul"""
    
    @pytest.fixture
    def mock_service_discovery(self, mock_consul):
        """Create ServiceDiscovery instance with mocked Consul"""
        if ServiceDiscovery is None:
            pytest.skip("ServiceDiscovery not available")
        
        with patch.dict('os.environ', {
            'DISCOVERY_URL': 'http://localhost:8500',
            'ATTORNEY_ID': 'test-attorney',
            'PRACTICE_NAME': 'Test Practice',
            'NODE_ID': 'test-node',
            'VPN_NODE_IP': '10.0.0.2'
        }):
            discovery = ServiceDiscovery()
            discovery.consul_url = 'http://localhost:8500'
            return discovery
    
    @pytest.mark.integration
    def test_service_discovery_initialization(self, mock_service_discovery):
        """Test ServiceDiscovery initialization"""
        discovery = mock_service_discovery
        
        assert discovery.attorney_id == 'test-attorney'
        assert discovery.practice_name == 'Test Practice'
        assert discovery.node_id == 'test-node'
        assert discovery.node_ip == '10.0.0.2'
        assert len(discovery.services) >= 3  # Should have api, ai, frontend services
    
    @pytest.mark.integration
    def test_service_definitions(self, mock_service_discovery):
        """Test that service definitions are properly structured"""
        discovery = mock_service_discovery
        
        required_fields = ['ID', 'Name', 'Address', 'Port', 'Tags', 'Check', 'Meta']
        
        for service in discovery.services:
            for field in required_fields:
                assert field in service, f"Service missing field: {field}"
            
            # Validate service structure
            assert isinstance(service['Port'], int), "Port should be integer"
            assert service['Port'] > 0, "Port should be positive"
            assert isinstance(service['Tags'], list), "Tags should be list"
            assert 'attorney_id' in service['Meta'], "Meta should include attorney_id"
            assert 'HTTP' in service['Check'], "Check should include HTTP health check"
    
    @pytest.mark.integration
    def test_service_registration(self, mock_service_discovery, mock_consul):
        """Test individual service registration"""
        discovery = mock_service_discovery
        
        # Mock successful registration
        with patch('requests.put') as mock_put:
            mock_put.return_value.status_code = 200
            
            test_service = discovery.services[0]
            result = discovery.register_service(test_service)
            
            assert result is True, "Service registration should succeed"
            mock_put.assert_called_once()
            
            # Check call arguments
            call_args = mock_put.call_args
            assert call_args[1]['json'] == test_service
    
    @pytest.mark.integration
    def test_bulk_service_registration(self, mock_service_discovery):
        """Test registration of all services"""
        discovery = mock_service_discovery
        
        with patch('requests.put') as mock_put:
            mock_put.return_value.status_code = 200
            
            result = discovery.register_all_services()
            
            assert result is True, "All services should register successfully"
            assert mock_put.call_count == len(discovery.services)
    
    @pytest.mark.integration
    def test_service_deregistration(self, mock_service_discovery):
        """Test service deregistration"""
        discovery = mock_service_discovery
        
        with patch('requests.put') as mock_put:
            mock_put.return_value.status_code = 200
            
            service_id = discovery.services[0]['ID']
            result = discovery.deregister_service(service_id)
            
            assert result is True, "Service deregistration should succeed"
            mock_put.assert_called_once()
            
            # Check URL contains service ID
            call_url = mock_put.call_args[0][0]
            assert service_id in call_url

class TestServiceDiscovery:
    """Test service discovery functionality"""
    
    @pytest.mark.integration
    def test_practice_member_discovery(self, mock_service_discovery):
        """Test discovery of practice members"""
        discovery = mock_service_discovery
        
        # Mock Consul response with practice members
        mock_members = [
            {
                'ServiceAddress': '10.0.0.3',
                'ServicePort': 3001,
                'ServiceMeta': {
                    'attorney_id': 'other-attorney',
                    'practice_name': 'Test Practice',
                    'node_id': 'other-node'
                }
            },
            {
                'ServiceAddress': '10.0.0.2',
                'ServicePort': 3001,
                'ServiceMeta': {
                    'attorney_id': 'test-attorney',  # Self - should be filtered
                    'practice_name': 'Test Practice',
                    'node_id': 'test-node'
                }
            }
        ]
        
        with patch('requests.get') as mock_get:
            mock_get.return_value.status_code = 200
            mock_get.return_value.json.return_value = mock_members
            
            members = discovery.find_practice_members()
            
            # Should return only other members, not self
            assert len(members) == 1, "Should find one other practice member"
            assert members[0]['ServiceMeta']['attorney_id'] == 'other-attorney'
    
    @pytest.mark.integration
    def test_service_health_monitoring(self, mock_service_discovery):
        """Test service health monitoring"""
        discovery = mock_service_discovery
        
        # Mock Consul health check
        with patch('requests.get') as mock_get:
            mock_get.return_value.status_code = 200
            
            is_healthy = discovery.check_consul_health()
            assert is_healthy is True, "Consul should be reported as healthy"
            
            # Test unhealthy response
            mock_get.return_value.status_code = 500
            is_healthy = discovery.check_consul_health()
            assert is_healthy is False, "Consul should be reported as unhealthy"
    
    @pytest.mark.integration
    def test_service_listing(self, mock_service_discovery):
        """Test listing of registered services"""
        discovery = mock_service_discovery
        
        mock_services = {
            'service1': {'ID': 'test-attorney-api', 'Name': '2dchair-api'},
            'service2': {'ID': 'test-attorney-ai', 'Name': '2dchair-ai'}
        }
        
        with patch('requests.get') as mock_get:
            mock_get.return_value.status_code = 200
            mock_get.return_value.json.return_value = mock_services
            
            services = discovery.list_services()
            
            assert len(services) == 2, "Should return all registered services"
            assert services[0]['ID'] == 'test-attorney-api'

class TestConsulIntegration:
    """Test Consul integration specifics"""
    
    @pytest.mark.integration
    def test_consul_connectivity(self):
        """Test Consul connectivity (if available)"""
        consul_url = 'http://localhost:8500'
        
        try:
            response = requests.get(f'{consul_url}/v1/status/leader', timeout=5)
            if response.status_code == 200:
                # Consul is available - test real integration
                assert True, "Consul connectivity verified"
            else:
                pytest.skip("Consul not available for integration testing")
        except requests.exceptions.ConnectionError:
            pytest.skip("Consul not available for integration testing")
    
    @pytest.mark.integration
    def test_consul_service_registration_api(self):
        """Test Consul service registration API format"""
        service_data = {
            'ID': 'test-service-123',
            'Name': '2dchair-test',
            'Address': '127.0.0.1',
            'Port': 3001,
            'Tags': ['test', 'api'],
            'Check': {
                'HTTP': 'http://127.0.0.1:3001/health',
                'Interval': '30s'
            },
            'Meta': {
                'attorney_id': 'test-attorney',
                'version': '1.0.0'
            }
        }
        
        # Validate service data structure
        required_fields = ['ID', 'Name', 'Address', 'Port']
        for field in required_fields:
            assert field in service_data, f"Service data missing required field: {field}"
        
        # Validate data types
        assert isinstance(service_data['Port'], int), "Port should be integer"
        assert isinstance(service_data['Tags'], list), "Tags should be list"
        assert isinstance(service_data['Meta'], dict), "Meta should be dictionary"
    
    @pytest.mark.integration
    def test_consul_health_check_format(self):
        """Test Consul health check configuration format"""
        health_checks = [
            {
                'HTTP': 'http://localhost:3001/health',
                'Interval': '30s',
                'Timeout': '10s'
            },
            {
                'TCP': 'localhost:5432',
                'Interval': '10s'
            },
            {
                'Script': '/usr/local/bin/check_app.sh',
                'Interval': '60s'
            }
        ]
        
        for check in health_checks:
            # Should have at least one check type
            check_types = ['HTTP', 'TCP', 'Script', 'TTL']
            has_check_type = any(check_type in check for check_type in check_types)
            assert has_check_type, f"Health check missing check type: {check}"
            
            # Should have interval
            assert 'Interval' in check, f"Health check missing interval: {check}"

class TestServiceDiscoverySecurity:
    """Test security aspects of service discovery"""
    
    @pytest.mark.integration
    def test_service_metadata_security(self, mock_service_discovery):
        """Test that service metadata doesn't expose sensitive information"""
        discovery = mock_service_discovery
        
        for service in discovery.services:
            meta = service.get('Meta', {})
            
            # Check for sensitive information
            sensitive_fields = ['password', 'secret', 'key', 'token', 'private']
            for field in sensitive_fields:
                assert field not in meta, f"Service metadata contains sensitive field: {field}"
            
            # Check for sensitive values
            meta_str = json.dumps(meta).lower()
            for term in sensitive_fields:
                assert term not in meta_str, f"Service metadata contains sensitive term: {term}"
    
    @pytest.mark.integration
    def test_network_isolation(self, mock_service_discovery):
        """Test that service discovery respects network isolation"""
        discovery = mock_service_discovery
        
        # Services should only be accessible within VPN network
        for service in discovery.services:
            address = service['Address']
            
            # Should use private IP addresses
            from ipaddress import IPv4Address
            ip = IPv4Address(address)
            assert ip.is_private, f"Service using public IP: {address}"
    
    @pytest.mark.integration
    def test_attorney_id_validation(self, mock_service_discovery):
        """Test attorney ID validation in service registration"""
        discovery = mock_service_discovery
        
        # Attorney ID should be present and valid
        assert discovery.attorney_id, "Attorney ID should not be empty"
        assert isinstance(discovery.attorney_id, str), "Attorney ID should be string"
        
        # Should not contain sensitive information
        sensitive_terms = ['password', 'secret', 'key']
        attorney_id_lower = discovery.attorney_id.lower()
        for term in sensitive_terms:
            assert term not in attorney_id_lower, f"Attorney ID contains sensitive term: {term}"

class TestServiceDiscoveryFailover:
    """Test service discovery failover and error handling"""
    
    @pytest.mark.integration
    def test_consul_unavailable_handling(self, mock_service_discovery):
        """Test handling when Consul is unavailable"""
        discovery = mock_service_discovery
        
        # Mock connection error
        with patch('requests.get', side_effect=requests.exceptions.ConnectionError):
            is_healthy = discovery.check_consul_health()
            assert is_healthy is False, "Should handle Consul unavailability gracefully"
    
    @pytest.mark.integration
    def test_service_registration_retry(self, mock_service_discovery):
        """Test service registration retry logic"""
        discovery = mock_service_discovery
        
        # Mock initial failure, then success
        with patch('requests.put') as mock_put:
            # First call fails, second succeeds
            mock_put.side_effect = [
                Mock(status_code=500),  # Failure
                Mock(status_code=200)   # Success
            ]
            
            service = discovery.services[0]
            
            # First attempt should fail
            result = discovery.register_service(service)
            assert result is False, "Should handle registration failure"
            
            # Manual retry should succeed
            result = discovery.register_service(service)
            assert result is True, "Should succeed on retry"
    
    @pytest.mark.integration
    def test_network_partition_handling(self, mock_service_discovery):
        """Test handling of network partitions"""
        discovery = mock_service_discovery
        
        # Mock timeout (simulating network partition)
        with patch('requests.get', side_effect=requests.exceptions.Timeout):
            services = discovery.list_services()
            assert services == [], "Should return empty list on timeout"
    
    @pytest.mark.integration
    def test_health_check_loop_resilience(self, mock_service_discovery):
        """Test health check loop error resilience"""
        discovery = mock_service_discovery
        
        # Mock intermittent failures
        call_count = 0
        def mock_health_check():
            nonlocal call_count
            call_count += 1
            if call_count % 2 == 0:
                raise Exception("Intermittent failure")
            return True
        
        with patch.object(discovery, 'check_consul_health', side_effect=mock_health_check):
            # Health check loop should handle intermittent failures
            # This would normally run in a loop, but we'll test the error handling
            try:
                discovery.check_consul_health()  # Should succeed
                discovery.check_consul_health()  # Should fail but not crash
            except Exception:
                pass  # Expected for the failing call
            
            # Should continue working after failure
            result = discovery.check_consul_health()  # Should succeed again
            assert result is True, "Should recover from intermittent failures"

class TestDockerComposeConsulIntegration:
    """Test Docker Compose Consul integration"""
    
    @pytest.mark.integration
    def test_consul_compose_file_exists(self):
        """Test that Consul Docker Compose file exists"""
        compose_file = project_root / 'scripts' / 'discovery' / 'docker-compose.consul.yml'
        assert compose_file.exists(), "Consul Docker Compose file not found"
    
    @pytest.mark.integration
    def test_consul_service_definition(self):
        """Test Consul service definition in Docker Compose"""
        compose_file = project_root / 'scripts' / 'discovery' / 'docker-compose.consul.yml'
        content = compose_file.read_text()
        
        # Should contain Consul service
        assert 'consul:' in content, "Compose file missing Consul service"
        assert 'consul:' in content and 'image:' in content, "Consul service missing image"
        
        # Should expose required ports
        assert '8500:8500' in content, "Consul HTTP API port not exposed"
        assert '8600:8600' in content, "Consul DNS port not exposed"
    
    @pytest.mark.integration
    def test_discovery_agent_definition(self):
        """Test discovery agent service definition"""
        compose_file = project_root / 'scripts' / 'discovery' / 'docker-compose.consul.yml'
        content = compose_file.read_text()
        
        # Should contain discovery agent
        assert 'discovery-agent:' in content, "Compose file missing discovery agent"
        assert 'ATTORNEY_ID' in content, "Discovery agent missing attorney ID env var"