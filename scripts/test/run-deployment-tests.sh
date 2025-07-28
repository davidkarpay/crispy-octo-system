#!/bin/bash
# 2d Chair Deployment Test Runner

set -e

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Configuration
PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
TEST_DIR="$PROJECT_ROOT/tests/deployment"
REPORTS_DIR="$TEST_DIR/reports"
TEST_ENV_FILE="$PROJECT_ROOT/.env.test"

# Functions
print_header() {
    echo -e "${BLUE}======================================"
    echo -e "   2d Chair Deployment Test Suite"
    echo -e "======================================${NC}"
    echo
}

print_section() {
    echo -e "${YELLOW}→ $1${NC}"
}

print_success() {
    echo -e "${GREEN}✓ $1${NC}"
}

print_error() {
    echo -e "${RED}✗ $1${NC}"
}

print_info() {
    echo -e "${BLUE}ℹ $1${NC}"
}

# Setup test environment
setup_test_environment() {
    print_section "Setting up test environment"
    
    # Create reports directory
    mkdir -p "$REPORTS_DIR"
    
    # Install test dependencies if needed
    if ! python -c "import pytest" 2>/dev/null; then
        print_info "Installing test dependencies..."
        pip install pytest pytest-asyncio pytest-docker pytest-html pytest-cov requests psutil psycopg2-binary redis
    fi
    
    # Create test environment file if it doesn't exist
    if [ ! -f "$TEST_ENV_FILE" ]; then
        print_info "Creating test environment file..."
        cat > "$TEST_ENV_FILE" << EOF
# Test Environment Configuration
NODE_ENV=test
FLASK_ENV=test

# Database
DB_PASSWORD=test_password_123
DATABASE_URL=postgresql://casemanager:test_password_123@localhost:5433/casemanagement_test

# Security Keys
JWT_SECRET=test_jwt_secret_key_256_bits_minimum_for_testing_purposes_only
MCP_AUTH_TOKEN=test_mcp_auth_token_for_testing_only
BACKUP_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef
SHARING_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef

# Redis
REDIS_PASSWORD=test_redis_password

# Attorney Info
ATTORNEY_ID=test-attorney
ATTORNEY_BAR_NUMBER=99999
PRACTICE_NAME="Test Law Firm"
NODE_ID=test-node

# VPN & Sharing
VPN_ENABLED=false
SHARING_ENABLED=false
DISCOVERY_URL=http://localhost:8500

# Logging
LOG_LEVEL=debug
DEBUG=true
EOF
    fi
    
    print_success "Test environment ready"
}

# Check prerequisites
check_prerequisites() {
    print_section "Checking prerequisites"
    
    # Check Python
    if ! command -v python &> /dev/null && ! command -v python3 &> /dev/null; then
        print_error "Python not found"
        exit 1
    fi
    print_success "Python found"
    
    # Check Docker (optional)
    if command -v docker &> /dev/null; then
        print_success "Docker found"
        DOCKER_AVAILABLE=true
    else
        print_info "Docker not found - some tests will be skipped"
        DOCKER_AVAILABLE=false
    fi
    
    # Check WireGuard (optional)
    if command -v wg &> /dev/null; then
        print_success "WireGuard tools found"
        WG_AVAILABLE=true
    else
        print_info "WireGuard not found - VPN tests will be skipped"
        WG_AVAILABLE=false
    fi
}

