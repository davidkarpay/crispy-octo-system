#!/bin/bash

# 2d Chair Tmux Session Setup Script
# Creates organized tmux sessions for all services

# Kill existing processes and sessions
pkill -f "npm run dev"
pkill -f "flask run"
tmux kill-session -t 2dchair 2>/dev/null

# Create main session
tmux new-session -d -s 2dchair -n orchestrator

# Create windows for each service
tmux new-window -t 2dchair:1 -n frontend
tmux new-window -t 2dchair:2 -n backend
tmux new-window -t 2dchair:3 -n ai-backend
tmux new-window -t 2dchair:4 -n logs
tmux new-window -t 2dchair:5 -n shell

# Start services in their windows
# Frontend
tmux send-keys -t 2dchair:frontend "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/frontend" C-m
tmux send-keys -t 2dchair:frontend "npm run dev" C-m

# Backend
tmux send-keys -t 2dchair:backend "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/backend" C-m
tmux send-keys -t 2dchair:backend "npm run dev" C-m

# AI Backend
tmux send-keys -t 2dchair:ai-backend "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/ai-backend" C-m
tmux send-keys -t 2dchair:ai-backend "source venv/bin/activate && python -m flask run --host=0.0.0.0 --port=5001 --debug" C-m

# Logs window - split into panes for each service
tmux split-window -t 2dchair:logs -h
tmux split-window -t 2dchair:logs.0 -v
tmux split-window -t 2dchair:logs.1 -v

# Tail logs in each pane
tmux send-keys -t 2dchair:logs.0 "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/frontend && tail -f vite.log" C-m
tmux send-keys -t 2dchair:logs.1 "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/backend && tail -f backend.log" C-m
tmux send-keys -t 2dchair:logs.2 "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/ai-backend && tail -f ai-backend.log" C-m
tmux send-keys -t 2dchair:logs.3 "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system && ls -la" C-m

# Shell window for general commands
tmux send-keys -t 2dchair:shell "cd /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system" C-m
tmux send-keys -t 2dchair:shell "echo '2d Chair Development Environment Ready!'" C-m
tmux send-keys -t 2dchair:shell "echo 'Frontend: http://localhost:3000'" C-m
tmux send-keys -t 2dchair:shell "echo 'Backend: http://localhost:3001'" C-m
tmux send-keys -t 2dchair:shell "echo 'AI Backend: http://localhost:5001'" C-m

# Create project spec for orchestrator
cat > /Users/davidkarpay/1054377/2d_Chair/crispy-octo-system/2dchair_project_spec.md << 'EOF'
PROJECT: 2d Chair Legal Assistant
STATUS: Development Environment Setup

CURRENT ISSUES:
1. Frontend missing lucide-react dependency (FIXED)
2. Backend had missing csv-parser dependency (FIXED)
3. AI Backend running on port 5001 (port 5000 occupied)

SERVICES:
- Frontend (React + Vite): Window 1, Port 3000
- Backend (Node.js + Express): Window 2, Port 3001
- AI Backend (Python + Flask): Window 3, Port 5001

NEXT TASKS:
1. Monitor all services for stability
2. Fix any remaining dependency issues
3. Ensure all modules are working:
   - Court Reporter
   - Case Scraper
   - Jail Visit Logger
4. Test AI integration features

SUCCESS CRITERIA:
- All services running without errors
- No missing dependencies
- All pages load correctly
- API endpoints responding
- AI features functional

CONSTRAINTS:
- Don't modify existing functionality
- Maintain current architecture
- Fix issues incrementally
- Test after each fix
EOF

# Attach to orchestrator window
tmux select-window -t 2dchair:orchestrator
tmux attach-session -t 2dchair