#!/bin/bash
# WireGuard Configuration Generator for 2d Chair Practice Network

set -e

# Configuration
PRACTICE_NAME="${PRACTICE_NAME:-LawFirm}"
NETWORK_CIDR="10.0.0.0/24"
GATEWAY_IP="10.0.0.1"
VPN_PORT="51820"
CONFIG_DIR="./vpn-configs"

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Functions
print_info() {
    echo -e "${YELLOW}[INFO] $1${NC}"
}

print_success() {
    echo -e "${GREEN}[SUCCESS] $1${NC}"
}

print_error() {
    echo -e "${RED}[ERROR] $1${NC}"
}

# Check if WireGuard tools are available
check_prerequisites() {
    if ! command -v wg &> /dev/null; then
        print_error "WireGuard tools not found. Please install wireguard-tools"
        exit 1
    fi
    
    if ! command -v wg-quick &> /dev/null; then
        print_error "wg-quick not found. Please install wireguard-tools"
        exit 1
    fi
    
    print_success "WireGuard tools found"
}

# Generate key pair
generate_keys() {
    local name=$1
    local private_key=$(wg genkey)
    local public_key=$(echo "$private_key" | wg pubkey)
    local preshared_key=$(wg genpsk)
    
    echo "$private_key:$public_key:$preshared_key"
}

# Create configuration directory
setup_config_dir() {
    mkdir -p "$CONFIG_DIR"/{gateway,clients,scripts}
    print_info "Created configuration directory: $CONFIG_DIR"
}

# Generate gateway configuration
generate_gateway_config() {
    print_info "Generating gateway configuration..."
    
    local gateway_keys=$(generate_keys "gateway")
    IFS=':' read -r gateway_private gateway_public gateway_psk <<< "$gateway_keys"
    
    # Store keys for later use
    echo "$gateway_private" > "$CONFIG_DIR/gateway/private.key"
    echo "$gateway_public" > "$CONFIG_DIR/gateway/public.key"
    chmod 600 "$CONFIG_DIR/gateway/private.key"
    
    # Create gateway config template
    cat > "$CONFIG_DIR/gateway/wg-practice.conf" << EOF
[Interface]
# ${PRACTICE_NAME} VPN Gateway Configuration
Address = ${GATEWAY_IP}/24
ListenPort = ${VPN_PORT}
PrivateKey = ${gateway_private}

# Firewall rules for routing
PostUp = iptables -A FORWARD -i wg-practice -j ACCEPT
PostUp = iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE
PostUp = iptables -A INPUT -p udp --dport ${VPN_PORT} -j ACCEPT

PostDown = iptables -D FORWARD -i wg-practice -j ACCEPT
PostDown = iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE
PostDown = iptables -D INPUT -p udp --dport ${VPN_PORT} -j ACCEPT

# Clients will be added here
EOF
    
    print_success "Gateway configuration created"
    echo "Gateway public key: $gateway_public"
}

