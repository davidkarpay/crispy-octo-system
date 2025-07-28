"""
Pytest configuration and fixtures for deployment tests
"""

import os
import sys
import json
import time
import pytest
import docker
import requests
import subprocess
from pathlib import Path
from typing import Dict, List, Optional

# Add project root to path
PROJECT_ROOT = Path(__file__).parent.parent.parent
sys.path.insert(0, str(PROJECT_ROOT))

class DeploymentTestFixture:
    """Main fixture for deployment testing"""
    
    def __init__(self):
        self.project_root = PROJECT_ROOT
        self.docker_client = docker.from_env()
        self.compose_project = f"2dchair-test-{int(time.time())}"
        self.services = {}
        self.test_data = {}
        
    def setup_test_environment(self):
        """Set up test environment variables"""
        test_env = {
            'NODE_ENV': 'test',
            'FLASK_ENV': 'test',
            'DB_PASSWORD': 'test_password_123',
            'JWT_SECRET': 'test_jwt_secret_key_256_bits_minimum_for_testing',
            'MCP_AUTH_TOKEN': 'test_mcp_auth_token_for_testing_only',
            'BACKUP_ENCRYPTION_KEY': 'test_backup_encryption_key_for_testing',
            'SHARING_ENCRYPTION_KEY': 'test_sharing_encryption_key_for_testing',
            'REDIS_PASSWORD': 'test_redis_password',
            'ATTORNEY_ID': 'test-attorney',
            'ATTORNEY_BAR_NUMBER': '99999',
            'PRACTICE_NAME': 'Test Law Firm',
            'NODE_ID': 'test-node',
            'VPN_ENABLED': 'false',
            'SHARING_ENABLED': 'false',
            'DEBUG': 'true',
            'LOG_LEVEL': 'debug'
        }
        
        # Write test environment file
        env_file = self.project_root / '.env.test'
        with open(env_file, 'w') as f:
            for key, value in test_env.items():
                f.write(f"{key}={value}\n")
        
        return test_env
    
    def start_services(self, services: List[str] = None):
        """Start Docker Compose services for testing"""
        if services is None:
            services = ['postgres', 'redis', 'backend', 'ai-backend', 'ollama']
        
        compose_file = self.project_root / 'docker-compose.test.yml'
        if not compose_file.exists():
            # Create test compose file
            self.create_test_compose_file()
        
        cmd = [
            'docker-compose',
            '-f', str(compose_file),
            '-p', self.compose_project,
            'up', '-d'
        ] + services
        
        result = subprocess.run(cmd, capture_output=True, text=True, cwd=self.project_root)
        if result.returncode != 0:
            raise RuntimeError(f"Failed to start services: {result.stderr}")
        
        # Wait for services to be healthy
        self.wait_for_services_healthy(services)
        
    def create_test_compose_file(self):
        """Create a test-specific docker-compose file"""
        compose_content = {
            'version': '3.8',
            'services': {
                'postgres': {
                    'image': 'postgres:15-alpine',
                    'environment': {
                        'POSTGRES_DB': 'casemanagement_test',
                        'POSTGRES_USER': 'casemanager',
                        'POSTGRES_PASSWORD': '${DB_PASSWORD}'
                    },
                    'ports': ['5433:5432'],
                    'healthcheck': {
                        'test': ['CMD-SHELL', 'pg_isready -U casemanager -d casemanagement_test'],
                        'interval': '5s',
                        'timeout': '3s',
                        'retries': 5
                    }
                },
                'redis': {
                    'image': 'redis:7-alpine',
                    'command': 'redis-server --requirepass ${REDIS_PASSWORD}',
                    'ports': ['6380:6379'],
                    'healthcheck': {
                        'test': ['CMD', 'redis-cli', '--raw', 'incr', 'ping'],
                        'interval': '5s',
                        'timeout': '3s',
                        'retries': 3
                    }
                },
                'backend': {
                    'build': './backend',
                    'ports': ['3002:3001'],
                    'environment': {
                        'NODE_ENV': 'test',
                        'DATABASE_URL': 'postgresql://casemanager:${DB_PASSWORD}@postgres:5432/casemanagement_test',
                        'JWT_SECRET': '${JWT_SECRET}',
                        'PORT': '3001'
                    },
                    'depends_on': {
                        'postgres': {'condition': 'service_healthy'},
                        'redis': {'condition': 'service_healthy'}
                    },
                    'healthcheck': {
                        'test': ['CMD', 'curl', '-f', 'http://localhost:3001/health'],
                        'interval': '10s',
                        'timeout': '5s',
                        'retries': 3
                    }
                },
                'ai-backend': {
                    'build': './ai-backend',
                    'ports': ['8001:8000'],
                    'environment': {
                        'FLASK_ENV': 'test',
                        'DATABASE_URL': 'postgresql://casemanager:${DB_PASSWORD}@postgres:5432/casemanagement_test',
                        'OLLAMA_BASE_URL': 'http://ollama:11434'
                    },
                    'depends_on': {
                        'postgres': {'condition': 'service_healthy'},
                        'ollama': {'condition': 'service_started'}
                    },
                    'healthcheck': {
                        'test': ['CMD', 'curl', '-f', 'http://localhost:8000/health'],
                        'interval': '10s',
                        'timeout': '5s',
                        'retries': 3
                    }
                },
                'ollama': {
                    'image': 'ollama/ollama:latest',
                    'ports': ['11435:11434'],
                    'volumes': ['ollama_test_data:/root/.ollama']
                }
            },
            'volumes': {
                'ollama_test_data': {}
            }
        }
        
        compose_file = self.project_root / 'docker-compose.test.yml'
        with open(compose_file, 'w') as f:
            import yaml
            yaml.dump(compose_content, f, default_flow_style=False)
    
    def wait_for_services_healthy(self, services: List[str], timeout: int = 120):
        """Wait for services to become healthy"""
        start_time = time.time()
        
        while time.time() - start_time < timeout:
            all_healthy = True
            
            for service in services:
                if not self.is_service_healthy(service):
                    all_healthy = False
                    break
            
            if all_healthy:
                return
            
            time.sleep(2)
        
        raise TimeoutError(f"Services did not become healthy within {timeout} seconds")
    
    def is_service_healthy(self, service: str) -> bool:
        """Check if a service is healthy"""
        container_name = f"{self.compose_project}_{service}_1"
        
        try:
            container = self.docker_client.containers.get(container_name)
            
            # Check if container is running
            if container.status != 'running':
                return False
            
            # Check health if healthcheck is defined
            health = container.attrs.get('State', {}).get('Health', {})
            if health:
                return health.get('Status') == 'healthy'
            
            # If no healthcheck, assume healthy if running
            return True
            
        except docker.errors.NotFound:
            return False
    
    def get_service_url(self, service: str) -> str:
        """Get the URL for a service"""
        port_map = {
            'backend': 'http://localhost:3002',
            'ai-backend': 'http://localhost:8001',
            'postgres': 'postgresql://casemanager:test_password_123@localhost:5433/casemanagement_test',
            'redis': 'redis://:test_redis_password@localhost:6380',
            'ollama': 'http://localhost:11435'
        }
        
        return port_map.get(service, f"http://localhost:8000")
    
    def cleanup(self):
        """Clean up test resources"""
        # Stop and remove containers
        cmd = [
            'docker-compose',
            '-f', str(self.project_root / 'docker-compose.test.yml'),
            '-p', self.compose_project,
            'down', '-v'
        ]
        
        subprocess.run(cmd, cwd=self.project_root, capture_output=True)
        
        # Remove test environment file
        env_file = self.project_root / '.env.test'
        if env_file.exists():
            env_file.unlink()

