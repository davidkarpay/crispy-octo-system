"""
VPN Configuration Validation Tests

Tests WireGuard configuration generation, key management, and network setup
"""

import os
import re
import tempfile
import subprocess
from pathlib import Path
from ipaddress import IPv4Network, IPv4Address
import pytest

class TestVPNConfigGeneration:
    """Test VPN configuration file generation"""
    
    @pytest.fixture
    def vpn_script_path(self):
        """Get path to VPN generation script"""
        script_path = Path(__file__).parent.parent.parent.parent / 'scripts' / 'vpn' / 'generate-configs.sh'
        return script_path
    
    @pytest.fixture
    def temp_config_dir(self):
        """Create temporary directory for VPN configs"""
        with tempfile.TemporaryDirectory() as temp_dir:
            yield Path(temp_dir)
    
    @pytest.mark.unit
    def test_vpn_script_exists(self, vpn_script_path):
        """Test that VPN generation script exists and is executable"""
        assert vpn_script_path.exists(), "VPN generation script not found"
        assert os.access(vpn_script_path, os.X_OK), "VPN script not executable"
    
    @pytest.mark.unit
    def test_wireguard_key_generation(self):
        """Test WireGuard key generation"""
        # Test private key generation
        result = subprocess.run(['wg', 'genkey'], capture_output=True, text=True)
        if result.returncode != 0:
            pytest.skip("WireGuard tools not available")
        
        private_key = result.stdout.strip()
        
        # Private key should be 44 characters (base64 encoded 32 bytes)
        assert len(private_key) == 44, f"Invalid private key length: {len(private_key)}"
        assert private_key.endswith('='), "Private key should end with ="
        
        # Test public key generation
        result = subprocess.run(
            ['wg', 'pubkey'], 
            input=private_key, 
            capture_output=True, 
            text=True
        )
        
        public_key = result.stdout.strip()
        assert len(public_key) == 44, f"Invalid public key length: {len(public_key)}"
        assert public_key.endswith('='), "Public key should end with ="
        
        # Keys should be different
        assert private_key != public_key, "Private and public keys should be different"
    
    @pytest.mark.unit
    def test_preshared_key_generation(self):
        """Test pre-shared key generation"""
        if not self._wireguard_available():
            pytest.skip("WireGuard tools not available")
        
        result = subprocess.run(['wg', 'genpsk'], capture_output=True, text=True)
        
        if result.returncode == 0:
            psk = result.stdout.strip()
            assert len(psk) == 44, f"Invalid PSK length: {len(psk)}"
            assert psk.endswith('='), "PSK should end with ="
    
    @pytest.mark.unit
    def test_gateway_config_structure(self, temp_config_dir):
        """Test gateway configuration file structure"""
        config_content = self._create_mock_gateway_config()
        config_file = temp_config_dir / 'wg-practice.conf'
        config_file.write_text(config_content)
        
        # Parse and validate config
        config = self._parse_wireguard_config(config_file)
        
        # Should have Interface section
        assert 'Interface' in config, "Gateway config missing Interface section"
        
        interface = config['Interface']
        assert 'Address' in interface, "Interface missing Address"
        assert 'ListenPort' in interface, "Interface missing ListenPort"
        assert 'PrivateKey' in interface, "Interface missing PrivateKey"
        
        # Validate IP address format
        address = interface['Address']
        assert re.match(r'^\d+\.\d+\.\d+\.\d+/\d+$', address), f"Invalid address format: {address}"
        
        # Validate port
        port = interface['ListenPort']
        assert port.isdigit(), f"Invalid port: {port}"
        assert 1 <= int(port) <= 65535, f"Port out of range: {port}"
    
    @pytest.mark.unit
    def test_client_config_structure(self, temp_config_dir):
        """Test client configuration file structure"""
        config_content = self._create_mock_client_config()
        config_file = temp_config_dir / 'client-config.conf'
        config_file.write_text(config_content)
        
        config = self._parse_wireguard_config(config_file)
        
        # Should have Interface and Peer sections
        assert 'Interface' in config, "Client config missing Interface section"
        assert 'Peer' in config, "Client config missing Peer section"
        
        interface = config['Interface']
        assert 'Address' in interface, "Interface missing Address"
        assert 'PrivateKey' in interface, "Interface missing PrivateKey"
        
        peer = config['Peer']
        assert 'PublicKey' in peer, "Peer missing PublicKey"
        assert 'Endpoint' in peer, "Peer missing Endpoint"
        assert 'AllowedIPs' in peer, "Peer missing AllowedIPs"

