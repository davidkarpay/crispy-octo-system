# ChairVPN Makefile
# Development and deployment automation for legal practice VPN infrastructure

.PHONY: help dev-up dev-down build test clean install docs deploy

# Default target
help: ## Show this help message
	@echo "ChairVPN - Secure Legal Practice Networking"
	@echo "==========================================="
	@echo ""
	@echo "Available targets:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-20s\033[0m %s\n", $$1, $$2}'

# Development
dev-up: ## Start development environment
	@echo "🚀 Starting ChairVPN development environment..."
	docker-compose up -d --build
	@echo "✅ Development environment ready!"
	@echo ""
	@echo "🌐 Services:"
	@echo "   Admin Dashboard: http://localhost:3000"
	@echo "   API Server:      http://localhost:8000"
	@echo "   Consul UI:       http://localhost:8500"
	@echo "   Database:        postgresql://localhost:5432/chairvpn"
	@echo ""

dev-up-monitoring: ## Start development environment with monitoring
	@echo "🚀 Starting ChairVPN with monitoring..."
	docker-compose --profile monitoring up -d --build
	@echo "✅ Development environment with monitoring ready!"
	@echo ""
	@echo "📊 Monitoring:"
	@echo "   Grafana:         http://localhost:3001 (admin/chairvpn_dev)"
	@echo "   Prometheus:      http://localhost:9090"
	@echo ""

dev-up-full: ## Start full development environment with all services
	@echo "🚀 Starting full ChairVPN development environment..."
	docker-compose --profile monitoring --profile development --profile integration up -d --build
	@echo "✅ Full development environment ready!"

dev-down: ## Stop development environment
	@echo "🛑 Stopping ChairVPN development environment..."
	docker-compose down
	@echo "✅ Development environment stopped"

dev-restart: ## Restart development environment
	@echo "🔄 Restarting ChairVPN development environment..."
	docker-compose restart
	@echo "✅ Development environment restarted"

dev-logs: ## Show development logs
	docker-compose logs -f

dev-logs-gateway: ## Show gateway logs
	docker-compose logs -f gateway

dev-logs-api: ## Show API logs
	docker-compose logs -f api

# Building
build: ## Build all Docker images
	@echo "🔨 Building ChairVPN Docker images..."
	docker-compose build
	@echo "✅ All images built successfully"

build-gateway: ## Build gateway image only
	docker-compose build gateway

build-api: ## Build API image only
	docker-compose build api

build-admin: ## Build admin dashboard image only
	docker-compose build admin-dashboard

# Testing
test: ## Run all tests
	@echo "🧪 Running ChairVPN test suite..."
	./scripts/test/run-tests.sh
	@echo "✅ All tests completed"

test-unit: ## Run unit tests only
	@echo "🧪 Running unit tests..."
	docker-compose run --rm api python -m pytest tests/unit/ -v
	@echo "✅ Unit tests completed"

test-integration: ## Run integration tests
	@echo "🧪 Running integration tests..."
	docker-compose --profile integration up -d
	docker-compose run --rm api python -m pytest tests/integration/ -v
	docker-compose --profile integration down
	@echo "✅ Integration tests completed"

test-security: ## Run security tests
	@echo "🔒 Running security tests..."
	./scripts/test/security-tests.sh
	@echo "✅ Security tests completed"

test-vpn: ## Test VPN connectivity
	@echo "🔗 Testing VPN connectivity..."
	./scripts/test/test-vpn-connection.sh
	@echo "✅ VPN connectivity tests completed"

# Code Quality
lint: ## Run code linting
	@echo "🔍 Running code linting..."
	docker-compose run --rm api flake8 src/
	docker-compose run --rm admin-dashboard npm run lint
	@echo "✅ Linting completed"

format: ## Format code
	@echo "🎨 Formatting code..."
	docker-compose run --rm api black src/
	docker-compose run --rm admin-dashboard npm run format
	@echo "✅ Code formatting completed"

type-check: ## Run type checking
	@echo "🔍 Running type checking..."
	docker-compose run --rm api mypy src/
	@echo "✅ Type checking completed"

# Database
db-migrate: ## Run database migrations
	@echo "📊 Running database migrations..."
	docker-compose run --rm api alembic upgrade head
	@echo "✅ Database migrations completed"

db-reset: ## Reset database
	@echo "🗑️  Resetting database..."
	docker-compose down postgres
	docker volume rm chairvpn_postgres_data 2>/dev/null || true
	docker-compose up -d postgres
	sleep 5
	make db-migrate
	@echo "✅ Database reset completed"

db-backup: ## Backup database
	@echo "💾 Creating database backup..."
	./scripts/backup/backup-db.sh
	@echo "✅ Database backup completed"

# VPN Management
vpn-generate-config: ## Generate VPN configuration for new attorney
	@echo "🔑 Generating VPN configuration..."
	@read -p "Attorney ID: " attorney_id; \
	read -p "Attorney Email: " attorney_email; \
	read -p "Bar Number: " bar_number; \
	docker-compose exec gateway python /app/scripts/generate-attorney-config.py \
		--attorney-id "$$attorney_id" \
		--email "$$attorney_email" \
		--bar-number "$$bar_number"
	@echo "✅ VPN configuration generated"

vpn-list-clients: ## List VPN clients
	docker-compose exec gateway wg show

