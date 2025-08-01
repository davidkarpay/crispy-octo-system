#!/bin/bash

echo "=== 2d Chair Network Diagnostics Test Suite ==="
echo "Timestamp: $(date)"
echo "System: $(uname -a)"
echo ""

# Test 1: Basic Network Interface Status
echo "=== TEST 1: Network Interface Status ==="
ifconfig | grep -A 1 "lo0\|en0"
echo ""

# Test 2: Localhost Resolution
echo "=== TEST 2: Localhost Resolution ==="
echo "Testing localhost resolution:"
nslookup localhost
echo ""
echo "Testing 127.0.0.1 ping:"
ping -c 3 127.0.0.1
echo ""

# Test 3: Port Availability Check
echo "=== TEST 3: Port Availability ==="
echo "Checking common ports:"
for port in 3000 8080 8081 9000; do
    echo -n "Port $port: "
    if lsof -i :$port > /dev/null 2>&1; then
        echo "IN USE"
        lsof -i :$port
    else
        echo "AVAILABLE"
    fi
done
echo ""

# Test 4: Firewall Status
echo "=== TEST 4: Firewall Status ==="
echo "pfctl status:"
sudo pfctl -s info 2>/dev/null || echo "pfctl not accessible or disabled"
echo ""

# Test 5: Network Connectivity Test
echo "=== TEST 5: Network Connectivity Test ==="
echo "Testing external connectivity:"
curl -I --connect-timeout 5 https://google.com 2>/dev/null && echo "External connectivity: OK" || echo "External connectivity: FAILED"
echo ""

# Test 6: Process Check
echo "=== TEST 6: Running Processes ==="
echo "Python HTTP servers:"
ps aux | grep "python.*http.server" | grep -v grep
echo ""
echo "Node.js processes:"
ps aux | grep node | grep -v grep
echo ""

# Test 7: System Limits
echo "=== TEST 7: System Limits ==="
echo "Open files limit: $(ulimit -n)"
echo "Process limit: $(ulimit -u)"
echo ""

echo "=== Diagnostics Complete ==="