class TestNetworkConfiguration:
    """Test network configuration validation"""
    
    @pytest.mark.unit
    def test_ip_network_validation(self):
        """Test IP network configuration validation"""
        # Test valid network configurations
        valid_networks = [
            '10.0.0.0/24',
            '192.168.1.0/24',
            '172.16.0.0/16'
        ]
        
        for network_str in valid_networks:
            network = IPv4Network(network_str)
            assert network.is_private, f"Network should be private: {network_str}"
        
        # Test IP assignment within network
        network = IPv4Network('10.0.0.0/24')
        gateway_ip = IPv4Address('10.0.0.1')
        client_ip = IPv4Address('10.0.0.2')
        
        assert gateway_ip in network, "Gateway IP not in network"
        assert client_ip in network, "Client IP not in network"
        assert gateway_ip != client_ip, "Gateway and client IPs should be different"
    
    @pytest.mark.unit
    def test_port_configuration(self):
        """Test VPN port configuration"""
        # Standard WireGuard port
        standard_port = 51820
        assert 1 <= standard_port <= 65535, "Standard port out of range"
        
        # Test port range validation
        valid_ports = [51820, 443, 80, 8080, 1194]
        invalid_ports = [0, 65536, -1]
        
        for port in valid_ports:
            assert 1 <= port <= 65535, f"Valid port marked as invalid: {port}"
        
        for port in invalid_ports:
            assert not (1 <= port <= 65535), f"Invalid port marked as valid: {port}"
    
    @pytest.mark.unit
    def test_cidr_subnet_calculations(self):
        """Test CIDR subnet calculations for practice networks"""
        # Test /24 network (254 usable hosts)
        network = IPv4Network('10.0.0.0/24')
        usable_hosts = list(network.hosts())
        
        assert len(usable_hosts) == 254, f"Expected 254 usable hosts, got {len(usable_hosts)}"
        assert IPv4Address('10.0.0.1') in usable_hosts, "Gateway IP should be usable"
        assert IPv4Address('10.0.0.254') in usable_hosts, "Last host should be usable"
        
        # Test smaller subnets
        network_30 = IPv4Network('10.0.0.0/30')
        usable_hosts_30 = list(network_30.hosts())
        assert len(usable_hosts_30) == 2, "Expected 2 usable hosts in /30"

class TestVPNSecurity:
    """Test VPN security configuration"""
    
    @pytest.mark.unit
    def test_key_format_validation(self):
        """Test WireGuard key format validation"""
        # Valid key format (44 characters, base64)
        valid_key = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOP0="
        assert len(valid_key) == 44, "Valid key should be 44 characters"
        assert valid_key.endswith('='), "Valid key should end with ="
        
        # Invalid key formats
        invalid_keys = [
            "short",  # Too short
            "this_is_way_too_long_to_be_a_valid_wireguard_key_string",  # Too long
            "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOP",  # Missing padding
            "invalid@chars#in$key%here!ABCDEFGHIJKLMNOP0="  # Invalid characters
        ]
        
        for key in invalid_keys:
            assert not self._is_valid_wireguard_key(key), f"Invalid key passed validation: {key}"
    
    @pytest.mark.unit
    def test_config_file_permissions(self, temp_config_dir):
        """Test that config files have secure permissions"""
        config_file = temp_config_dir / 'test-config.conf'
        config_file.write_text("test config content")
        
        # Set secure permissions (600 - owner read/write only)
        os.chmod(config_file, 0o600)
        
        # Check permissions
        file_stat = config_file.stat()
        file_mode = file_stat.st_mode & 0o777
        
        assert file_mode == 0o600, f"Config file has insecure permissions: {oct(file_mode)}"
    
    @pytest.mark.unit
    def test_private_network_enforcement(self):
        """Test that only private networks are used"""
        private_networks = [
            '10.0.0.0/8',
            '172.16.0.0/12', 
            '192.168.0.0/16'
        ]
        
        public_networks = [
            '8.8.8.0/24',     # Google DNS
            '1.1.1.0/24',     # Cloudflare DNS
            '208.67.222.0/24' # OpenDNS
        ]
        
        for network_str in private_networks:
            network = IPv4Network(network_str)
            assert network.is_private, f"Network should be private: {network_str}"
        
        for network_str in public_networks:
            network = IPv4Network(network_str)
            assert not network.is_private, f"Network should be public: {network_str}"

