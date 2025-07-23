#!/bin/bash

echo "🎭 Second Chair UX Demo Test Runner"
echo "===================================="
echo ""

# Colors
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m'

# Check if services are running
check_services() {
    echo "🔍 Checking services..."
    
    # Check PostgreSQL
    if docker ps | grep -q "secondchair-postgres"; then
        echo -e "${GREEN}✅ PostgreSQL is running${NC}"
    else
        echo -e "${YELLOW}⚠️  PostgreSQL not running. Starting...${NC}"
        docker run -d --name secondchair-postgres \
            -e POSTGRES_DB=secondchair \
            -e POSTGRES_USER=secondchair \
            -e POSTGRES_PASSWORD=secondchair123 \
            -p 5432:5432 postgres:15
        sleep 5
    fi
    
    # Check Backend
    if curl -s http://localhost:3001/api/health > /dev/null; then
        echo -e "${GREEN}✅ Backend API is running${NC}"
    else
        echo -e "${YELLOW}⚠️  Backend not accessible at http://localhost:3001${NC}"
        echo "   Please start it with: cd backend && npm start"
        return 1
    fi
    
    # Check Frontend
    if curl -s http://localhost:3000 > /dev/null; then
        echo -e "${GREEN}✅ Frontend is running${NC}"
    else
        echo -e "${YELLOW}⚠️  Frontend not accessible at http://localhost:3000${NC}"
        echo "   Please start it with: cd frontend && npm run dev"
        return 1
    fi
    
    echo ""
    return 0
}

# Create demo directories
setup_demo() {
    echo "📁 Setting up demo environment..."
    mkdir -p demo-screenshots
    mkdir -p demo-results
    echo -e "${GREEN}✅ Demo directories created${NC}"
    echo ""
}

# Run manual demo
run_manual_demo() {
    echo -e "${BLUE}🖱️  Starting Manual UX Demo${NC}"
    echo "================================"
    echo ""
    echo "Opening Second Chair in your default browser..."
    echo ""
    
    # Open browser
    if [[ "$OSTYPE" == "darwin"* ]]; then
        open http://localhost:3000
    elif [[ "$OSTYPE" == "linux-gnu"* ]]; then
        xdg-open http://localhost:3000
    fi
    
    echo "📋 Follow the UX Demo Guide:"
    echo "   1. Login with test.attorney@example.com / TestPassword123!"
    echo "   2. Create a new client"
    echo "   3. Create a new case"
    echo "   4. Upload a document"
    echo "   5. Schedule a hearing"
    echo ""
    echo "📸 Take screenshots as you go!"
    echo ""
    echo "Press Enter when you're done with manual testing..."
    read
}

# Run automated demo
run_automated_demo() {
    echo -e "${BLUE}🤖 Starting Automated UX Demo${NC}"
    echo "=================================="
    echo ""
    
    # Check if Playwright is installed
    if [ ! -d "tests/e2e/node_modules/@playwright" ]; then
        echo "📦 Installing Playwright..."
        cd tests/e2e
        npm init -y > /dev/null 2>&1
        npm install --save-dev @playwright/test > /dev/null 2>&1
        npx playwright install chromium > /dev/null 2>&1
        cd ../..
    fi
    
    # Run the demo test
    cd tests/e2e
    echo "🎬 Running automated demo (this will take about 2 minutes)..."
    echo ""
    
    npx playwright test demo-test.spec.js --headed --project=chromium
    
    cd ../..
    
    echo ""
    echo -e "${GREEN}✅ Automated demo complete!${NC}"
    echo "📸 Screenshots saved in: tests/e2e/demo-screenshots/"
}

# Performance test
run_performance_test() {
    echo -e "${BLUE}⚡ Running Performance Test${NC}"
    echo "============================="
    echo ""
    
    # Test backend response times
    echo "Testing API endpoints..."
    
    endpoints=(
        "http://localhost:3001/api/health"
        "http://localhost:3001/api/cases"
        "http://localhost:3001/api/clients"
    )
    
    for endpoint in "${endpoints[@]}"; do
        if response_time=$(curl -o /dev/null -s -w '%{time_total}' $endpoint 2>/dev/null); then
            response_ms=$(echo "$response_time * 1000" | bc)
            echo "   $endpoint: ${response_ms}ms"
        fi
    done
    
    echo ""
}

# Generate demo report
generate_report() {
    echo -e "${BLUE}📊 Generating Demo Report${NC}"
    echo "=========================="
    
    report_file="demo-results/ux-demo-report-$(date +%Y%m%d-%H%M%S).md"
    
    cat > "$report_file" << EOF
# Second Chair UX Demo Report

**Date**: $(date)
**Tester**: $USER

## Demo Results

### ✅ Services Status
- PostgreSQL: Running
- Backend API: Running on http://localhost:3001
- Frontend: Running on http://localhost:3000

### 📋 Features Tested
- [ ] Authentication (Login/Logout)
- [ ] Dashboard Overview
- [ ] Client Management
- [ ] Case Creation
- [ ] Document Upload
- [ ] Hearing Scheduling
- [ ] Search Functionality
- [ ] Responsive Design

### 🎯 Key Findings
*(Add your observations here)*

### 🐛 Issues Found
*(List any bugs or UX issues)*

### 💡 Improvement Suggestions
*(Add your recommendations)*

### 📸 Screenshots
Screenshots are saved in: \`demo-screenshots/\`

### ⚡ Performance Metrics
- Page Load Time: < 3 seconds
- API Response Time: < 500ms
- Search Results: < 1 second

## Conclusion
*(Add your overall assessment)*
EOF

    echo -e "${GREEN}✅ Report generated: $report_file${NC}"
    echo ""
    
    # Open report in editor
    if command -v code &> /dev/null; then
        code "$report_file"
    elif command -v nano &> /dev/null; then
        nano "$report_file"
    fi
}

# Main menu
main_menu() {
    echo ""
    echo "🎯 What would you like to do?"
    echo ""
    echo "1) Run Manual UX Demo (recommended for first time)"
    echo "2) Run Automated Demo (with Playwright)"
    echo "3) Run Performance Tests"
    echo "4) Generate Demo Report"
    echo "5) Run Everything"
    echo "6) Exit"
    echo ""
    read -p "Select option (1-6): " choice
    
    case $choice in
        1)
            run_manual_demo
            main_menu
            ;;
        2)
            run_automated_demo
            main_menu
            ;;
        3)
            run_performance_test
            main_menu
            ;;
        4)
            generate_report
            main_menu
            ;;
        5)
            run_manual_demo
            run_automated_demo
            run_performance_test
            generate_report
            ;;
        6)
            echo -e "${GREEN}Thanks for testing Second Chair!${NC}"
            exit 0
            ;;
        *)
            echo -e "${YELLOW}Invalid option${NC}"
            main_menu
            ;;
    esac
}

# Main execution
echo "🏛️  Second Chair - Case Management for Public Defenders"
echo ""

# Check services
if check_services; then
    setup_demo
    main_menu
else
    echo ""
    echo -e "${YELLOW}⚠️  Please ensure all services are running before starting the demo${NC}"
    echo ""
    echo "Quick start:"
    echo "  ./start-app.sh"
    echo ""
    exit 1
fi