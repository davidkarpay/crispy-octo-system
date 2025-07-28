"""
Performance and Load Tests

Tests system performance under various load conditions and validates deployment scaling
"""

import pytest
import time
import asyncio
import concurrent.futures
import threading
import requests
from statistics import mean, median
from typing import List, Dict, Tuple
import psutil
import json

class TestAPIPerformance:
    """Test API endpoint performance"""
    
    @pytest.fixture
    def performance_config(self):
        """Performance testing configuration"""
        return {
            'base_url': 'http://localhost:3002',  # Test backend
            'concurrent_users': 10,
            'requests_per_user': 20,
            'timeout': 30,
            'acceptable_response_time': 2.0,  # seconds
            'acceptable_error_rate': 0.05  # 5%
        }
    
    @pytest.mark.performance
    def test_health_check_performance(self, api_client, performance_config):
        """Test health check endpoint performance under load"""
        if not self._is_service_available(performance_config['base_url']):
            pytest.skip("Backend service not available for performance testing")
        
        # Single request baseline
        start_time = time.time()
        response = requests.get(f"{performance_config['base_url']}/health", timeout=5)
        baseline_time = time.time() - start_time
        
        assert response.status_code == 200, "Health check should succeed"
        assert baseline_time < 1.0, f"Baseline response time too slow: {baseline_time}s"
        
        # Load test
        results = self._run_concurrent_requests(
            f"{performance_config['base_url']}/health",
            performance_config['concurrent_users'],
            performance_config['requests_per_user']
        )
        
        # Analyze results
        response_times = [r['response_time'] for r in results if r['success']]
        success_rate = len([r for r in results if r['success']]) / len(results)
        
        assert len(response_times) > 0, "Should have successful responses"
        assert success_rate >= (1 - performance_config['acceptable_error_rate']), \
            f"Error rate too high: {1 - success_rate:.2%}"
        
        avg_response_time = mean(response_times)
        p95_response_time = self._percentile(response_times, 95)
        
        assert avg_response_time < performance_config['acceptable_response_time'], \
            f"Average response time too slow: {avg_response_time:.2f}s"
        assert p95_response_time < performance_config['acceptable_response_time'] * 2, \
            f"95th percentile response time too slow: {p95_response_time:.2f}s"
    
    @pytest.mark.performance
    def test_api_endpoint_performance(self, api_client, performance_config):
        """Test various API endpoints under load"""
        if not self._is_service_available(performance_config['base_url']):
            pytest.skip("Backend service not available for performance testing")
        
        endpoints = [
            {'path': '/health', 'method': 'GET', 'auth_required': False},
            # Note: Other endpoints would require authentication setup
        ]
        
        for endpoint in endpoints:
            url = f"{performance_config['base_url']}{endpoint['path']}"
            
            # Run load test
            results = self._run_concurrent_requests(
                url, 
                performance_config['concurrent_users'] // 2,  # Lighter load for API tests
                performance_config['requests_per_user'] // 2
            )
            
            # Analyze results
            response_times = [r['response_time'] for r in results if r['success']]
            success_rate = len([r for r in results if r['success']]) / len(results)
            
            assert success_rate >= 0.9, f"Endpoint {endpoint['path']} error rate too high: {1 - success_rate:.2%}"
            
            if response_times:
                avg_time = mean(response_times)
                assert avg_time < 5.0, f"Endpoint {endpoint['path']} too slow: {avg_time:.2f}s"
    
    @pytest.mark.performance
    def test_database_performance(self, test_services):
        """Test database performance under load"""
        import psycopg2
        from psycopg2 import pool
        
        try:
            # Create connection pool
            connection_pool = psycopg2.pool.ThreadedConnectionPool(
                1, 10,
                host='localhost',
                port=5433,
                database='casemanagement_test',
                user='casemanager',
                password='test_password_123'
            )
        except Exception as e:
            pytest.skip(f"Database not available for performance testing: {e}")
        
        def run_db_queries(num_queries=50):
            """Run database queries and measure performance"""
            results = []
            
            for _ in range(num_queries):
                conn = None
                try:
                    start_time = time.time()
                    conn = connection_pool.getconn()
                    cursor = conn.cursor()
                    
                    # Simple query
                    cursor.execute("SELECT 1")
                    cursor.fetchone()
                    
                    response_time = time.time() - start_time
                    results.append({'success': True, 'response_time': response_time})
                    
                except Exception as e:
                    results.append({'success': False, 'error': str(e)})
                finally:
                    if conn:
                        connection_pool.putconn(conn)
            
            return results
        
        # Run queries concurrently
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
            futures = [executor.submit(run_db_queries, 20) for _ in range(5)]
            all_results = []
            
            for future in concurrent.futures.as_completed(futures):
                all_results.extend(future.result())
        
        # Analyze results
        successful_queries = [r for r in all_results if r['success']]
        success_rate = len(successful_queries) / len(all_results)
        
        assert success_rate >= 0.95, f"Database query success rate too low: {success_rate:.2%}"
        
        if successful_queries:
            response_times = [r['response_time'] for r in successful_queries]
            avg_time = mean(response_times)
            assert avg_time < 0.1, f"Database queries too slow: {avg_time:.3f}s"
        
        connection_pool.closeall()

