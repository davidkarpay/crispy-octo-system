#!/usr/bin/env python3
"""
Localhost Connection Test Suite
Tests various aspects of localhost connectivity to diagnose system-level issues
"""

import socket
import subprocess
import sys
import time
import threading
from http.server import HTTPServer, SimpleHTTPRequestHandler
import requests

class NetworkTester:
    def __init__(self):
        self.results = {}
        
    def test_socket_binding(self, port):
        """Test if we can bind to localhost on specific port"""
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
            sock.bind(('127.0.0.1', port))
            sock.listen(1)
            sock.close()
            return True, f"Successfully bound to port {port}"
        except Exception as e:
            return False, f"Failed to bind to port {port}: {e}"
    
    def test_socket_connection(self, port):
        """Test if we can connect to localhost on specific port"""
        try:
            sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
            sock.settimeout(5)
            result = sock.connect_ex(('127.0.0.1', port))
            sock.close()
            if result == 0:
                return True, f"Successfully connected to port {port}"
            else:
                return False, f"Connection refused on port {port}"
        except Exception as e:
            return False, f"Connection error on port {port}: {e}"
    
    def test_http_server(self, port):
        """Test starting an HTTP server and making a request"""
        server = None
        thread = None
        try:
            # Start server in background thread
            def run_server():
                global server
                server = HTTPServer(('127.0.0.1', port), SimpleHTTPRequestHandler)
                server.serve_forever()
            
            thread = threading.Thread(target=run_server, daemon=True)
            thread.start()
            time.sleep(2)  # Give server time to start
            
            # Test connection
            response = requests.get(f'http://127.0.0.1:{port}', timeout=5)
            return True, f"HTTP server working on port {port}, status: {response.status_code}"
            
        except Exception as e:
            return False, f"HTTP server failed on port {port}: {e}"
        finally:
            if server:
                server.shutdown()
    
    def test_localhost_resolution(self):
        """Test localhost DNS resolution"""
        try:
            ip = socket.gethostbyname('localhost')
            if ip == '127.0.0.1':
                return True, f"localhost resolves to {ip}"
            else:
                return False, f"localhost resolves to {ip} (not 127.0.0.1)"
        except Exception as e:
            return False, f"localhost resolution failed: {e}"
    
    def test_loopback_interface(self):
        """Test loopback interface status"""
        try:
            result = subprocess.run(['ifconfig', 'lo0'], 
                                  capture_output=True, text=True, timeout=10)
            if result.returncode == 0:
                if 'UP' in result.stdout and '127.0.0.1' in result.stdout:
                    return True, "Loopback interface is UP and configured"
                else:
                    return False, f"Loopback interface issues: {result.stdout}"
            else:
                return False, f"ifconfig failed: {result.stderr}"
        except Exception as e:
            return False, f"Interface check failed: {e}"
    
    def test_port_in_use(self, port):
        """Check if port is already in use"""
        try:
            result = subprocess.run(['lsof', '-i', f':{port}'], 
                                  capture_output=True, text=True, timeout=10)
            if result.returncode == 0 and result.stdout.strip():
                return True, f"Port {port} in use:\n{result.stdout}"
            else:
                return False, f"Port {port} is free"
        except Exception as e:
            return False, f"Port check failed: {e}"
    
    def run_all_tests(self):
        """Run complete test suite"""
        print("=== Localhost Connection Test Suite ===")
        print(f"Python version: {sys.version}")
        print(f"Platform: {sys.platform}")
        print()
        
        tests = [
            ("Localhost Resolution", lambda: self.test_localhost_resolution()),
            ("Loopback Interface", lambda: self.test_loopback_interface()),
            ("Port 8080 In Use", lambda: self.test_port_in_use(8080)),
            ("Port 8081 In Use", lambda: self.test_port_in_use(8081)),
            ("Socket Bind 8080", lambda: self.test_socket_binding(8080)),
            ("Socket Bind 8081", lambda: self.test_socket_binding(8081)),
            ("Socket Connect 8080", lambda: self.test_socket_connection(8080)),
            ("HTTP Server 8082", lambda: self.test_http_server(8082))
        ]
        
        for test_name, test_func in tests:
            try:
                success, message = test_func()
                status = "✅ PASS" if success else "❌ FAIL"
                print(f"{test_name:.<30} {status}")
                print(f"  {message}")
                self.results[test_name] = (success, message)
            except Exception as e:
                print(f"{test_name:.<30} ❌ ERROR")
                print(f"  Exception: {e}")
                self.results[test_name] = (False, str(e))
            print()
        
        # Summary
        passed = sum(1 for success, _ in self.results.values() if success)
        total = len(self.results)
        print(f"=== Summary: {passed}/{total} tests passed ===")
        
        if passed < total:
            print("\n=== Recommended Actions ===")
            for test_name, (success, message) in self.results.items():
                if not success:
                    print(f"• {test_name}: {message}")

if __name__ == "__main__":
    tester = NetworkTester()
    tester.run_all_tests()