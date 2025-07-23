# Second Chair - Public Defender Case Management System

A comprehensive, secure, and autonomous case management application designed specifically for public defenders. Built with modern technologies and designed to handle confidential legal data with full encryption and VPN compatibility.

## Features

### MVP Modules
1. **Client Hub** - Track clients, charges, jail status, bonds
2. **Case Dashboard** - Self-contained workspaces with files, tasks, chat, strategy
3. **Hearing Tracker** - CSV/screenshot ingestion, court sync, hearing counts
4. **Filing Vault** - Motion templates, outcomes, judge/ASA response patterns
5. **Transcript & Audio Tool** - Record, transcribe, label speakers, store transcripts
6. **Legal Research Brain** - Searchable vault of statutes, caselaw, and memos
7. **Task & Motion Planner** - Due dates, task queue, "days since last touched" tracker
8. **Trial Board** - Timelines, witness diagrams, impeachment maps
9. **Alert System** - Arrest alerts, court changes, overdue warnings
10. **Chat Archive** - Persistent memory per case, modular chat threads

## Architecture

- **Frontend**: React 18, Vite, Tailwind CSS, React Query, Zustand
- **Backend**: Node.js, Express.js, PostgreSQL, JWT Auth, Sequelize ORM
- **AI Backend**: Python, Flask, LangChain, ChromaDB, Sentence Transformers
- **Database**: PostgreSQL with full-text search
- **Containerization**: Docker & Docker Compose
- **Security**: E2E encryption, secure file storage, VPN-ready networking

## Quick Start

1. Copy environment variables: `cp .env.example .env`
2. Start services: `docker-compose -f docker-compose.dev.yml up -d`
3. Access at http://localhost:3000
4. Create your first user account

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

- [Frontend README](./frontend/README.md)
- [Backend README](./backend/README.md)  
- [AI Backend README](./ai-backend/README.md)

Built for Justice - Empowering Public Defenders
