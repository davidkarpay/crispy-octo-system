# 2d Chair AI Backend

Advanced AI-powered legal analysis and document processing backend for the 2d Chair public defender case management system.

## Overview

The AI Backend provides secure, attorney-client privilege-compliant AI tools for legal document analysis, case research, motion generation, and transcript processing. Built with enterprise-grade security for handling confidential legal information.

## Architecture

### Core Components

- **Secure MCP Server**: Model Context Protocol server with comprehensive security
- **Document Processing**: PDF, DOCX, image processing with OCR and legal entity extraction
- **Legal Research Tools**: Statute search, case law research, precedent analysis
- **Case Analysis Engine**: Constitutional violation detection, charge analysis, defense strategy
- **Transcript Processing**: Audio transcription with speaker identification and legal moment detection
- **Enhanced RAG Pipeline**: Legal-specific vector search with citation extraction

### Security Framework

The 2d Chair AI Backend implements enterprise-grade security specifically designed for legal software:

- **Authentication**: JWT-based with attorney bar number verification
- **Authorization**: Case-based access control with read/write/admin permissions
- **Input Validation**: Comprehensive sanitization preventing injection attacks
- **Rate Limiting**: Tool-specific and global limits to prevent abuse
- **Privilege Protection**: Automated attorney-client privilege scanning and redaction
- **Secure Error Handling**: Generic error messages preventing information disclosure
- **Audit Logging**: Complete security event logging for compliance

## Installation

### Prerequisites

- Python 3.9+
- Virtual environment (recommended)
- PostgreSQL database
- Ollama (for local LLM inference)

### Setup

1. **Create Virtual Environment**
```bash
python -m venv venv
source venv/bin/activate  # On Windows: venv\Scripts\activate
```

2. **Install Dependencies**
```bash
pip install -r requirements.txt
```

3. **Environment Configuration**
```bash
cp .env.example .env
# Edit .env with your configuration
```

4. **Database Setup**
```bash
# Ensure PostgreSQL is running
# Database will be created automatically on first run
```

5. **Start the Server**
```bash
python src/app.py
```

## Configuration

### Environment Variables

```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/2d_chair

# AI Configuration
OLLAMA_BASE_URL=http://localhost:11434
MODEL_NAME=mistral:latest

# Security
LEGAL_TOOLS_SECRET_KEY=your-secret-key-here
JWT_EXPIRY_HOURS=8

# File Storage
LEGAL_DOCS_BASE_DIR=/secure/legal_docs
MAX_FILE_SIZE=104857600  # 100MB

# Logging
LOG_LEVEL=INFO
```

## API Usage

### Secure MCP Server

The MCP server provides secure access to legal AI tools through JWT authentication:

```python
from src.mcp import SecureLegalToolsServer, ToolRequest

# Initialize 2d Chair server
server = SecureLegalToolsServer(secret_key="your-secret-key")

# Create user token
token = server.create_user_token(
    user_id="attorney_123",
    bar_number="FL12345", 
    permissions=["read", "write", "research"]
)

# Grant case access
server.grant_case_access("attorney_123", "CASE-2024-001", "write")

# Make secure tool call
request = ToolRequest(
    tool_name="search_statutes",
    parameters={"query": "criminal procedure", "jurisdiction": "FL"},
    auth_header=f"Bearer {token}"
)

response = server.call_tool(request)
```

### Available Tools

#### 1. Legal Research
- **search_statutes**: Search Florida statutes and federal laws
- **find_case_law**: Find relevant case law and precedents

#### 2. Document Processing  
- **process_document**: Process legal documents with OCR and entity extraction
- **transcribe_audio**: Transcribe legal audio with speaker identification

#### 3. Case Analysis
- **analyze_case**: Comprehensive case analysis with constitutional review
- **generate_motion**: Generate legal motions with case law integration

#### 4. Vector Search
- **legal_similarity_search**: Semantic search across legal documents

## Security Features

### Input Validation

All inputs are validated and sanitized:

```python
from src.mcp.security import SecurityValidator

# File path validation
safe_path = SecurityValidator.validate_file_path(user_path, user_id)

# Query sanitization  
clean_query = SecurityValidator.sanitize_query(user_query)

# Case ID validation
valid_case_id = SecurityValidator.validate_case_id(case_id)
```

### Privilege Protection

Automated scanning for attorney-client privilege violations:

```python
from src.mcp.security import PrivilegeProtection

violations = PrivilegeProtection.scan_for_privilege_violations(content)
redacted = PrivilegeProtection.redact_privileged_content(content, case_id)
```

### Rate Limiting

Tool-specific rate limits prevent abuse:

- Statute searches: 20 per 5 minutes
- Document processing: 5 per 10 minutes  
- Audio transcription: 3 per 30 minutes
- Global limit: 100 requests per hour per user

## Testing

### Security Test Suite

Run comprehensive security tests:

```bash
python src/mcp/test_secure_integration.py
```

Tests verify:
- Authentication enforcement
- Input validation effectiveness
- Authorization controls
- Rate limiting functionality
- Privilege protection
- Secure error handling

### Unit Tests

```bash
python -m pytest tests/
```

## Development

### Adding New Tools

1. **Create Tool Handler**
```python
def _secure_handle_new_tool(self, request: ToolRequest) -> Dict[str, Any]:
    """Handle new tool requests"""
    params = request.parameters
    # Tool implementation
    return result
```

2. **Define Tool in Server**
```python
tools["new_tool"] = LegalToolDefinition(
    name="new_tool",
    category=ToolCategory.ANALYSIS,
    description="Description of new tool",
    parameters={"param": {"type": "string", "required": True}},
    handler=self._secure_handle_new_tool
)
```

3. **Configure Security**
```python
TOOL_SECURITY_CONFIG = {
    'new_tool': {
        'requires_auth': True,
        'requires_case_access': 'read',
        'requires_rate_limit': True
    }
}
```

### Security Guidelines

- All tool handlers must validate inputs using `SecurityValidator`
- Never return raw exceptions to clients
- Log security events for audit trails
- Test privilege protection for all content processing
- Implement appropriate rate limits for new tools

## Deployment

### Production Security Checklist

- [ ] Set strong `LEGAL_TOOLS_SECRET_KEY` 
- [ ] Configure database encryption at rest
- [ ] Enable HTTPS/TLS for all communications
- [ ] Set up proper file system permissions
- [ ] Configure audit log retention
- [ ] Test backup and recovery procedures
- [ ] Verify rate limiting is working
- [ ] Run full security test suite

### Docker Deployment

```dockerfile
FROM python:3.9-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install -r requirements.txt

COPY src/ ./src/
EXPOSE 5000

CMD ["python", "src/app.py"]
```

## Monitoring

### Security Monitoring

Key metrics to monitor:
- Failed authentication attempts
- Rate limit violations
- Privilege violation detections
- File access attempts outside user directories
- Unusual query patterns

### Performance Monitoring

- Response times per tool
- Document processing throughput
- Vector search performance
- Memory usage during transcription
- Database query performance

## Compliance

The 2d Chair AI Backend is designed to meet legal industry compliance requirements:

- **Rule 1.6 (Confidentiality)**: Attorney-client privilege protection
- **Rule 1.1 (Competence)**: Secure technology practices
- **Rule 5.3 (Supervision)**: Audit trails and access controls
- **GDPR/Privacy**: Data protection and user consent
- **SOC 2**: Security controls and monitoring

## Support

For development questions or security concerns:

1. Review the [Security Analysis](./SECURITY_ANALYSIS_MCP.md)
2. Check the test suite for examples
3. Consult the implementation plan documentation

## License

This software is designed for legal professionals and contains security features specifically for attorney-client privileged information. Use only in compliance with applicable legal and ethical requirements.

---

**Built for Justice - Empowering Public Defenders with 2d Chair AI Tools**