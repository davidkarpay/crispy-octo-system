const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const compression = require('compression');
const rateLimit = require('express-rate-limit');
require('dotenv').config();

const authRoutes = require('./routes/auth');
const caseRoutes = require('./routes/cases');
const clientRoutes = require('./routes/clients');
const hearingRoutes = require('./routes/hearings');
const alertRoutes = require('./routes/alerts');
const chatRoutes = require('./routes/chat');
const fileRoutes = require('./routes/files');
const taskRoutes = require('./routes/tasks');
const sharingRoutes = require('./routes/sharing');
const courtReporterRoutes = require('./routes/courtReporter');
const caseScraperRoutes = require('./routes/caseScraper');
const jailVisitsRoutes = require('./routes/jailVisits');
const courtListenerRoutes = require('./routes/courtListener');
const courtListenerWebhookRoutes = require('./routes/courtListenerWebhooks');

const { errorHandler } = require('./middleware/errorHandler');
const { authenticateToken } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet());
app.use(cors({
  origin: true, // Allow all origins for internet access
  credentials: true
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use(limiter);

// Body parsing middleware
app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Logging
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('combined'));
}

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'healthy', timestamp: new Date().toISOString() });
});

// Public routes
app.use('/api/auth', authRoutes);

// Public CourtListener health check
app.get('/api/courtlistener/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'CourtListener Integration',
    timestamp: new Date().toISOString(),
    note: 'Use authenticated endpoints for full functionality'
  });
});

// Public webhook endpoints (no authentication required)
app.use('/api/courtlistener/webhooks', courtListenerWebhookRoutes);

// Protected routes
app.use('/api', authenticateToken);
app.use('/api/cases', caseRoutes);
app.use('/api/clients', clientRoutes);
app.use('/api/hearings', hearingRoutes);
app.use('/api/alerts', alertRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/sharing', sharingRoutes);
app.use('/api/court-reporter', courtReporterRoutes);
app.use('/api/case-scraper', caseScraperRoutes);
app.use('/api/jail-visits', jailVisitsRoutes);
app.use('/api/courtlistener', courtListenerRoutes);

// Error handling
app.use(errorHandler);

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

if (process.env.NODE_ENV !== 'test') {
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on port ${PORT}`);
  });
}

module.exports = app;