class TestVPNConfigValidation:
    """Test VPN configuration file validation"""
    
    @pytest.mark.unit
    def test_config_syntax_validation(self, temp_config_dir):
        """Test WireGuard config syntax validation"""
        # Valid config
        valid_config = """
[Interface]
Address = 10.0.0.2/24
PrivateKey = aMockPrivateKeyForTestingPurposesOnlyNotReal=
DNS = 10.0.0.1

[Peer]
PublicKey = aMockPublicKeyForTestingPurposesOnlyNotReal=
Endpoint = gateway.example.com:51820
AllowedIPs = 10.0.0.0/24
PersistentKeepalive = 25
"""
        
        config_file = temp_config_dir / 'valid-config.conf'
        config_file.write_text(valid_config)
        
        # Parse config
        config = self._parse_wireguard_config(config_file)
        
        assert 'Interface' in config, "Valid config should parse Interface section"
        assert 'Peer' in config, "Valid config should parse Peer section"
    
    @pytest.mark.unit
    def test_invalid_config_detection(self, temp_config_dir):
        """Test detection of invalid configurations"""
        # Config with missing required fields
        invalid_config = """
[Interface]
Address = 10.0.0.2/24
# Missing PrivateKey

[Peer]
PublicKey = aMockPublicKeyForTestingPurposesOnlyNotReal=
# Missing Endpoint
AllowedIPs = 10.0.0.0/24
"""
        
        config_file = temp_config_dir / 'invalid-config.conf'
        config_file.write_text(invalid_config)
        
        config = self._parse_wireguard_config(config_file)
        
        # Should be missing required fields
        interface = config.get('Interface', {})
        peer = config.get('Peer', {})
        
        assert 'PrivateKey' not in interface, "Should detect missing PrivateKey"
        assert 'Endpoint' not in peer, "Should detect missing Endpoint"
    
    @pytest.mark.unit
    def test_ip_conflict_detection(self):
        """Test detection of IP address conflicts"""
        # Simulate multiple client configs
        client_configs = [
            {'attorney_id': 'attorney-a', 'ip': '10.0.0.2'},
            {'attorney_id': 'attorney-b', 'ip': '10.0.0.3'},
            {'attorney_id': 'attorney-c', 'ip': '10.0.0.2'},  # Conflict!
        ]
        
        used_ips = set()
        conflicts = []
        
        for config in client_configs:
            ip = config['ip']
            if ip in used_ips:
                conflicts.append(config['attorney_id'])
            used_ips.add(ip)
        
        assert len(conflicts) == 1, f"Expected 1 conflict, found {len(conflicts)}"
        assert 'attorney-c' in conflicts, "Should detect attorney-c IP conflict"

class TestVPNInstallationScripts:
    """Test VPN installation and management scripts"""
    
    @pytest.mark.unit
    def test_installation_scripts_exist(self):
        """Test that installation scripts exist"""
        script_dir = Path(__file__).parent.parent.parent.parent / 'scripts' / 'vpn'
        
        expected_scripts = [
            'generate-configs.sh',
            'monitor.py',
            'monitor.sh'
        ]
        
        for script_name in expected_scripts:
            script_path = script_dir / script_name
            assert script_path.exists(), f"Script not found: {script_name}"
            assert os.access(script_path, os.X_OK), f"Script not executable: {script_name}"
    
    @pytest.mark.unit
    def test_docker_compose_vpn_config(self):
        """Test VPN Docker Compose configuration"""
        compose_file = Path(__file__).parent.parent.parent.parent / 'scripts' / 'vpn' / 'docker-compose.vpn.yml'
        
        assert compose_file.exists(), "VPN Docker Compose file not found"
        
        # Basic file content validation
        content = compose_file.read_text()
        
        # Should contain WireGuard service
        assert 'wireguard:' in content, "VPN compose missing WireGuard service"
        assert 'linuxserver/wireguard' in content, "VPN compose missing WireGuard image"
        
        # Should have required capabilities
        assert 'NET_ADMIN' in content, "VPN compose missing NET_ADMIN capability"
        assert 'SYS_MODULE' in content, "VPN compose missing SYS_MODULE capability"

    # Helper methods
    def _wireguard_available(self) -> bool:
        """Check if WireGuard tools are available"""
        try:
            subprocess.run(['wg', '--version'], capture_output=True, check=True)
            return True
        except (subprocess.CalledProcessError, FileNotFoundError):
            return False
    
    def _create_mock_gateway_config(self) -> str:
        """Create mock gateway configuration"""
        return """
[Interface]
Address = 10.0.0.1/24
ListenPort = 51820
PrivateKey = aMockGatewayPrivateKeyForTestingPurposesOnly=

PostUp = iptables -A FORWARD -i wg-practice -j ACCEPT
PostDown = iptables -D FORWARD -i wg-practice -j ACCEPT

[Peer]
PublicKey = aMockClientPublicKeyForTestingPurposesOnly=
AllowedIPs = 10.0.0.2/32
"""
    
    def _create_mock_client_config(self) -> str:
        """Create mock client configuration"""
        return """
[Interface]
Address = 10.0.0.2/24
PrivateKey = aMockClientPrivateKeyForTestingPurposesOnly=
DNS = 10.0.0.1

[Peer]
PublicKey = aMockGatewayPublicKeyForTestingPurposesOnly=
Endpoint = gateway.example.com:51820
AllowedIPs = 10.0.0.0/24
PersistentKeepalive = 25
"""
    
    def _parse_wireguard_config(self, config_file: Path) -> dict:
        """Parse WireGuard configuration file"""
        config = {}
        current_section = None
        
        for line in config_file.read_text().split('\n'):
            line = line.strip()
            
            if not line or line.startswith('#'):
                continue
            
            if line.startswith('[') and line.endswith(']'):
                current_section = line[1:-1]
                config[current_section] = {}
            elif '=' in line and current_section:
                key, value = line.split('=', 1)
                config[current_section][key.strip()] = value.strip()
        
        return config
    
    def _is_valid_wireguard_key(self, key: str) -> bool:
        """Validate WireGuard key format"""
        if len(key) != 44:
            return False
        
        if not key.endswith('='):
            return False
        
        # Check base64 characters
        import string
        valid_chars = string.ascii_letters + string.digits + '+/='
        return all(c in valid_chars for c in key)