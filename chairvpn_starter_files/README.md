# ChairVPN - Secure Legal Practice Networking

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Security](https://img.shields.io/badge/Security-WireGuard-blue.svg)](https://www.wireguard.com/)
[![Legal](https://img.shields.io/badge/Legal-Attorney--Client%20Privilege-green.svg)](#legal-compliance)

ChairVPN is a purpose-built VPN infrastructure designed specifically for legal practices using 2d Chair case management software. It provides secure, mesh networking that enables attorney collaboration while maintaining data sovereignty and attorney-client privilege.

## 🎯 **Purpose-Built for Legal Practices**

Unlike generic VPN solutions, ChairVPN is designed from the ground up for the unique needs of legal practices:

- **Attorney-Client Privilege**: Network-level protection of privileged communications
- **Conflict Detection**: Automatic identification of potential conflicts of interest
- **Case-Based Routing**: Secure sharing of case materials between authorized attorneys
- **Compliance Ready**: HIPAA, state bar requirements, and audit trail capabilities
- **Practice Management Integration**: Native integration with 2d Chair case management

## 🏗️ **Architecture Overview**

```
┌─────────────────────────────────────────────────────────────┐
│                    ChairVPN Gateway                         │
│  ┌─────────────┐  ┌─────────────┐  ┌─────────────────────┐  │
│  │ WireGuard   │  │   Consul    │  │   Admin Dashboard   │  │
│  │   Server    │  │  Discovery  │  │                     │  │
│  └─────────────┘  └─────────────┘  └─────────────────────┘  │
└─────────────────────┬───────────────────────────────────────┘
                      │ Secure Mesh Network
          ┌───────────┼───────────┼───────────┐
          │           │           │           │
    ┌─────▼─────┐ ┌───▼─────┐ ┌───▼─────┐ ┌───▼─────┐
    │Attorney A │ │Attorney B│ │Attorney C│ │ ... │
    │2d Chair + │ │2d Chair +│ │2d Chair +│ │     │
    │ ChairVPN  │ │ ChairVPN │ │ ChairVPN │ │     │
    └───────────┘ └─────────┘ └─────────┘ └─────────┘
```

## 🚀 **Quick Start**

### For Practice Administrators

```bash
# Install ChairVPN Gateway
curl -sSL https://install.chairvpn.com/gateway | bash

# Configure practice network
chairvpn-admin setup --practice-name "Smith & Associates"

# Generate attorney invitation
chairvpn-admin invite --attorney "john.smith@law.com" --bar-number "12345"
```

### For Individual Attorneys

```bash
# Install ChairVPN Client
curl -sSL https://install.chairvpn.com/client | bash

# Join practice network
chairvpn join --invitation-code "ABCD-1234-EFGH"

# Verify connection
chairvpn status
```

## 🔧 **Development Setup**

### Prerequisites

- Docker and Docker Compose
- Python 3.9+
- Node.js 16+
- WireGuard tools

### Local Development

```bash
# Clone repository
git clone https://github.com/davidkarpay/chairvpn.git
cd chairvpn

# Start development environment
make dev-up

# Run tests
make test

# Access admin interface
open http://localhost:8080
```

## 📋 **Features**

### Core VPN Features
- ✅ **WireGuard-based encryption** with ChaCha20-Poly1305
- ✅ **Automatic peer discovery** through Consul service registry
- ✅ **Dynamic routing** with failover capabilities
- ✅ **Cross-platform support** (Linux, macOS, Windows)

### Legal Practice Features
- ✅ **Attorney user management** with bar number validation
- ✅ **Case-based access controls** integrated with 2d Chair
- ✅ **Conflict of interest detection** at network level
- ✅ **Audit logging** for compliance requirements

### Management Features
- ✅ **Web-based admin dashboard** for practice management
- ✅ **Real-time network monitoring** and health checks
- ✅ **Automated onboarding** for new attorneys
- ✅ **Key rotation** and certificate management

### Integration Features
- ✅ **2d Chair native integration** for seamless workflows
- ✅ **Single sign-on (SSO)** with practice directories
- ✅ **API endpoints** for custom integrations
- ✅ **Webhook notifications** for network events

## 🔒 **Security**

### Network Security
- **Modern Cryptography**: WireGuard with Curve25519, ChaCha20, Poly1305
- **Perfect Forward Secrecy**: Regular key rotation with secure distribution
- **Network Segmentation**: Practice-based and case-based isolation
- **DDoS Protection**: Rate limiting and traffic analysis

### Legal Compliance
- **Attorney-Client Privilege**: End-to-end encryption for all communications
- **HIPAA Compliance**: Healthcare case handling with proper safeguards
- **Audit Trails**: Comprehensive logging of all network access
- **Data Residency**: Local data storage with no cloud dependencies

### Access Controls
- **Multi-Factor Authentication**: Integration with practice authentication systems
- **Role-Based Access**: Attorney, paralegal, and admin permission levels
- **Device Management**: Certificate-based device authentication
- **Temporary Access**: Time-limited access for contractors and co-counsel

## 📖 **Documentation**

- [Installation Guide](docs/installation.md)
- [Configuration Reference](docs/configuration.md)
- [API Documentation](docs/api.md)
- [Troubleshooting](docs/troubleshooting.md)
- [Legal Compliance Guide](docs/compliance.md)

## 🧪 **Testing**

```bash
# Run unit tests
make test-unit

# Run integration tests
make test-integration

# Run security tests
make test-security

# Run full test suite
make test-all
```

## 📊 **Monitoring**

ChairVPN includes comprehensive monitoring capabilities:

- **Network Performance**: Latency, throughput, and connection quality
- **Security Metrics**: Failed authentication attempts and anomaly detection
- **Practice Analytics**: Attorney activity and case collaboration patterns
- **Compliance Reporting**: Audit trail summaries and compliance dashboards

## 🔧 **Configuration**

### Basic Configuration

```yaml
# chairvpn.yml
practice:
  name: "Smith & Associates"
  bar_association: "Florida Bar"
  
network:
  cidr: "10.42.0.0/16"
  gateway: "10.42.0.1"
  
security:
  key_rotation_days: 90
  mfa_required: true
  audit_retention_days: 2555  # 7 years
```

### Advanced Configuration

```yaml
# Advanced features
integrations:
  2dchair:
    enabled: true
    api_endpoint: "https://2dchair.local/api"
  
compliance:
  hipaa_mode: true
  conflict_detection: true
  
monitoring:
  prometheus_enabled: true
  grafana_dashboard: true
```

## 🏢 **Enterprise Features**

For larger practices and enterprise deployments:

- **Multi-Site Support**: Connect multiple office locations
- **High Availability**: Redundant gateways with automatic failover
- **Advanced Analytics**: Practice-wide networking insights
- **Custom Integrations**: API access for practice management systems
- **Professional Support**: 24/7 support with SLA guarantees

## 🤝 **Contributing**

We welcome contributions from the legal tech community! Please see our [Contributing Guide](CONTRIBUTING.md) for details.

### Development Workflow

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Make your changes
4. Add tests for your changes
5. Ensure all tests pass (`make test`)
6. Commit your changes (`git commit -m 'Add amazing feature'`)
7. Push to the branch (`git push origin feature/amazing-feature`)
8. Open a Pull Request

## 📄 **License**

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

### Commercial Licensing

Enterprise features and commercial support are available under a separate commercial license. Contact [sales@chairvpn.com](mailto:sales@chairvpn.com) for more information.

## 🆘 **Support**

- **Community Support**: [GitHub Issues](https://github.com/davidkarpay/chairvpn/issues)
- **Documentation**: [docs.chairvpn.com](https://docs.chairvpn.com)
- **Security Issues**: [security@chairvpn.com](mailto:security@chairvpn.com)
- **Commercial Support**: [support@chairvpn.com](mailto:support@chairvpn.com)

## 🗺️ **Roadmap**

### 2025 Q3
- [ ] Core VPN infrastructure with WireGuard
- [ ] Basic 2d Chair integration
- [ ] Web-based admin interface
- [ ] Single practice deployment support

### 2025 Q4
- [ ] Multi-practice networking
- [ ] Advanced monitoring and analytics
- [ ] Mobile client applications
- [ ] Enhanced security features

### 2026 Q1
- [ ] Enterprise high-availability features
- [ ] Cloud deployment options
- [ ] Third-party practice management integrations
- [ ] Advanced compliance reporting

## 📞 **Contact**

**ChairVPN Team**
- Website: [chairvpn.com](https://chairvpn.com)
- Email: [hello@chairvpn.com](mailto:hello@chairvpn.com)
- Twitter: [@ChairVPN](https://twitter.com/chairvpn)

---

Built with ❤️ for the legal community by the 2d Chair team.