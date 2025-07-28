"""
Health Check Integration Tests

Tests all health check endpoints and service connectivity
"""

import pytest
import time
import json
import requests
from typing import Dict, Any

class TestHealthChecks:
    """Test health check endpoints for all services"""
    
    @pytest.mark.integration
    def test_backend_health_endpoint(self, api_client):
        """Test backend health endpoint"""
        response = api_client['backend'].get('/health')
        
        assert response.status_code == 200
        
        health_data = response.json()
        assert health_data['status'] == 'healthy'
        assert 'timestamp' in health_data
    
    @pytest.mark.integration
    def test_ai_backend_health_endpoint(self, api_client):
        """Test AI backend comprehensive health endpoint"""
        response = api_client['ai'].get('/health')
        
        # Should return 200 for healthy or 503 for degraded
        assert response.status_code in [200, 503]
        
        health_data = response.json()
        assert 'status' in health_data
        assert health_data['status'] in ['healthy', 'degraded']
        assert 'timestamp' in health_data
        assert 'services' in health_data
        
        # Check individual service statuses
        services = health_data['services']
        assert 'vector_store' in services
        assert 'legal_research' in services
        assert 'document_processor' in services
        
        # Should have database and ollama status
        assert 'database' in health_data
        assert 'ollama' in health_data
    
    @pytest.mark.integration
    def test_database_connectivity(self, test_services):
        """Test database connectivity through health checks"""
        # Test direct database connection
        import psycopg2
        
        try:
            conn = psycopg2.connect(
                host='localhost',
                port=5433,
                database='casemanagement_test',
                user='casemanager',
                password='test_password_123'
            )
            
            cursor = conn.cursor()
            cursor.execute('SELECT 1')
            result = cursor.fetchone()
            
            assert result[0] == 1
            
            cursor.close()
            conn.close()
            
        except Exception as e:
            pytest.fail(f"Database connectivity test failed: {e}")
    
    @pytest.mark.integration
    def test_redis_connectivity(self, test_services):
        """Test Redis connectivity"""
        import redis
        
        try:
            r = redis.Redis(
                host='localhost',
                port=6380,
                password='test_redis_password',
                decode_responses=True
            )
            
            # Test basic operations
            r.set('test_key', 'test_value')
            value = r.get('test_key')
            
            assert value == 'test_value'
            
            r.delete('test_key')
            
        except Exception as e:
            pytest.fail(f"Redis connectivity test failed: {e}")
    
    @pytest.mark.integration
    def test_ollama_connectivity(self, api_client):
        """Test Ollama connectivity through AI backend"""
        # First check if Ollama is available
        try:
            response = requests.get('http://localhost:11435/api/tags', timeout=10)
            if response.status_code != 200:
                pytest.skip("Ollama not available for testing")
        except:
            pytest.skip("Ollama not reachable for testing")
        
        # Test through AI backend health check
        response = api_client['ai'].get('/health')
        health_data = response.json()
        
        # Ollama status should be reported
        assert 'ollama' in health_data
    
    @pytest.mark.integration
    def test_service_startup_sequence(self, deployment_fixture):
        """Test that services start up in correct order and become healthy"""
        services = ['postgres', 'redis', 'backend', 'ai-backend']
        
        deployment_fixture.start_services(services)
        
        # Check that each service becomes healthy
        for service in services:
            max_wait = 60  # seconds
            start_time = time.time()
            
            while time.time() - start_time < max_wait:
                if deployment_fixture.is_service_healthy(service):
                    break
                time.sleep(2)
            else:
                pytest.fail(f"Service {service} did not become healthy within {max_wait} seconds")
    
    @pytest.mark.integration
    def test_health_check_response_time(self, api_client):
        """Test that health checks respond quickly"""
        endpoints = [
            ('backend', '/health'),
            ('ai', '/health')
        ]
        
        for service, endpoint in endpoints:
            start_time = time.time()
            response = api_client[service].get(endpoint)
            response_time = time.time() - start_time
            
            assert response.status_code in [200, 503]
            assert response_time < 5.0, f"{service} health check took too long: {response_time}s"
    
    @pytest.mark.integration
    def test_health_check_during_load(self, api_client):
        """Test health checks remain responsive under load"""
        import threading
        import time
        
        def make_requests():
            for _ in range(10):
                try:
                    api_client['backend'].get('/health')
                    time.sleep(0.1)
                except:
                    pass
        
        # Start multiple threads making requests
        threads = []
        for _ in range(5):
            thread = threading.Thread(target=make_requests)
            threads.append(thread)
            thread.start()
        
        # Health check should still work
        response = api_client['backend'].get('/health')
        assert response.status_code == 200
        
        # Wait for threads to complete
        for thread in threads:
            thread.join()

