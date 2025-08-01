#!/usr/bin/env python3
"""
Complete Localhost Troubleshooting Script
Automatically diagnoses and attempts to fix localhost connection issues
"""

import subprocess
import socket
import time
import os
import sys
from pathlib import Path

class LocalhostTroubleshooter:
    def __init__(self):
        self.results = []
        self.recommendations = []
        
    def log(self, message, success=None):
        status = "✅" if success else "❌" if success is False else "ℹ️"
        print(f"{status} {message}")
        self.results.append((message, success))
        
    def add_recommendation(self, message):
        self.recommendations.append(message)
        print(f"💡 RECOMMENDATION: {message}")
    
    def check_python_server_running(self):
        """Check if Python HTTP server is already running"""
        try:
            result = subprocess.run(['lsof', '-i', ':8080'], 
                                  capture_output=True, text=True, timeout=10)
            if result.returncode == 0 and 'python' in result.stdout.lower():
                pid = result.stdout.split()[1] if result.stdout.split() else None
                self.log(f"Python server running on port 8080 (PID: {pid})", True)
                return True, pid
            else:
                self.log("No Python server running on port 8080", False)
                return False, None
        except Exception as e:
            self.log(f"Could not check server status: {e}", False)
            return False, None
    
    def start_http_server(self, port=8080):
        """Start Python HTTP server"""
        try:
            # Change to frontend directory
            frontend_dir = Path(__file__).parent
            os.chdir(frontend_dir)
            
            # Start server
            cmd = [sys.executable, '-m', 'http.server', str(port), '--bind', '127.0.0.1']
            process = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
            
            # Give server time to start
            time.sleep(2)
            
            # Check if it's running
            if process.poll() is None:
                self.log(f"Started HTTP server on port {port}", True)
                return True, process
            else:
                stdout, stderr = process.communicate()
                self.log(f"Failed to start server: {stderr.decode()}", False)
                return False, None
                
        except Exception as e:
            self.log(f"Exception starting server: {e}", False)
            return False, None
    
    def test_connection(self, port=8080):
        """Test connection to localhost"""
        try:
            import requests
            response = requests.get(f'http://127.0.0.1:{port}/', timeout=5)
            self.log(f"Successfully connected to localhost:{port} - Status: {response.status_code}", True)
            return True
        except ImportError:
            # Fallback to basic socket test
            try:
                sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                sock.settimeout(5)
                result = sock.connect_ex(('127.0.0.1', port))
                sock.close()
                if result == 0:
                    self.log(f"Socket connection to localhost:{port} successful", True)
                    return True
                else:
                    self.log(f"Socket connection to localhost:{port} failed", False)
                    return False
            except Exception as e:
                self.log(f"Socket test failed: {e}", False)
                return False
        except Exception as e:
            self.log(f"Connection test failed: {e}", False)
            return False
    
    def check_browser_access(self):
        """Generate browser test URLs"""
        test_urls = [
            'http://127.0.0.1:8080/dist/working-app.html',
            'http://localhost:8080/dist/working-app.html',
            'file://' + str(Path(__file__).parent.absolute() / 'dist' / 'working-app.html')
        ]
        
        self.log("Browser test URLs generated:", True)
        for i, url in enumerate(test_urls, 1):
            print(f"   {i}. {url}")
        
        return test_urls
    
    def kill_conflicting_processes(self):
        """Kill any conflicting processes on common ports"""
        ports = [8080, 8081, 3000]
        killed = []
        
        for port in ports:
            try:
                result = subprocess.run(['lsof', '-ti', f':{port}'], 
                                      capture_output=True, text=True, timeout=10)
                if result.returncode == 0 and result.stdout.strip():
                    pids = result.stdout.strip().split('\n')
                    for pid in pids:
                        try:
                            subprocess.run(['kill', pid], timeout=5)
                            killed.append(f"port {port} (PID {pid})")
                        except:
                            pass
            except:
                pass
        
        if killed:
            self.log(f"Killed conflicting processes: {', '.join(killed)}", True)
        else:
            self.log("No conflicting processes found", True)
    
    def run_comprehensive_diagnosis(self):
        """Run complete troubleshooting sequence"""
        print("=" * 60)
        print("🔧 LOCALHOST TROUBLESHOOTING TOOL")
        print("=" * 60)
        
        # Step 1: Check current server status
        server_running, pid = self.check_python_server_running()
        
        # Step 2: Kill conflicting processes if needed
        if not server_running:
            self.kill_conflicting_processes()
        
        # Step 3: Start server if not running
        if not server_running:
            success, process = self.start_http_server()
            if not success:
                self.add_recommendation("Try running: python3 -m http.server 8080 --bind 127.0.0.1")
                self.add_recommendation("Or try a different port: python3 -m http.server 8081")
        
        # Step 4: Test connection
        connection_success = self.test_connection()
        
        # Step 5: Generate browser URLs
        test_urls = self.check_browser_access()
        
        # Step 6: Provide final recommendations
        print("\n" + "=" * 60)
        print("📋 DIAGNOSIS SUMMARY")
        print("=" * 60)
        
        if connection_success:
            print("✅ GOOD NEWS: Localhost connectivity is working!")
            print("\n🌐 Try these URLs in your browser:")
            for url in test_urls:
                print(f"   • {url}")
        else:
            print("❌ ISSUE: Localhost connectivity problems detected")
            print("\n🔧 Recommended fixes:")
            for rec in self.recommendations:
                print(f"   • {rec}")
        
        print("\n📋 Test Results:")
        for message, success in self.results:
            status = "✅" if success else "❌" if success is False else "ℹ️"
            print(f"   {status} {message}")
        
        print("\n🆘 If problems persist:")
        print("   • Check macOS firewall settings")
        print("   • Try different browsers (Chrome, Safari, Firefox)")
        print("   • Restart Terminal/Command Prompt")
        print("   • Try 'sudo lsof -i :8080' to check permissions")
        
        return connection_success

if __name__ == "__main__":
    troubleshooter = LocalhostTroubleshooter()
    troubleshooter.run_comprehensive_diagnosis()