vpn-status: ## Show VPN status
	@echo "🔗 ChairVPN Status:"
	@echo "=================="
	docker-compose exec gateway python /app/scripts/vpn-status.py

# Deployment
deploy-staging: ## Deploy to staging environment
	@echo "🚀 Deploying to staging..."
	./scripts/deploy/deploy-staging.sh
	@echo "✅ Staging deployment completed"

deploy-production: ## Deploy to production environment
	@echo "🚀 Deploying to production..."
	@read -p "Are you sure you want to deploy to production? (y/N): " confirm; \
	if [ "$$confirm" = "y" ] || [ "$$confirm" = "Y" ]; then \
		./scripts/deploy/deploy-production.sh; \
		echo "✅ Production deployment completed"; \
	else \
		echo "❌ Production deployment cancelled"; \
	fi

# Documentation
docs: ## Generate documentation
	@echo "📚 Generating documentation..."
	docker-compose run --rm api sphinx-build -b html docs/ docs/_build/
	@echo "✅ Documentation generated at docs/_build/index.html"

docs-serve: ## Serve documentation locally
	@echo "📚 Serving documentation..."
	cd docs/_build && python -m http.server 8080

# Utilities
clean: ## Clean up development environment
	@echo "🧹 Cleaning up development environment..."
	docker-compose down -v --remove-orphans
	docker system prune -f
	@echo "✅ Cleanup completed"

install: ## Install ChairVPN locally
	@echo "📦 Installing ChairVPN..."
	./scripts/install/install.sh
	@echo "✅ ChairVPN installed successfully"

uninstall: ## Uninstall ChairVPN
	@echo "🗑️  Uninstalling ChairVPN..."
	./scripts/install/uninstall.sh
	@echo "✅ ChairVPN uninstalled"

# Monitoring
monitor: ## Open monitoring dashboard
	@echo "📊 Opening monitoring dashboard..."
	open http://localhost:3001  # Grafana

logs-tail: ## Tail all service logs
	docker-compose logs -f --tail=50

health-check: ## Check health of all services
	@echo "🏥 Checking service health..."
	./scripts/monitoring/health-check.sh

# Security
security-scan: ## Run security scans
	@echo "🔒 Running security scans..."
	./scripts/security/security-scan.sh
	@echo "✅ Security scan completed"

audit-logs: ## View audit logs
	@echo "📋 ChairVPN Audit Logs:"
	@echo "======================"
	docker-compose exec postgres psql -U chairvpn -d chairvpn -c "SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 20;"

# Development helpers
shell-gateway: ## Open shell in gateway container
	docker-compose exec gateway /bin/bash

shell-api: ## Open shell in API container
	docker-compose exec api /bin/bash

shell-admin: ## Open shell in admin container
	docker-compose exec admin-dashboard /bin/bash

shell-db: ## Open database shell
	docker-compose exec postgres psql -U chairvpn -d chairvpn

# Configuration
generate-env: ## Generate example environment file
	@echo "⚙️  Generating example environment file..."
	@cat > .env.example << 'EOF'
# ChairVPN Environment Configuration
# Copy this file to .env and update with your values

# Practice Information
PRACTICE_NAME="Your Law Firm Name"
PRACTICE_ID="your-practice-id"

# Network Configuration
NETWORK_CIDR="10.42.0.0/16"
GATEWAY_IP="10.42.0.1"

# Security Configuration
JWT_SECRET="your-jwt-secret-key-256-bits-minimum"
ENCRYPTION_KEY="your-32-byte-encryption-key-here"
DB_PASSWORD="your-secure-database-password"
REDIS_PASSWORD="your-redis-password"

# Monitoring
GRAFANA_PASSWORD="your-grafana-admin-password"

# Development
DEV_ATTORNEY_ID="dev-attorney"
DEBUG="false"

# 2d Chair Integration
CHAIRVPN_2DCHAIR_API_URL="http://localhost:3001/api"
CHAIRVPN_2DCHAIR_ENABLED="true"
EOF
	@echo "✅ Example environment file created: .env.example"

# Backup and restore
backup: ## Create full system backup
	@echo "💾 Creating full system backup..."
	./scripts/backup/full-backup.sh
	@echo "✅ Backup completed"

restore: ## Restore from backup
	@echo "📥 Restoring from backup..."
	@read -p "Backup file path: " backup_file; \
	./scripts/backup/restore.sh "$$backup_file"
	@echo "✅ Restore completed"

# Integration with 2d Chair
2dchair-setup: ## Set up 2d Chair integration
	@echo "🔗 Setting up 2d Chair integration..."
	./scripts/integration/setup-2dchair.sh
	@echo "✅ 2d Chair integration configured"

2dchair-test: ## Test 2d Chair integration
	@echo "🧪 Testing 2d Chair integration..."
	docker-compose --profile integration run --rm 2dchair-test python test_integration.py
	@echo "✅ 2d Chair integration test completed"

# Quick shortcuts
up: dev-up ## Alias for dev-up
down: dev-down ## Alias for dev-down
restart: dev-restart ## Alias for dev-restart
logs: dev-logs ## Alias for dev-logs

# Version info
version: ## Show version information
	@echo "ChairVPN Development Environment"
	@echo "==============================="
	@echo "Docker version: $(shell docker --version)"
	@echo "Docker Compose version: $(shell docker-compose --version)"
	@echo "Make version: $(shell make --version | head -n1)"
	@echo ""
	@echo "ChairVPN Services:"
	@docker-compose ps