class TestServiceDependencies:
    """Test service dependency health checks"""
    
    @pytest.mark.integration
    def test_backend_database_dependency(self, api_client, test_services):
        """Test backend health when database is available/unavailable"""
        # With database running, health should be good
        response = api_client['backend'].get('/health')
        assert response.status_code == 200
        
        # Note: We can't easily test database down scenario in this setup
        # without affecting other tests
    
    @pytest.mark.integration
    def test_ai_backend_dependencies(self, api_client):
        """Test AI backend reports dependency status correctly"""
        response = api_client['ai'].get('/health')
        health_data = response.json()
        
        # Should report status of all dependencies
        assert 'database' in health_data
        assert 'ollama' in health_data
        assert 'services' in health_data
        
        services = health_data['services']
        required_services = [
            'vector_store',
            'legal_research', 
            'document_processor',
            'transcript_processor',
            'case_analyzer'
        ]
        
        for service in required_services:
            assert service in services

class TestHealthCheckSecurity:
    """Test security aspects of health checks"""
    
    @pytest.mark.integration
    def test_health_endpoints_no_auth_required(self, api_client):
        """Test that health endpoints don't require authentication"""
        # Health endpoints should be accessible without auth
        response = api_client['backend'].get('/health')
        assert response.status_code == 200
        
        response = api_client['ai'].get('/health')
        assert response.status_code in [200, 503]
    
    @pytest.mark.integration
    def test_health_endpoints_no_sensitive_data(self, api_client):
        """Test that health endpoints don't expose sensitive information"""
        response = api_client['backend'].get('/health')
        health_data = response.json()
        
        # Should not contain sensitive data
        health_str = json.dumps(health_data).lower()
        sensitive_terms = ['password', 'secret', 'key', 'token', 'private']
        
        for term in sensitive_terms:
            assert term not in health_str, f"Health endpoint exposes sensitive term: {term}"
    
    @pytest.mark.integration  
    def test_health_check_rate_limiting(self, api_client):
        """Test that health checks have reasonable rate limiting"""
        # Make many requests quickly
        responses = []
        for _ in range(50):
            try:
                response = api_client['backend'].get('/health', timeout=1)
                responses.append(response.status_code)
            except:
                responses.append(429)  # Assume rate limited
        
        # Should not all be rate limited
        success_count = sum(1 for code in responses if code == 200)
        assert success_count > 10, "Health checks overly rate limited"

class TestHealthMetrics:
    """Test health check metrics and monitoring"""
    
    @pytest.mark.integration
    def test_health_check_includes_metrics(self, api_client):
        """Test that health checks include useful metrics"""
        response = api_client['ai'].get('/health')
        health_data = response.json()
        
        # Should include timestamp
        assert 'timestamp' in health_data
        
        # Should include service status breakdown
        assert 'services' in health_data
        
        # For AI backend, should include dependency status
        assert 'database' in health_data
        assert 'ollama' in health_data
    
    @pytest.mark.integration
    def test_health_check_status_codes(self, api_client):
        """Test proper HTTP status codes for health states"""
        # Backend should return 200 for healthy
        response = api_client['backend'].get('/health')
        assert response.status_code == 200
        
        # AI backend should return 200 for healthy, 503 for degraded
        response = api_client['ai'].get('/health')
        assert response.status_code in [200, 503]
        
        if response.status_code == 503:
            # If degraded, should explain why
            health_data = response.json()
            assert health_data['status'] == 'degraded'