# Run specific test category
run_test_category() {
    local category=$1
    local description=$2
    local test_path="$TEST_DIR/$category"
    local extra_args="$3"
    
    if [ ! -d "$test_path" ]; then
        print_error "Test directory not found: $test_path"
        return 1
    fi
    
    print_section "Running $description tests"
    
    # Build pytest command
    local pytest_cmd="pytest $test_path -v --tb=short"
    
    # Add markers and arguments
    case $category in
        "unit")
            pytest_cmd="$pytest_cmd -m unit"
            ;;
        "integration")
            pytest_cmd="$pytest_cmd -m integration"
            if [ "$DOCKER_AVAILABLE" = false ]; then
                pytest_cmd="$pytest_cmd -m 'not docker'"
            fi
            ;;
        "e2e")
            pytest_cmd="$pytest_cmd -m e2e"
            if [ "$DOCKER_AVAILABLE" = false ]; then
                pytest_cmd="$pytest_cmd -m 'not docker'"
            fi
            ;;
        "performance")
            pytest_cmd="$pytest_cmd -m performance"
            ;;
    esac
    
    # Add extra arguments
    if [ -n "$extra_args" ]; then
        pytest_cmd="$pytest_cmd $extra_args"
    fi
    
    # Add HTML report
    pytest_cmd="$pytest_cmd --html=$REPORTS_DIR/${category}_report.html --self-contained-html"
    
    # Add JUnit XML report
    pytest_cmd="$pytest_cmd --junit-xml=$REPORTS_DIR/${category}_junit.xml"
    
    # Add coverage if available
    if python -c "import pytest_cov" 2>/dev/null; then
        pytest_cmd="$pytest_cmd --cov=$PROJECT_ROOT --cov-report=html:$REPORTS_DIR/${category}_coverage"
    fi
    
    # Run tests
    print_info "Executing: $pytest_cmd"
    
    if eval "$pytest_cmd"; then
        print_success "$description tests passed"
        return 0
    else
        print_error "$description tests failed"
        return 1
    fi
}

