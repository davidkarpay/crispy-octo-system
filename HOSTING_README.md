# 2d Chair - Laptop Hosting Guide

This guide will help you host the 2d Chair case management application on your personal laptop.

## Prerequisites

- **macOS** (this guide is for macOS)
- **Docker Desktop** installed and running
- **At least 8GB RAM** (16GB recommended)
- **10GB free disk space**

## Quick Installation

Run the automated installation script:

```bash
./install-2dchair.sh
```

This will:
- Set up all required directories
- Configure the environment
- Build and start all services
- Set up auto-start on login

## Manual Installation

If you prefer to set up manually:

1. **Configure Environment**
   ```bash
   cp .env.production.example .env.production
   nano .env.production  # Edit with your settings
   ```

2. **Deploy Application**
   ```bash
   ./deploy-production.sh
   ```

3. **Set up Auto-Start (Optional)**
   ```bash
   cp com.2dchair.app.plist ~/Library/LaunchAgents/
   launchctl load ~/Library/LaunchAgents/com.2dchair.app.plist
   ```

## Application Access

Once installed, access your application at:

- **Frontend:** http://localhost:3000
- **Backend API:** http://localhost:3001
- **AI Backend:** http://localhost:8000 (if enabled)

### Default Login
- **Email:** test.attorney@example.com
- **Password:** TestPassword123!

**⚠️ Change these credentials immediately after first login!**

## Management Commands

Use the management script for day-to-day operations:

```bash
# Check service status
./manage-2dchair.sh status

# View logs
./manage-2dchair.sh logs

# Stop all services
./manage-2dchair.sh stop

# Start all services
./manage-2dchair.sh start

# Restart services
./manage-2dchair.sh restart

# Create backup
./manage-2dchair.sh backup

# Update application
./manage-2dchair.sh update

# Access service shell
./manage-2dchair.sh shell backend

# Clean up Docker resources
./manage-2dchair.sh cleanup
```

## Data Storage

Your data is stored in the following directories:

- **Database:** Docker volume `postgres_data`
- **Documents:** `./data/documents/`
- **Transcripts:** `./data/transcripts/`
- **AI Models:** `./data/models/`
- **Backups:** `./backups/`
- **Logs:** `./logs/`

## Backup Strategy

### Automatic Backups
- Configured to run daily at 2 AM
- Keeps 30 days of backups by default
- Stored in `./backups/` directory

### Manual Backup
```bash
./manage-2dchair.sh backup
```

### Important Files to Backup
- `.env.production` (configuration)
- `./data/` directory (all user data)
- `./backups/` directory (backup files)

## Security Considerations

1. **Change Default Passwords**
   - Application login credentials
   - Database passwords in `.env.production`

2. **Firewall Settings**
   - The application runs on localhost by default
   - No external access unless you configure port forwarding

3. **Regular Updates**
   ```bash
   ./manage-2dchair.sh update
   ```

4. **Regular Backups**
   - Verify backup schedule is working
   - Test restore procedures

## Troubleshooting

### Services Won't Start
```bash
# Check Docker is running
docker info

# Check service status
./manage-2dchair.sh status

# View logs for errors
./manage-2dchair.sh logs
```

### Database Issues
```bash
# Access database shell
./manage-2dchair.sh shell postgres

# Check database connectivity
docker-compose -f docker-compose.production.yml exec postgres pg_isready -U casemanager
```

### Performance Issues
- Ensure Docker Desktop has sufficient resources allocated
- Check available disk space
- Monitor system resources with Activity Monitor

### Can't Access Application
1. Verify services are running: `./manage-2dchair.sh status`
2. Check for port conflicts: `lsof -i :3000`
3. Review logs: `./manage-2dchair.sh logs frontend`

## Uninstalling

To remove 2d Chair:

1. **Stop Services**
   ```bash
   ./manage-2dchair.sh stop
   ```

2. **Remove Auto-Start**
   ```bash
   launchctl unload ~/Library/LaunchAgents/com.2dchair.app.plist
   rm ~/Library/LaunchAgents/com.2dchair.app.plist
   ```

3. **Remove Docker Resources**
   ```bash
   docker-compose -f docker-compose.production.yml down -v
   docker system prune -a
   ```

4. **Remove Files** (if desired)
   ```bash
   rm -rf /path/to/2d_Chair/crispy-octo-system
   ```

## Support

For issues or questions:
1. Check the logs: `./manage-2dchair.sh logs`
2. Review this documentation
3. Check Docker Desktop status
4. Ensure sufficient system resources

## Configuration Reference

Key environment variables in `.env.production`:

- `DB_PASSWORD`: Database password
- `JWT_SECRET`: Application security key
- `ATTORNEY_BAR_NUMBER`: Your bar number
- `PRACTICE_NAME`: Your practice name
- `BACKUP_SCHEDULE`: Backup frequency (cron format)
- `BACKUP_RETENTION_DAYS`: How long to keep backups

## Performance Optimization

For better performance:

1. **Allocate More Resources to Docker**
   - Open Docker Desktop preferences
   - Increase RAM allocation (8GB+)
   - Increase disk space allocation

2. **Regular Maintenance**
   ```bash
   # Clean up old Docker resources
   ./manage-2dchair.sh cleanup
   
   # Remove old backups manually if needed
   find ./backups -type d -mtime +30 -delete
   ```

3. **Monitor System Resources**
   - Use Activity Monitor to check CPU/RAM usage
   - Ensure sufficient free disk space (20%+ recommended)