# Generate client configuration
generate_client_config() {
    local attorney_id=$1
    local client_ip=$2
    local gateway_public_key=$(cat "$CONFIG_DIR/gateway/public.key")
    
    print_info "Generating configuration for attorney: $attorney_id"
    
    local client_keys=$(generate_keys "$attorney_id")
    IFS=':' read -r client_private client_public client_psk <<< "$client_keys"
    
    # Create client directory
    mkdir -p "$CONFIG_DIR/clients/$attorney_id"
    
    # Store keys
    echo "$client_private" > "$CONFIG_DIR/clients/$attorney_id/private.key"
    echo "$client_public" > "$CONFIG_DIR/clients/$attorney_id/public.key"
    echo "$client_psk" > "$CONFIG_DIR/clients/$attorney_id/preshared.key"
    chmod 600 "$CONFIG_DIR/clients/$attorney_id"/*.key
    
    # Create client config
    cat > "$CONFIG_DIR/clients/$attorney_id/wg-practice.conf" << EOF
[Interface]
# ${PRACTICE_NAME} VPN Client Configuration for ${attorney_id}
Address = ${client_ip}/24
PrivateKey = ${client_private}
DNS = ${GATEWAY_IP}

# Gateway peer
[Peer]
PublicKey = ${gateway_public_key}
PresharedKey = ${client_psk}
Endpoint = GATEWAY_ENDPOINT:${VPN_PORT}
AllowedIPs = ${NETWORK_CIDR}
PersistentKeepalive = 25
EOF
    
    # Add client to gateway config
    cat >> "$CONFIG_DIR/gateway/wg-practice.conf" << EOF

# Attorney: ${attorney_id}
[Peer]
PublicKey = ${client_public}
PresharedKey = ${client_psk}
AllowedIPs = ${client_ip}/32
PersistentKeepalive = 25
EOF
    
    # Create QR code if qrencode is available
    if command -v qrencode &> /dev/null; then
        qrencode -t ansiutf8 < "$CONFIG_DIR/clients/$attorney_id/wg-practice.conf" > "$CONFIG_DIR/clients/$attorney_id/qr-code.txt"
        print_info "QR code created for $attorney_id"
    fi
    
    print_success "Client configuration created for $attorney_id"
    echo "Client public key: $client_public"
}

# Create installation scripts
create_install_scripts() {
    print_info "Creating installation scripts..."
    
    # Gateway installation script
    cat > "$CONFIG_DIR/scripts/install-gateway.sh" << 'EOF'
#!/bin/bash
# Install and configure WireGuard gateway

set -e

GATEWAY_CONFIG="$1"
if [ -z "$GATEWAY_CONFIG" ]; then
    echo "Usage: $0 <path-to-gateway-config>"
    exit 1
fi

# Install WireGuard
if command -v apt &> /dev/null; then
    sudo apt update
    sudo apt install -y wireguard
elif command -v yum &> /dev/null; then
    sudo yum install -y wireguard-tools
elif command -v pacman &> /dev/null; then
    sudo pacman -S wireguard-tools
else
    echo "Please install WireGuard manually"
    exit 1
fi

# Copy configuration
sudo cp "$GATEWAY_CONFIG" /etc/wireguard/wg-practice.conf
sudo chmod 600 /etc/wireguard/wg-practice.conf

# Enable IP forwarding
echo 'net.ipv4.ip_forward = 1' | sudo tee -a /etc/sysctl.conf
sudo sysctl -p

# Enable and start WireGuard
sudo systemctl enable wg-quick@wg-practice
sudo systemctl start wg-quick@wg-practice

echo "Gateway installed and started successfully"
echo "Status: $(sudo wg show)"
EOF
    
    # Client installation script
    cat > "$CONFIG_DIR/scripts/install-client.sh" << 'EOF'
#!/bin/bash
# Install and configure WireGuard client

set -e

CLIENT_CONFIG="$1"
GATEWAY_ENDPOINT="$2"

if [ -z "$CLIENT_CONFIG" ] || [ -z "$GATEWAY_ENDPOINT" ]; then
    echo "Usage: $0 <path-to-client-config> <gateway-endpoint>"
    echo "Example: $0 ./wg-practice.conf gateway.lawfirm.com"
    exit 1
fi

# Install WireGuard
if command -v apt &> /dev/null; then
    sudo apt update
    sudo apt install -y wireguard
elif command -v yum &> /dev/null; then
    sudo yum install -y wireguard-tools
elif command -v pacman &> /dev/null; then
    sudo pacman -S wireguard-tools
else
    echo "Please install WireGuard manually"
    exit 1
fi

# Update config with actual gateway endpoint
sed "s/GATEWAY_ENDPOINT/$GATEWAY_ENDPOINT/g" "$CLIENT_CONFIG" > /tmp/wg-practice.conf

# Copy configuration
sudo cp /tmp/wg-practice.conf /etc/wireguard/wg-practice.conf
sudo chmod 600 /etc/wireguard/wg-practice.conf
rm /tmp/wg-practice.conf

# Enable and start WireGuard
sudo systemctl enable wg-quick@wg-practice
sudo systemctl start wg-quick@wg-practice

echo "Client installed and connected successfully"
echo "Status: $(sudo wg show)"
EOF
    
    chmod +x "$CONFIG_DIR/scripts"/*.sh
    print_success "Installation scripts created"
}

# Create management scripts
create_management_scripts() {
    print_info "Creating management scripts..."
    
    # Add new attorney script
    cat > "$CONFIG_DIR/scripts/add-attorney.sh" << 'EOF'
#!/bin/bash
# Add new attorney to practice VPN

set -e

ATTORNEY_ID="$1"
CLIENT_IP="$2"

if [ -z "$ATTORNEY_ID" ] || [ -z "$CLIENT_IP" ]; then
    echo "Usage: $0 <attorney-id> <client-ip>"
    echo "Example: $0 john-doe 10.0.0.10"
    exit 1
fi

# Run the main generator for this attorney
../generate-configs.sh add-client "$ATTORNEY_ID" "$CLIENT_IP"

echo "Attorney $ATTORNEY_ID added to practice VPN"
echo "Configuration files created in clients/$ATTORNEY_ID/"
echo "Update gateway configuration and restart WireGuard"
EOF
    
    # Remove attorney script
    cat > "$CONFIG_DIR/scripts/remove-attorney.sh" << 'EOF'
#!/bin/bash
# Remove attorney from practice VPN

set -e

ATTORNEY_ID="$1"

if [ -z "$ATTORNEY_ID" ]; then
    echo "Usage: $0 <attorney-id>"
    exit 1
fi

if [ ! -d "../clients/$ATTORNEY_ID" ]; then
    echo "Attorney $ATTORNEY_ID not found"
    exit 1
fi

# Get the public key
PUBLIC_KEY=$(cat "../clients/$ATTORNEY_ID/public.key")

# Remove from gateway config
sed -i "/# Attorney: $ATTORNEY_ID/,/AllowedIPs.*32/d" ../gateway/wg-practice.conf

# Remove client directory
rm -rf "../clients/$ATTORNEY_ID"

echo "Attorney $ATTORNEY_ID removed from practice VPN"
echo "Public key: $PUBLIC_KEY"
echo "Update gateway configuration and restart WireGuard"
EOF
    
    chmod +x "$CONFIG_DIR/scripts"/*.sh
    print_success "Management scripts created"
}

# Generate README
create_readme() {
    cat > "$CONFIG_DIR/README.md" << EOF
# ${PRACTICE_NAME} VPN Configuration

This directory contains WireGuard VPN configurations for the ${PRACTICE_NAME} 2d Chair practice network.

## Directory Structure

- \`gateway/\` - Gateway server configuration
- \`clients/\` - Individual attorney configurations  
- \`scripts/\` - Installation and management scripts

## Quick Setup

### 1. Gateway Setup
\`\`\`bash
# On the gateway server
sudo ./scripts/install-gateway.sh gateway/wg-practice.conf
\`\`\`

### 2. Client Setup
\`\`\`bash
# On each attorney's machine
./scripts/install-client.sh clients/ATTORNEY_ID/wg-practice.conf GATEWAY_ENDPOINT
\`\`\`

## Adding New Attorneys

\`\`\`bash
./scripts/add-attorney.sh new-attorney-id 10.0.0.X
\`\`\`

## Security Notes

- Keep private keys secure and never share them
- Use unique pre-shared keys for each client
- Regularly rotate keys (recommended: every 6 months)
- Monitor VPN logs for unauthorized access

## Troubleshooting

- Check status: \`sudo wg show\`
- View logs: \`sudo journalctl -u wg-quick@wg-practice\`
- Test connectivity: \`ping 10.0.0.1\`

## Network Layout

- Gateway: ${GATEWAY_IP}
- Network: ${NETWORK_CIDR}
- Port: ${VPN_PORT}/UDP

EOF
    
    print_success "README created"
}

# Main function
main() {
    local command=${1:-"setup"}
    
    echo "======================================"
    echo "   2d Chair VPN Configuration Generator"
    echo "======================================"
    echo
    
    check_prerequisites
    
    case $command in
        "setup")
            print_info "Setting up practice VPN configuration..."
            setup_config_dir
            generate_gateway_config
            
            # Ask for attorneys to add
            echo
            print_info "Add attorneys to the practice network:"
            echo "Enter attorney information (press Enter with empty ID to finish)"
            
            ip_counter=2
            while true; do
                read -p "Attorney ID: " attorney_id
                if [ -z "$attorney_id" ]; then
                    break
                fi
                
                client_ip="10.0.0.$ip_counter"
                generate_client_config "$attorney_id" "$client_ip"
                ip_counter=$((ip_counter + 1))
            done
            
            create_install_scripts
            create_management_scripts
            create_readme
            
            print_success "VPN configuration setup complete!"
            print_info "Configuration files created in: $CONFIG_DIR"
            ;;
            
        "add-client")
            attorney_id=$2
            client_ip=$3
            
            if [ -z "$attorney_id" ] || [ -z "$client_ip" ]; then
                print_error "Usage: $0 add-client <attorney-id> <client-ip>"
                exit 1
            fi
            
            generate_client_config "$attorney_id" "$client_ip"
            ;;
            
        *)
            echo "Usage: $0 [setup|add-client <attorney-id> <client-ip>]"
            exit 1
            ;;
    esac
}

# Run main function
main "$@"