#!/bin/bash
# VPN Monitor Wrapper Script

set -e

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
LOG_FILE="/var/log/vpn-monitor.log"

# Functions
log() {
    echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

# Check if WireGuard is available
if ! command -v wg &> /dev/null; then
    log "ERROR: WireGuard tools not found"
    exit 1
fi

# Check if VPN interface exists
VPN_INTERFACE="${VPN_INTERFACE:-wg0}"
if ! ip link show "$VPN_INTERFACE" &> /dev/null; then
    log "WARNING: VPN interface $VPN_INTERFACE not found, monitoring will report as down"
fi

log "Starting VPN monitoring for interface: $VPN_INTERFACE"

# Run Python monitor
exec python3 "$SCRIPT_DIR/monitor.py"