# Generate test summary
generate_summary() {
    print_section "Generating test summary"
    
    local summary_file="$REPORTS_DIR/test_summary.json"
    local summary_html="$REPORTS_DIR/index.html"
    
    # Create JSON summary
    cat > "$summary_file" << EOF
{
    "timestamp": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
    "test_run": {
        "categories": $(cat << 'JSON'
[
    {"name": "unit", "description": "Unit Tests", "status": "unknown"},
    {"name": "integration", "description": "Integration Tests", "status": "unknown"},
    {"name": "e2e", "description": "End-to-End Tests", "status": "unknown"},
    {"name": "performance", "description": "Performance Tests", "status": "unknown"}
]
JSON
        ),
        "environment": {
            "docker_available": $DOCKER_AVAILABLE,
            "wireguard_available": $WG_AVAILABLE,
            "python_version": "$(python --version 2>&1 | cut -d' ' -f2)",
            "os": "$(uname -s)",
            "arch": "$(uname -m)"
        }
    }
}
EOF
    
    # Create HTML summary
    cat > "$summary_html" << 'EOF'
<!DOCTYPE html>
<html>
<head>
    <title>2d Chair Deployment Test Results</title>
    <style>
        body { font-family: Arial, sans-serif; margin: 20px; }
        .header { background: #f4f4f4; padding: 20px; border-radius: 5px; }
        .category { margin: 20px 0; padding: 15px; border: 1px solid #ddd; border-radius: 5px; }
        .passed { background-color: #d4edda; border-color: #c3e6cb; }
        .failed { background-color: #f8d7da; border-color: #f5c6cb; }
        .skipped { background-color: #fff3cd; border-color: #ffeaa7; }
        .report-link { display: inline-block; margin: 5px; padding: 5px 10px; background: #007bff; color: white; text-decoration: none; border-radius: 3px; }
    </style>
</head>
<body>
    <div class="header">
        <h1>2d Chair Deployment Test Results</h1>
        <p>Generated: <span id="timestamp"></span></p>
        <p>Environment: <span id="environment"></span></p>
    </div>
    
    <div id="categories">
        <!-- Test categories will be populated by JavaScript -->
    </div>
    
    <div class="category">
        <h3>Available Reports</h3>
        <a href="unit_report.html" class="report-link">Unit Test Report</a>
        <a href="integration_report.html" class="report-link">Integration Test Report</a>
        <a href="e2e_report.html" class="report-link">E2E Test Report</a>
        <a href="performance_report.html" class="report-link">Performance Test Report</a>
    </div>
    
    <script>
        // Load and display test summary
        fetch('test_summary.json')
            .then(response => response.json())
            .then(data => {
                document.getElementById('timestamp').textContent = data.timestamp;
                document.getElementById('environment').textContent = 
                    `${data.test_run.environment.os} ${data.test_run.environment.arch}, Python ${data.test_run.environment.python_version}`;
                
                const categoriesDiv = document.getElementById('categories');
                data.test_run.categories.forEach(category => {
                    const div = document.createElement('div');
                    div.className = `category ${category.status}`;
                    div.innerHTML = `
                        <h3>${category.description}</h3>
                        <p>Status: ${category.status}</p>
                        <a href="${category.name}_report.html" class="report-link">View Report</a>
                    `;
                    categoriesDiv.appendChild(div);
                });
            })
            .catch(error => console.error('Error loading test summary:', error));
    </script>
</body>
</html>
EOF
    
    print_success "Test summary generated at $summary_html"
}

# Main function
main() {
    local test_category="all"
    local parallel=false
    local verbose=false
    
    # Parse command line arguments
    while [[ $# -gt 0 ]]; do
        case $1 in
            -c|--category)
                test_category="$2"
                shift 2
                ;;
            -p|--parallel)
                parallel=true
                shift
                ;;
            -v|--verbose)
                verbose=true
                shift
                ;;
            -h|--help)
                echo "Usage: $0 [OPTIONS]"
                echo ""
                echo "Options:"
                echo "  -c, --category CATEGORY  Run specific test category (unit|integration|e2e|performance|all)"
                echo "  -p, --parallel          Run tests in parallel"
                echo "  -v, --verbose           Verbose output"
                echo "  -h, --help              Show this help message"
                echo ""
                echo "Examples:"
                echo "  $0                      # Run all tests"
                echo "  $0 -c unit              # Run only unit tests"
                echo "  $0 -c integration -v    # Run integration tests with verbose output"
                exit 0
                ;;
            *)
                print_error "Unknown option: $1"
                echo "Use -h or --help for usage information"
                exit 1
                ;;
        esac
    done
    
    print_header
    
    # Setup
    check_prerequisites
    setup_test_environment
    
    # Export test environment
    if [ -f "$TEST_ENV_FILE" ]; then
        set -a
        source "$TEST_ENV_FILE"
        set +a
        print_info "Loaded test environment from $TEST_ENV_FILE"
    fi
    
    # Run tests
    local overall_result=0
    local extra_args=""
    
    if [ "$parallel" = true ]; then
        extra_args="$extra_args -n auto"
    fi
    
    if [ "$verbose" = true ]; then
        extra_args="$extra_args -vv"
    fi
    
    case $test_category in
        "unit")
            run_test_category "unit" "Unit" "$extra_args" || overall_result=1
            ;;
        "integration")
            run_test_category "integration" "Integration" "$extra_args" || overall_result=1
            ;;
        "e2e")
            run_test_category "e2e" "End-to-End" "$extra_args" || overall_result=1
            ;;
        "performance")
            run_test_category "performance" "Performance" "$extra_args" || overall_result=1
            ;;
        "all")
            run_test_category "unit" "Unit" "$extra_args" || overall_result=1
            run_test_category "integration" "Integration" "$extra_args" || overall_result=1
            run_test_category "e2e" "End-to-End" "$extra_args" || overall_result=1
            run_test_category "performance" "Performance" "$extra_args" || overall_result=1
            ;;
        *)
            print_error "Unknown test category: $test_category"
            print_info "Available categories: unit, integration, e2e, performance, all"
            exit 1
            ;;
    esac
    
    # Generate summary
    generate_summary
    
    # Final result
    echo
    if [ $overall_result -eq 0 ]; then
        print_success "All tests completed successfully!"
        print_info "View detailed reports at: $REPORTS_DIR/index.html"
    else
        print_error "Some tests failed. Check the reports for details."
        print_info "View detailed reports at: $REPORTS_DIR/index.html"
    fi
    
    exit $overall_result
}

# Run main function with all arguments
main "$@"