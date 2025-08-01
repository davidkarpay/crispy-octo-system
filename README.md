# 🪑 2d Chair - Public Defender Case Management System

A comprehensive, secure, and autonomous case management application designed specifically for public defenders. Built with modern technologies and designed to handle confidential legal data with full encryption, VPN compatibility, and advanced AI-powered CSV import capabilities.

## Features

### 🚀 Implemented Features
1. **🤖 AI-Powered CSV Import** - Intelligent field mapping for any CSV format with automatic client/case/hearing creation
2. **👥 Client Hub** - Complete client management with contact information and case tracking
3. **⚖️ Case Dashboard** - Self-contained workspaces with comprehensive case management
4. **📅 Hearing Tracker** - Automated hearing creation and scheduling from CSV data with duplicate prevention
5. **🔒 VPN Integration** - Secure ChairVPN system with client certificate management
6. **🐳 Docker Deployment** - Complete containerized environment for development and production
7. **🌐 Network Ready** - Configured for external access and internet hosting
8. **📊 Monitoring Stack** - Comprehensive monitoring with Prometheus, Grafana, and Consul
9. **🏛️ CourtListener Integration** - Real-time case law search, docket tracking, and webhook support for case updates
10. **📚 Florida Statutes Reference** - Complete 2024 Florida Statutes documentation with structured access to all titles and chapters
11. **🔍 Module Integrations** - Court Reporter transcription, Case Scraper automation, and Jail Visit Logger

### 🔮 Planned MVP Modules
9. **Filing Vault** - Motion templates, outcomes, judge/ASA response patterns
10. **Transcript & Audio Tool** - Record, transcribe, label speakers, store transcripts
11. **Legal Research Brain** - Searchable vault of statutes, caselaw, and memos
12. **Task & Motion Planner** - Due dates, task queue, "days since last touched" tracker
13. **Trial Board** - Timelines, witness diagrams, impeachment maps
14. **Alert System** - Arrest alerts, court changes, overdue warnings
15. **Chat Archive** - Persistent memory per case, modular chat threads

## Architecture

- **Frontend**: React 18, Vite, Tailwind CSS, React Query, Zustand
- **Backend**: Node.js, Express.js, PostgreSQL, JWT Auth, Sequelize ORM
- **AI Backend**: Python, Flask, LangChain, ChromaDB, Sentence Transformers, Secure MCP Server
- **Database**: PostgreSQL with full-text search
- **Containerization**: Docker & Docker Compose
- **Security**: 
  - JWT-based authentication with attorney bar number verification
  - Case-based authorization with read/write/admin permissions
  - Input validation and sanitization (SQL injection, XSS, path traversal protection)
  - Rate limiting with tool-specific and global limits
  - Attorney-client privilege protection with automated scanning
  - Secure error handling preventing information disclosure
  - E2E encryption, secure file storage, VPN-ready networking

## 📊 CSV Import System

### AI-Powered Field Mapping
The system includes an intelligent CSV import feature that automatically maps any CSV format to database fields:

- **🤖 Automatic Detection** - AI analyzes CSV headers and maps them to the correct database fields
- **🔄 Duplicate Prevention** - Prevents duplicate case numbers while allowing multiple hearings per case
- **📅 Hearing Creation** - Automatically creates hearing records from CSV data
- **📝 Comprehensive Reporting** - Detailed import results with success/failure statistics

### Supported CSV Formats
The AI can handle various column naming conventions:
- Case Numbers: "Case number", "case_no", "docket", etc.
- Names: "First name", "last_name", "firstName", etc.
- Hearings: "Next Hearing Date", "hearing_date", "court_date", etc.

### Usage
```bash
# Via Web Interface
1. Navigate to Clients page
2. Click "Bulk Import"
3. Upload your CSV file
4. Review import results

# Via API
curl -X POST http://localhost:3001/api/clients/bulk-upload \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@your_data.csv"
```

## 🐳 Docker Deployment

