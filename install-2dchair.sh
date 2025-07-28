#!/bin/bash

# 2d Chair Installation Script for macOS
# This script sets up 2d Chair to run as a service on your laptop

set -e

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PLIST_FILE="com.2dchair.app.plist"
LAUNCHD_DIR="$HOME/Library/LaunchAgents"

echo -e "${GREEN}🚀 2d Chair Installation Script${NC}"
echo ""

# Check if running on macOS
if [[ "$OSTYPE" != "darwin"* ]]; then
    echo -e "${RED}❌ This script is designed for macOS only.${NC}"
    exit 1
fi

# Check if Docker is installed
if ! command -v docker &> /dev/null; then
    echo -e "${RED}❌ Docker is not installed. Please install Docker Desktop first.${NC}"
    echo -e "${BLUE}   Download from: https://docker.com/products/docker-desktop${NC}"
    exit 1
fi

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  Docker is not running. Please start Docker Desktop and try again.${NC}"
    exit 1
fi

echo -e "${BLUE}✅ Docker is available and running${NC}"

# Create necessary directories
echo -e "${BLUE}📁 Creating required directories...${NC}"
mkdir -p "$SCRIPT_DIR/data/documents"
mkdir -p "$SCRIPT_DIR/data/transcripts"
mkdir -p "$SCRIPT_DIR/data/embeddings"
mkdir -p "$SCRIPT_DIR/data/models"
mkdir -p "$SCRIPT_DIR/logs/backend"
mkdir -p "$SCRIPT_DIR/logs/ai"
mkdir -p "$SCRIPT_DIR/logs/nginx"
mkdir -p "$SCRIPT_DIR/backups"
mkdir -p "$LAUNCHD_DIR"

# Check and setup environment file
if [ ! -f "$SCRIPT_DIR/.env.production" ]; then
    echo -e "${YELLOW}⚠️  No production environment file found.${NC}"
    echo -e "${BLUE}📝 Please edit .env.production with your settings.${NC}"
    echo ""
    echo "Press Enter to open the file in nano editor..."
    read
    nano "$SCRIPT_DIR/.env.production"
fi

# Install the application
echo -e "${BLUE}🔨 Building and starting 2d Chair...${NC}"
cd "$SCRIPT_DIR"
./deploy-production.sh

# Setup auto-start service
echo -e "${BLUE}⚙️  Setting up auto-start service...${NC}"

# Update the plist file with correct paths
sed -i '' "s|/Users/davidkarpay/1054377/2d_Chair/crispy-octo-system|$SCRIPT_DIR|g" "$SCRIPT_DIR/$PLIST_FILE"

# Copy plist to LaunchAgents
cp "$SCRIPT_DIR/$PLIST_FILE" "$LAUNCHD_DIR/"

# Load the service
launchctl load "$LAUNCHD_DIR/$PLIST_FILE"

echo -e "${GREEN}✅ Installation completed successfully!${NC}"
echo ""
echo -e "${GREEN}🎉 2d Chair is now installed and running!${NC}"
echo ""
echo -e "${BLUE}📋 Quick Reference:${NC}"
echo -e "   🌐 Access app: ${GREEN}http://localhost:3000${NC}"
echo -e "   📧 Default email: ${GREEN}test.attorney@example.com${NC}"
echo -e "   🔑 Default password: ${GREEN}TestPassword123!${NC}"
echo ""
echo -e "${BLUE}🔧 Management Commands:${NC}"
echo -e "   📊 Check status: ${GREEN}./manage-2dchair.sh status${NC}"
echo -e "   📋 View logs: ${GREEN}./manage-2dchair.sh logs${NC}"
echo -e "   🛑 Stop services: ${GREEN}./manage-2dchair.sh stop${NC}"
echo -e "   🚀 Start services: ${GREEN}./manage-2dchair.sh start${NC}"
echo -e "   💾 Create backup: ${GREEN}./manage-2dchair.sh backup${NC}"
echo ""
echo -e "${BLUE}🔄 Auto-Start Configuration:${NC}"
echo -e "   ✅ Service will start automatically on login"
echo -e "   🛑 To disable: ${GREEN}launchctl unload ~/Library/LaunchAgents/$PLIST_FILE${NC}"
echo -e "   🚀 To enable: ${GREEN}launchctl load ~/Library/LaunchAgents/$PLIST_FILE${NC}"
echo ""
echo -e "${YELLOW}📝 Next Steps:${NC}"
echo "1. Open http://localhost:3000 in your browser"
echo "2. Login with the default credentials"
echo "3. Change the default password in Settings"
echo "4. Update your attorney information in .env.production"
echo "5. Consider setting up regular backups"
echo ""
echo -e "${GREEN}🚀 Enjoy using 2d Chair!${NC}"