@pytest.fixture(scope="session")
def deployment_fixture():
    """Session-scoped deployment fixture"""
    fixture = DeploymentTestFixture()
    fixture.setup_test_environment()
    
    yield fixture
    
    fixture.cleanup()

@pytest.fixture(scope="function")
def test_services(deployment_fixture):
    """Function-scoped service fixture"""
    deployment_fixture.start_services()
    
    yield deployment_fixture
    
    # Services will be cleaned up by session fixture

@pytest.fixture
def api_client(test_services):
    """HTTP client for API testing"""
    class APIClient:
        def __init__(self, base_url: str):
            self.base_url = base_url
            self.session = requests.Session()
            self.session.headers.update({'Content-Type': 'application/json'})
        
        def get(self, path: str, **kwargs):
            return self.session.get(f"{self.base_url}{path}", **kwargs)
        
        def post(self, path: str, **kwargs):
            return self.session.post(f"{self.base_url}{path}", **kwargs)
        
        def put(self, path: str, **kwargs):
            return self.session.put(f"{self.base_url}{path}", **kwargs)
        
        def delete(self, path: str, **kwargs):
            return self.session.delete(f"{self.base_url}{path}", **kwargs)
    
    backend_url = test_services.get_service_url('backend')
    ai_url = test_services.get_service_url('ai-backend')
    
    return {
        'backend': APIClient(backend_url),
        'ai': APIClient(ai_url)
    }