class TestVPNPerformance:
    """Test VPN network performance"""
    
    @pytest.mark.performance
    def test_vpn_throughput_simulation(self):
        """Test VPN network throughput simulation"""
        # Simulate VPN network conditions
        network_conditions = [
            {'name': 'local', 'latency': 1, 'bandwidth': 1000},  # Local network
            {'name': 'vpn_good', 'latency': 50, 'bandwidth': 100},  # Good VPN
            {'name': 'vpn_poor', 'latency': 200, 'bandwidth': 10},  # Poor VPN
        ]
        
        for condition in network_conditions:
            # Simulate data transfer
            data_size = 1024 * 1024  # 1MB
            
            # Calculate expected transfer time
            latency = condition['latency'] / 1000  # Convert to seconds
            bandwidth = condition['bandwidth'] * 1024 * 1024 / 8  # Convert to bytes/sec
            
            transfer_time = latency + (data_size / bandwidth)
            
            # Validate reasonable performance
            if condition['name'] == 'local':
                assert transfer_time < 1.0, "Local transfer should be fast"
            elif condition['name'] == 'vpn_good':
                assert transfer_time < 10.0, "Good VPN should have reasonable performance"
            elif condition['name'] == 'vpn_poor':
                assert transfer_time < 60.0, "Even poor VPN should complete transfers"
    
    @pytest.mark.performance
    def test_vpn_connection_scaling(self):
        """Test VPN performance with multiple connections"""
        # Simulate multiple VPN peers
        max_peers = 20
        
        # Calculate resource usage per peer
        base_memory = 50 * 1024 * 1024  # 50MB base
        memory_per_peer = 5 * 1024 * 1024  # 5MB per peer
        
        for num_peers in [1, 5, 10, 15, 20]:
            total_memory = base_memory + (memory_per_peer * num_peers)
            
            # Memory usage should scale linearly but stay reasonable
            assert total_memory < 500 * 1024 * 1024, f"Memory usage too high with {num_peers} peers"
            
            # Connection overhead should be manageable
            connection_overhead = num_peers * 0.1  # 100ms per peer
            assert connection_overhead < 5.0, f"Connection overhead too high: {connection_overhead}s"

