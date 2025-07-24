# Open WebUI Integration for Second Chair Case Management System

## Overview

This document outlines the integration of [Open WebUI](https://github.com/open-webui/open-webui) as the AI interface layer for the Second Chair case management system. Open WebUI provides a clean, secure, and feature-rich interface for interacting with local LLMs like Mistral.

## Architecture

```
┌─────────────────────┐     ┌──────────────────┐     ┌─────────────────────┐
│  GitHub Pages       │     │  Local Server    │     │  Open WebUI         │
│  (Second Chair UI)  │────▶│  (Proxy/Bridge)  │────▶│  (AI Interface)     │
│                     │     │                  │     │                     │
│ - React Frontend    │     │ - API Bridge     │     │ - Chat Interface    │
│ - Static Assets     │     │ - CORS Handling  │     │ - File Uploads      │
│ - Case Management   │     │ - Authentication │     │ - Chat History      │
└─────────────────────┘     └──────────────────┘     │ - Multi-user        │
                                                      └─────────────────────┘
                                                               │
                                                      ┌─────────────────────┐
                                                      │  Ollama + Mistral   │
                                                      │  (LLM Backend)      │
                                                      │                     │
                                                      │ - Local Execution   │
                                                      │ - No Internet Req.  │
                                                      │ - Privacy-First     │
                                                      └─────────────────────┘
```

## Benefits of Open WebUI Integration

### 1. **Enhanced User Experience**
- Clean, modern chat interface
- File upload capabilities for legal documents
- Conversation history and context retention
- Multi-modal support (text, documents, images)

### 2. **Security & Privacy**
- Completely local execution
- No data sent to external services
- Self-hosted with full control
- Secure authentication and user management

### 3. **Developer Benefits**
- OpenAI-compatible API endpoints
- Easy integration with existing code
- Well-documented REST API
- Active community and development

### 4. **Operational Advantages**
- Multi-user support for law firms
- Role-based access control
- Persistent chat sessions
- Easy model switching (Mistral, LLaMA, etc.)

## Installation & Setup

### Option 1: Docker Compose (Recommended)

Create `docker-compose.open-webui.yml`:

```yaml
version: '3.8'

services:
  ollama:
    image: ollama/ollama:latest
    container_name: second-chair-ollama
    ports:
      - "11434:11434"
    volumes:
      - ollama_data:/root/.ollama
    restart: unless-stopped
    environment:
      - OLLAMA_ORIGINS=*
    command: serve

  open-webui:
    image: ghcr.io/open-webui/open-webui:main
    container_name: second-chair-open-webui
    ports:
      - "3000:8080"
    environment:
      - OLLAMA_BASE_URL=http://ollama:11434
      - WEBUI_SECRET_KEY=your-secret-key-here
      - WEBUI_AUTH_TRUSTED_EMAIL_HEADER=X-User-Email
      - ENABLE_SIGNUP=false  # Disable public signup
    volumes:
      - open_webui_data:/app/backend/data
    depends_on:
      - ollama
    restart: unless-stopped

  # Bridge API for GitHub Pages integration
  api-bridge:
    build: ./api-bridge
    container_name: second-chair-bridge
    ports:
      - "3001:3001"
    environment:
      - OPEN_WEBUI_URL=http://open-webui:8080
      - CORS_ORIGIN=https://your-github-pages-url.github.io
      - JWT_SECRET=your-jwt-secret
    depends_on:
      - open-webui
    restart: unless-stopped

volumes:
  ollama_data:
  open_webui_data:
```

### Option 2: Manual Setup

```bash
# 1. Install and start Ollama
curl -fsSL https://ollama.com/install.sh | sh
ollama serve &
ollama pull mistral

# 2. Run Open WebUI
docker run -d \
  --name second-chair-open-webui \
  -p 3000:8080 \
  -e OLLAMA_BASE_URL=http://host.docker.internal:11434 \
  -e WEBUI_SECRET_KEY=your-secret-key \
  -e ENABLE_SIGNUP=false \
  -v open-webui:/app/backend/data \
  ghcr.io/open-webui/open-webui:main

# 3. Access at http://localhost:3000
```

## API Bridge Implementation

Create `api-bridge/server.js` for GitHub Pages integration:

```javascript
const express = require('express');
const cors = require('cors');
const axios = require('axios');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// CORS configuration for GitHub Pages
app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));

app.use(express.json());

// Open WebUI API proxy endpoints
app.post('/api/chat/completions', async (req, res) => {
  try {
    const response = await axios.post(
      `${process.env.OPEN_WEBUI_URL}/api/chat/completions`,
      req.body,
      {
        headers: {
          'Content-Type': 'application/json',
          'Authorization': req.headers.authorization
        }
      }
    );
    res.json(response.data);
  } catch (error) {
    console.error('Open WebUI API Error:', error.message);
    res.status(500).json({ error: 'Failed to connect to Open WebUI' });
  }
});

// Document upload proxy
app.post('/api/upload', async (req, res) => {
  try {
    const formData = new FormData();
    formData.append('file', req.body.file);
    
    const response = await axios.post(
      `${process.env.OPEN_WEBUI_URL}/api/v1/documents`,
      formData,
      {
        headers: {
          'Authorization': req.headers.authorization,
          ...formData.getHeaders()
        }
      }
    );
    res.json(response.data);
  } catch (error) {
    res.status(500).json({ error: 'Upload failed' });
  }
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'Second Chair API Bridge' });
});

app.listen(PORT, () => {
  console.log(`API Bridge running on port ${PORT}`);
});
```

## Frontend Integration

Update `frontend/src/services/openWebUIService.js`:

```javascript
class OpenWebUIService {
  constructor() {
    this.baseURL = process.env.NODE_ENV === 'production' 
      ? 'https://your-bridge-api.com'  // Your API bridge URL
      : 'http://localhost:3001';
    this.token = localStorage.getItem('openwebui_token');
  }

  async sendMessage(message, context = '', caseId = null) {
    try {
      const response = await fetch(`${this.baseURL}/api/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${this.token}`
        },
        body: JSON.stringify({
          model: 'mistral',
          messages: [
            {
              role: 'system',
              content: `You are a legal AI assistant for public defenders. ${context}`
            },
            {
              role: 'user', 
              content: message
            }
          ],
          stream: false
        })
      });

      if (!response.ok) {
        throw new Error('Failed to get AI response');
      }

      const data = await response.json();
      return {
        answer: data.choices[0].message.content,
        confidence: 0.8, // Placeholder
        sources: []
      };
    } catch (error) {
      console.error('Open WebUI Error:', error);
      return {
        answer: 'I apologize, but I encountered an error connecting to the AI service.',
        confidence: 0.0,
        sources: []
      };
    }
  }

  async uploadDocument(file, caseId) {
    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('caseId', caseId);

      const response = await fetch(`${this.baseURL}/api/upload`, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.token}`
        },
        body: formData
      });

      return await response.json();
    } catch (error) {
      console.error('Upload Error:', error);
      throw error;
    }
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('openwebui_token', token);
  }
}