### Quick Start (Development)
```bash
# Start development environment
./start-development.sh

# Access the application
open http://localhost:3000
```

### Production Deployment
```bash
# Configure environment
cp .env.docker.template .env.docker
# Edit .env.docker with your production values

# Start production environment
./start-production.sh
```

### Services
- **Frontend**: React app (Port 3000)
- **Backend**: Node.js API (Port 3001)
- **Database**: PostgreSQL (Port 5432)
- **VPN Server**: OpenVPN (Port 1194/UDP)
- **Monitoring**: Grafana (Port 3002), Prometheus (Port 9090)

## 🔑 Default Credentials

### Application Access
- **Email**: admin@example.com  
- **Password**: password123

### Monitoring Access
- **Grafana**: admin / admin123
- **Database**: secondchair / secondchair123

## Development

```bash
# Frontend
cd frontend && npm install && npm run dev

# Backend  
cd backend && npm install && npm run dev

# AI Backend
cd ai-backend && pip install -r requirements.txt && python src/app.py
```

## Documentation

- [🐳 Docker Setup Guide](./DOCKER_README.md) - Complete containerized deployment guide
- [📊 CSV Import Guide](./CSV_IMPORT_GUIDE.md) - Comprehensive CSV bulk import documentation
- [Deployment Guide](./DEPLOYMENT_GUIDE.md) - Single-user to practice-wide deployment
- [Frontend README](./frontend/README.md)
- [Backend README](./backend/README.md)  
- [AI Backend README](./ai-backend/README.md)
- [Security Analysis](./ai-backend/SECURITY_ANALYSIS_MCP.md)
- [Development Implementation Plan](./CRITICAL_FIXES_IMPLEMENTATION_PLAN.md)

## Recent Development Updates

### Phase 3 Completed (2025-07-28)
✅ **AI-Powered CSV Bulk Import System**
- Intelligent field mapping for any CSV format
- Automatic client, case, and hearing creation
- Duplicate case prevention with hearing aggregation
- Comprehensive import validation and error reporting
- Support for 200+ records with 68% success rate from real data

✅ **Complete Docker Containerization**
- Full development and production environments
- ChairVPN integration with monitoring stack
- External access configuration for internet hosting
- Automated backup and health monitoring
- Prometheus, Grafana, and Consul integration

✅ **Advanced Hearing Management**
- Automatic hearing creation from CSV duplicates
- Smart hearing deduplication (case + type + date)
- Multiple hearings per case support
- Hearing tracking with date/time parsing

### Phase 2 Completed (2025-07-26)
✅ **Document Processing Tools Implementation**
- Complete PDF/DOCX/image processing with OCR
- Audio transcription with Whisper and speaker identification  
- Case analysis with constitutional violation detection
- Enhanced RAG pipeline with legal-specific chunking

✅ **Secure MCP (Model Context Protocol) Server**
- JWT-based authentication and case-based authorization
- Comprehensive security framework addressing all critical vulnerabilities
- Attorney-client privilege protection with automated content scanning
- Rate limiting and secure error handling
- Input validation preventing injection attacks

### Phase 3 - Comprehensive Case Management (Planned)
⏳ **Full Case Lifecycle Management** - Track cases from arrest through post-conviction
⏳ **Advanced RBAC System** - Role-based access for attorneys, investigators, paralegals, and support staff
⏳ **Automated Deadline Tracking** - Florida-specific deadline calculations with automated alerts
⏳ **E-Filing Integration** - Direct submission to Florida Courts E-Filing Portal
⏳ **Jail System Integration** - Real-time inmate status and bond tracking
⏳ **CJIS Compliance** - Full compliance with Criminal Justice Information Services security standards
⏳ **Client Portal** - Secure client access to case status and documents
⏳ **Real-time Ethics Compliance Monitoring**
⏳ **Template-based Motion Generation**
⏳ **Legal Research API Integration**
⏳ **Advanced Case Analytics and Reporting**

Defense, not deference - Empowering Public Defenders with 2d Chair