@pytest.fixture
def test_data():
    """Test data fixture"""
    return {
        'test_case': {
            'id': 'test-case-123',
            'title': 'Test vs. State',
            'attorney_id': 'test-attorney',
            'client_name': 'John Test',
            'status': 'active'
        },
        'test_user': {
            'attorney_id': 'test-attorney',
            'bar_number': '99999',
            'email': 'test@lawfirm.com',
            'password': 'test_password_123'
        },
        'vpn_config': {
            'attorney_id': 'test-attorney-vpn',
            'client_ip': '10.0.0.100',
            'gateway_ip': '10.0.0.1'
        }
    }

@pytest.fixture
def mock_consul():
    """Mock Consul service for testing"""
    class MockConsul:
        def __init__(self):
            self.services = {}
            self.kv_store = {}
        
        def register_service(self, service_id: str, service_data: dict):
            self.services[service_id] = service_data
        
        def deregister_service(self, service_id: str):
            self.services.pop(service_id, None)
        
        def get_services(self, service_name: str = None):
            if service_name:
                return [s for s in self.services.values() if s.get('Name') == service_name]
            return list(self.services.values())
        
        def put_kv(self, key: str, value):
            self.kv_store[key] = value
        
        def get_kv(self, key: str):
            return self.kv_store.get(key)
    
    return MockConsul()

# Pytest configuration
def pytest_configure(config):
    """Configure pytest"""
    # Add custom markers
    config.addinivalue_line("markers", "unit: Unit tests")
    config.addinivalue_line("markers", "integration: Integration tests")
    config.addinivalue_line("markers", "e2e: End-to-end tests")
    config.addinivalue_line("markers", "performance: Performance tests")
    config.addinivalue_line("markers", "slow: Slow running tests")
    config.addinivalue_line("markers", "docker: Tests requiring Docker")

def pytest_collection_modifyitems(config, items):
    """Modify test collection"""
    for item in items:
        # Auto-mark tests based on file location
        if "unit" in str(item.fspath):
            item.add_marker(pytest.mark.unit)
        elif "integration" in str(item.fspath):
            item.add_marker(pytest.mark.integration)
        elif "e2e" in str(item.fspath):
            item.add_marker(pytest.mark.e2e)
        elif "performance" in str(item.fspath):
            item.add_marker(pytest.mark.performance)
        
        # Mark Docker-dependent tests
        if any(fixture in item.fixturenames for fixture in ['test_services', 'deployment_fixture']):
            item.add_marker(pytest.mark.docker)