export default new OpenWebUIService();
```

## Environment Configuration

Update `.env.example`:

```bash
# Open WebUI Integration
OPEN_WEBUI_URL=http://localhost:3000
OPEN_WEBUI_API_KEY=your-api-key
ENABLE_OPEN_WEBUI=true

# API Bridge (for GitHub Pages)
API_BRIDGE_URL=http://localhost:3001
CORS_ORIGIN=https://yourusername.github.io

# Ollama Configuration (if running separately)
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=mistral
```

## Security Considerations

### 1. **Authentication**
- Use strong API keys for Open WebUI
- Implement JWT tokens for API bridge
- Consider OAuth integration for multi-user setups

### 2. **Network Security**
- Run on private networks when possible
- Use HTTPS for production deployments
- Implement rate limiting on API bridge

### 3. **Data Privacy**
- All processing stays local
- No data sent to external services
- Regular backups of chat history and documents

### 4. **Access Control**
- Disable public signup in Open WebUI
- Use role-based access for law firms
- Monitor and log API usage

## Deployment Options

### Option 1: Local Development
```bash
# Start everything locally
docker-compose -f docker-compose.open-webui.yml up -d
```

### Option 2: VPS Deployment
- Deploy on DigitalOcean, Linode, or similar
- Use reverse proxy (Nginx) for HTTPS
- Configure firewall rules
- Set up automatic backups

### Option 3: Home Server
- Use dedicated machine or NAS
- Configure dynamic DNS
- Set up VPN for remote access
- Implement UPS for reliability

## Usage Workflows

### 1. **Legal Research**
```javascript
// Ask legal questions with context
const response = await openWebUIService.sendMessage(
  "What are the elements of burglary in Florida?",
  "Criminal defense case involving burglary charges",
  caseId
);
```

### 2. **Document Analysis**
```javascript
// Upload and analyze legal documents
await openWebUIService.uploadDocument(pdfFile, caseId);
const analysis = await openWebUIService.sendMessage(
  "Analyze the uploaded police report for potential defense strategies"
);
```

### 3. **Case Strategy**
```javascript
// Get strategic advice
const strategy = await openWebUIService.sendMessage(
  "Based on the evidence list, what motions should I file?",
  `Case: ${caseDetails}\nEvidence: ${evidenceList}`,
  caseId
);
```

## Migration from Direct Ollama

1. **Update AI Backend**: Replace direct Ollama calls with Open WebUI API calls
2. **Frontend Changes**: Add Open WebUI service integration
3. **Docker Setup**: Use new docker-compose configuration
4. **Testing**: Verify all AI features work through Open WebUI
5. **Documentation**: Update user guides and setup instructions

## Troubleshooting

### Common Issues:
1. **Connection Refused**: Check if Open WebUI is running on correct port
2. **CORS Errors**: Verify API bridge CORS configuration
3. **Authentication Failed**: Check API keys and tokens
4. **Model Not Found**: Ensure Mistral is pulled in Ollama

### Debug Commands:
```bash
# Check Open WebUI logs
docker logs second-chair-open-webui

# Check Ollama status
ollama list

# Test API bridge
curl http://localhost:3001/health
```

This integration provides a robust, privacy-focused AI interface that enhances the Second Chair system with modern chat capabilities while maintaining complete local control.