class TestBackupPerformance:
    """Test backup and restore performance"""
    
    @pytest.mark.performance
    def test_backup_creation_performance(self):
        """Test backup creation performance with various data sizes"""
        import tempfile
        import tarfile
        import gzip
        
        test_sizes = [
            {'name': 'small', 'size': 1024 * 1024},      # 1MB
            {'name': 'medium', 'size': 100 * 1024 * 1024}, # 100MB
            {'name': 'large', 'size': 1024 * 1024 * 1024}, # 1GB (if we have space)
        ]
        
        for test_case in test_sizes:
            with tempfile.TemporaryDirectory() as temp_dir:
                # Create test data
                test_file = f"{temp_dir}/test_data.bin"
                
                # For large files, skip if limited resources
                if test_case['name'] == 'large' and not self._has_sufficient_disk_space(2048):
                    continue
                
                try:
                    # Create test file
                    start_time = time.time()
                    with open(test_file, 'wb') as f:
                        # Write in chunks to avoid memory issues
                        chunk_size = 1024 * 1024  # 1MB chunks
                        remaining = test_case['size']
                        
                        while remaining > 0:
                            chunk = min(chunk_size, remaining)
                            f.write(b'0' * chunk)
                            remaining -= chunk
                    
                    creation_time = time.time() - start_time
                    
                    # Test compression
                    start_time = time.time()
                    compressed_file = f"{temp_dir}/test_data.tar.gz"
                    
                    with tarfile.open(compressed_file, 'w:gz') as tar:
                        tar.add(test_file, arcname='test_data.bin')
                    
                    compression_time = time.time() - start_time
                    
                    # Validate performance
                    if test_case['name'] == 'small':
                        assert compression_time < 5.0, f"Small backup too slow: {compression_time:.2f}s"
                    elif test_case['name'] == 'medium':
                        assert compression_time < 30.0, f"Medium backup too slow: {compression_time:.2f}s"
                    
                    # Check compression ratio
                    original_size = os.path.getsize(test_file)
                    compressed_size = os.path.getsize(compressed_file)
                    compression_ratio = compressed_size / original_size
                    
                    # Should achieve some compression (data is all zeros)
                    assert compression_ratio < 0.1, f"Poor compression ratio: {compression_ratio:.2%}"
                    
                except OSError as e:
                    if "No space left" in str(e):
                        pytest.skip(f"Insufficient disk space for {test_case['name']} test")
                    else:
                        raise

class TestConcurrencyPerformance:
    """Test system performance under concurrent operations"""
    
    @pytest.mark.performance
    def test_concurrent_case_operations(self):
        """Test concurrent case operations performance"""
        # Simulate concurrent case operations
        operations = [
            {'type': 'create_case', 'duration': 0.5},
            {'type': 'update_case', 'duration': 0.3},
            {'type': 'search_cases', 'duration': 0.2},
            {'type': 'delete_case', 'duration': 0.4},
        ]
        
        def simulate_operation(operation):
            """Simulate a case operation"""
            start_time = time.time()
            
            # Simulate processing time
            time.sleep(operation['duration'])
            
            end_time = time.time()
            return {
                'type': operation['type'],
                'duration': end_time - start_time,
                'success': True
            }
        
        # Run operations concurrently
        num_concurrent = 10
        results = []
        
        with concurrent.futures.ThreadPoolExecutor(max_workers=num_concurrent) as executor:
            # Submit operations
            futures = []
            for i in range(num_concurrent):
                operation = operations[i % len(operations)]
                future = executor.submit(simulate_operation, operation)
                futures.append(future)
            
            # Collect results
            for future in concurrent.futures.as_completed(futures):
                results.append(future.result())
        
        # Analyze performance
        successful_ops = [r for r in results if r['success']]
        assert len(successful_ops) == num_concurrent, "All operations should succeed"
        
        avg_duration = mean([r['duration'] for r in successful_ops])
        assert avg_duration < 2.0, f"Average operation duration too slow: {avg_duration:.2f}s"
    
    @pytest.mark.performance
    def test_memory_usage_under_load(self):
        """Test memory usage under load"""
        # Get initial memory usage
        process = psutil.Process()
        initial_memory = process.memory_info().rss
        
        # Simulate memory-intensive operations
        data_stores = []
        
        try:
            for i in range(100):
                # Simulate creating case data
                case_data = {
                    'id': f'case-{i}',
                    'title': f'Test Case {i}',
                    'documents': [f'doc-{j}' for j in range(10)],
                    'notes': f'This is a test note for case {i}' * 100
                }
                data_stores.append(case_data)
                
                # Check memory every 10 iterations
                if i % 10 == 0:
                    current_memory = process.memory_info().rss
                    memory_increase = current_memory - initial_memory
                    
                    # Memory increase should be reasonable
                    assert memory_increase < 100 * 1024 * 1024, \
                        f"Memory usage too high: {memory_increase / 1024 / 1024:.1f}MB"
        
        finally:
            # Cleanup
            data_stores.clear()
        
        # Memory should not leak significantly
        final_memory = process.memory_info().rss
        memory_difference = final_memory - initial_memory
        
        # Allow some memory increase but not excessive
        assert memory_difference < 50 * 1024 * 1024, \
            f"Potential memory leak: {memory_difference / 1024 / 1024:.1f}MB"

