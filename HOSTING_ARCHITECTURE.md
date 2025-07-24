# Hosting Architecture for Second Chair Case Management System

## ⚠️ Important: GitHub Pages Limitations

**GitHub Pages can ONLY host static files** (HTML, CSS, JavaScript, images). It **cannot** run:
- Backend APIs (Node.js/Express)
- Python services (AI Backend)
- Databases (PostgreSQL)
- Ollama LLM server

## Recommended Architecture with Cloudflare

### Option 1: Hybrid Cloud + Self-Hosted with Open WebUI (Recommended)

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────────────────┐
│  GitHub Pages   │     │   Cloudflare     │     │      Your Server           │
│   (Frontend)    │────▶│   (CDN/Proxy)    │────▶│                             │
│                 │     │                  │     │ ┌─────────────────────────┐ │
│ - React App     │     │ - SSL/TLS        │     │ │     API Bridge          │ │
│ - Static Assets │     │ - DDoS Protection│     │ │   (Node.js/Express)     │ │
│ - Case Mgmt UI  │     │ - Caching        │     │ └─────────────────────────┘ │
└─────────────────┘     └──────────────────┘     │             │               │
                                                  │ ┌─────────────────────────┐ │
                                                  │ │     Open WebUI          │ │
                                                  │ │   (AI Interface)        │ │
                                                  │ └─────────────────────────┘ │
                                                  │             │               │
                                                  │ ┌─────────────────────────┐ │
                                                  │ │   Ollama + Mistral      │ │
                                                  │ │   (Local LLM)           │ │
                                                  │ └─────────────────────────┘ │
                                                  │                             │
                                                  │ ┌─────────────────────────┐ │
                                                  │ │     PostgreSQL          │ │
                                                  │ │   (Case Database)       │ │
                                                  │ └─────────────────────────┘ │
                                                  └─────────────────────────────┘
```

**Setup:**
1. **Frontend on GitHub Pages**:
   - Build React app: `npm run build`
   - Deploy `dist/` folder to GitHub Pages
   - Configure custom domain through Cloudflare

2. **Backend on Self-Hosted Server**:
   - VPS (DigitalOcean, Linode, etc.) or home server
   - Docker Compose for all services
   - Ollama running locally on the server

3. **Cloudflare Configuration**:
   - Point domain to GitHub Pages for frontend
   - Create API subdomain (api.yourdomain.com) pointing to your server
   - Enable proxy for security

### Option 2: Full Self-Hosted (Most Control)

```
┌──────────────────┐     ┌─────────────────────────┐
│   Cloudflare     │     │    Your Server          │
│   (CDN/Proxy)    │────▶│                         │
│                  │     │ - Nginx (Frontend)      │
│ - SSL/TLS        │     │ - Node.js API           │
│ - DDoS Protection│     │ - PostgreSQL            │
│                  │     │ - AI Backend            │
└──────────────────┘     │ - Ollama                │
                         └─────────────────────────┘
```

### Option 3: Cloud Services (Easier, Less Private)

```
┌─────────────────┐     ┌──────────────────┐     ┌─────────────────┐
│   Vercel/       │     │  Cloud Provider  │     │  Your Server    │
│   Netlify       │     │  (Railway/Fly)   │     │  (Ollama Only)  │
│  (Frontend)     │────▶│  (Backend + DB)  │────▶│                 │
└─────────────────┘     └──────────────────┘     └─────────────────┘
```

## Configuration Changes Needed

### 1. Frontend API URL Configuration

Update `frontend/src/services/api.js`:
```javascript
const API_URL = process.env.NODE_ENV === 'production' 
  ? 'https://api.yourdomain.com'  // Your backend URL
  : 'http://localhost:3001';
```

### 2. CORS Configuration

Update `backend/src/server.js` to allow your frontend domain:
```javascript
app.use(cors({
  origin: ['https://yourdomain.com', 'https://yourusername.github.io'],
  credentials: true
}));
```

### 3. Ollama Configuration

Since Ollama runs locally on your server, update `.env`:
```
OLLAMA_BASE_URL=http://localhost:11434  # Local to backend server
OLLAMA_MODEL=mistral
```

## Security Considerations

1. **API Authentication**: 
   - Keep JWT secret strong and rotate regularly
   - Implement rate limiting on API endpoints

2. **Ollama Access**:
   - Ollama should ONLY be accessible from localhost
   - Never expose Ollama port (11434) to the internet

3. **Database**:
   - Use strong passwords
   - Enable SSL for database connections
   - Regular backups

4. **Cloudflare**:
   - Enable "Full (strict)" SSL mode
   - Use Cloudflare Access for additional authentication
   - Configure firewall rules

## Deployment Steps

### For GitHub Pages (Frontend Only):

```bash
# Build the frontend
cd frontend
npm run build

# Deploy to GitHub Pages
# Option 1: Use gh-pages branch
git subtree push --prefix frontend/dist origin gh-pages

# Option 2: Use GitHub Actions (create .github/workflows/deploy.yml)
```

### For Backend Server:

```bash
# On your server
git clone https://github.com/yourusername/crispy-octo-system.git
cd crispy-octo-system

# Install Ollama
curl -fsSL https://ollama.com/install.sh | sh
ollama pull mistral

# Start everything with Docker Compose
docker-compose up -d
```

## Limitations to Consider

1. **GitHub Pages**:
   - No server-side processing
   - No environment variables (must hardcode production API URL)
   - 100GB bandwidth limit per month

2. **Self-Hosted Ollama**:
   - Requires significant RAM (8GB+ recommended)
   - CPU intensive for inference
   - No GPU acceleration without proper setup

3. **Network Latency**:
   - API calls from frontend to backend
   - Ollama inference time
   - Consider implementing loading states

## Alternative: Desktop Application

If hosting complexity is too high, consider packaging as an Electron app:
- Everything runs locally
- No hosting required
- Maximum privacy
- Ollama runs on user's machine

Would you like me to create deployment scripts for any of these options?