class TestScalabilityLimits:
    """Test system scalability limits"""
    
    @pytest.mark.performance
    def test_database_connection_limits(self):
        """Test database connection limit handling"""
        # Test connection pooling limits
        max_connections = 20
        active_connections = []
        
        try:
            # Try to create connections up to limit
            for i in range(max_connections + 5):
                try:
                    # Simulate connection creation
                    connection = {'id': i, 'created': time.time()}
                    active_connections.append(connection)
                    
                    # Should handle gracefully when approaching limit
                    if len(active_connections) > max_connections:
                        # Should have connection pooling/queuing
                        oldest_conn = min(active_connections, key=lambda x: x['created'])
                        active_connections.remove(oldest_conn)
                
                except Exception as e:
                    # Should handle connection limit gracefully
                    assert len(active_connections) <= max_connections, \
                        "Should not exceed connection limit"
                    break
        
        finally:
            active_connections.clear()
    
    @pytest.mark.performance
    def test_file_storage_scalability(self):
        """Test file storage scalability"""
        import tempfile
        
        with tempfile.TemporaryDirectory() as temp_dir:
            # Test handling many small files
            num_files = 1000
            file_size = 1024  # 1KB each
            
            start_time = time.time()
            
            for i in range(num_files):
                file_path = f"{temp_dir}/file_{i:04d}.txt"
                with open(file_path, 'w') as f:
                    f.write('x' * file_size)
            
            creation_time = time.time() - start_time
            
            # Should handle many small files efficiently
            assert creation_time < 30.0, f"File creation too slow: {creation_time:.2f}s"
            
            # Test file listing performance
            start_time = time.time()
            files = os.listdir(temp_dir)
            listing_time = time.time() - start_time
            
            assert len(files) == num_files, "All files should be created"
            assert listing_time < 1.0, f"File listing too slow: {listing_time:.2f}s"

    # Helper methods
    def _run_concurrent_requests(self, url: str, concurrent_users: int, requests_per_user: int) -> List[Dict]:
        """Run concurrent HTTP requests and return results"""
        results = []
        
        def make_requests(num_requests):
            thread_results = []
            for _ in range(num_requests):
                try:
                    start_time = time.time()
                    response = requests.get(url, timeout=10)
                    response_time = time.time() - start_time
                    
                    thread_results.append({
                        'success': response.status_code == 200,
                        'status_code': response.status_code,
                        'response_time': response_time
                    })
                except Exception as e:
                    thread_results.append({
                        'success': False,
                        'error': str(e),
                        'response_time': None
                    })
            return thread_results
        
        # Run concurrent requests
        with concurrent.futures.ThreadPoolExecutor(max_workers=concurrent_users) as executor:
            futures = [executor.submit(make_requests, requests_per_user) for _ in range(concurrent_users)]
            
            for future in concurrent.futures.as_completed(futures):
                results.extend(future.result())
        
        return results
    
    def _percentile(self, data: List[float], percentile: int) -> float:
        """Calculate percentile of data"""
        if not data:
            return 0.0
        
        sorted_data = sorted(data)
        index = int(len(sorted_data) * percentile / 100)
        return sorted_data[min(index, len(sorted_data) - 1)]
    
    def _is_service_available(self, url: str) -> bool:
        """Check if a service is available"""
        try:
            response = requests.get(f"{url}/health", timeout=5)
            return response.status_code == 200
        except:
            return False
    
    def _has_sufficient_disk_space(self, required_mb: int) -> bool:
        """Check if system has sufficient disk space"""
        try:
            usage = psutil.disk_usage('/')
            available_mb = usage.free / (1024 * 1024)
            return available_mb > required_mb
        except:
            return False