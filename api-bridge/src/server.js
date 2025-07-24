const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const axios = require('axios');
const multer = require('multer');
const FormData = require('form-data');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { body, validationResult } = require('express-validator');
require('dotenv').config();

const logger = require('./utils/logger');
const config = require('./config/config');
const {
  requireAttorney,
  sanitizeSensitiveData,
  addEthicsHeaders,
  logEthicsCompliance,
  addLegalDisclaimers,
  attorneyRateLimit,
  enforceDataRetention
} = require('./middleware/legalEthicsCompliance');

const app = express();
const PORT = process.env.PORT || 3001;

// Security middleware
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      connectSrc: ["'self'", process.env.CORS_ORIGIN || "*"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
    },
  },
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.API_RATE_LIMIT) || 100,
  message: {
    error: 'Too many requests from this IP, please try again later.'
  },
  standardHeaders: true,
  legacyHeaders: false,
});

app.use(limiter);

// CORS configuration
const corsOptions = {
  origin: function (origin, callback) {
    const allowedOrigins = (process.env.CORS_ORIGIN || '').split(',').map(o => o.trim());
    
    // Allow requests with no origin (mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    if (allowedOrigins.indexOf(origin) !== -1 || allowedOrigins.includes('*')) {
      return callback(null, true);
    } else {
      logger.warn(`Blocked request from origin: ${origin}`);
      return callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
};

app.use(cors(corsOptions));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request tracking middleware
app.use((req, res, next) => {
  req.id = crypto.randomUUID();
  req.startTime = Date.now();
  
  logger.info(`${req.method} ${req.path}`, {
    requestId: req.id,
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    origin: req.get('Origin')
  });
  next();
});

// Apply ethics compliance middleware globally
app.use(addEthicsHeaders);
app.use(logEthicsCompliance);

// Multer configuration for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
    files: 10
  },
  fileFilter: (req, file, cb) => {
    // Allow common document types
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/csv',
      'application/json'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      logger.warn(`Rejected file upload: ${file.mimetype}`);
      cb(new Error('File type not allowed'), false);
    }
  }
});

// JWT middleware for authentication
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token && process.env.NODE_ENV === 'production') {
    return res.status(401).json({ error: 'Access token required' });
  }

  if (token) {
    jwt.verify(token, process.env.JWT_SECRET || 'default-secret', (err, user) => {
      if (err) {
        logger.warn('Invalid token provided', { token: token.substring(0, 10) + '...' });
        return res.status(403).json({ error: 'Invalid token' });
      }
      req.user = user;
    });
  }
  
  next();
};

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'Second Chair API Bridge',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    version: require('../package.json').version
  });
});

// Open WebUI chat completions proxy with full ethics compliance
app.post('/api/chat/completions', 
  authenticateToken,
  requireAttorney,              // Ensure only attorneys can access
  attorneyRateLimit,            // Rate limit by attorney
  sanitizeSensitiveData,        // Remove PII before processing
  enforceDataRetention,         // Apply retention policies
  addLegalDisclaimers,          // Add disclaimers to responses
  [
    body('messages').isArray().withMessage('Messages must be an array'),
    body('model').optional().isString().withMessage('Model must be a string'),
    body('temperature').optional().isFloat({ min: 0, max: 2 }).withMessage('Temperature must be between 0 and 2'),
    body('max_tokens').optional().isInt({ min: 1 }).withMessage('Max tokens must be a positive integer')
  ],
  async (req, res) => {
    try {
      // Validate request
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      const { messages, model = 'mistral', temperature = 0.1, max_tokens, stream = false } = req.body;

      // Add legal assistant system prompt if not present
      const systemPrompt = {
        role: 'system',
        content: `You are an expert legal AI assistant helping public defenders with criminal cases. 
        Provide accurate, professional legal guidance while being mindful of:
        1. Client confidentiality and attorney-client privilege
        2. Ethical considerations in criminal defense
        3. The need for thorough legal research and case law citations
        4. Constitutional rights and due process
        5. Evidence analysis and motion strategy
        
        Always remind users that your advice should be verified with current law and local court rules.`
      };

      const messagesWithSystem = messages[0]?.role === 'system' 
        ? messages 
        : [systemPrompt, ...messages];

      logger.info('Sending chat request to Open WebUI', { 
        model, 
        messageCount: messagesWithSystem.length,
        userId: req.user?.id || 'anonymous'
      });

      const response = await axios.post(
        `${config.openWebUIUrl}/api/chat/completions`,
        {
          model,
          messages: messagesWithSystem,
          temperature,
          max_tokens,
          stream
        },
        {
          headers: {
            'Content-Type': 'application/json',
            'Authorization': req.headers.authorization || ''
          },
          timeout: 60000 // 60 second timeout
        }
      );

      logger.info('Received response from Open WebUI', { 
        status: response.status,
        hasChoices: !!response.data.choices
      });

      res.json(response.data);
    } catch (error) {
      logger.error('Open WebUI API Error:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data
      });

      if (error.code === 'ECONNREFUSED') {
        return res.status(503).json({ 
          error: 'AI service unavailable',
          message: 'Unable to connect to Open WebUI. Please ensure it is running.'
        });
      }

      res.status(error.response?.status || 500).json({ 
        error: 'Failed to process chat request',
        message: error.response?.data?.message || error.message
      });
    }
  }
);

// Document upload proxy
app.post('/api/upload',
  authenticateToken,
  upload.array('files', 10),
  [
    body('caseId').optional().isString().withMessage('Case ID must be a string')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ error: 'Validation failed', details: errors.array() });
      }

      if (!req.files || req.files.length === 0) {
        return res.status(400).json({ error: 'No files uploaded' });
      }

      const uploadResults = [];

      for (const file of req.files) {
        try {
          const formData = new FormData();
          formData.append('file', file.buffer, {
            filename: file.originalname,
            contentType: file.mimetype
          });

          if (req.body.caseId) {
            formData.append('metadata', JSON.stringify({ caseId: req.body.caseId }));
          }

          logger.info('Uploading file to Open WebUI', { 
            filename: file.originalname,
            size: file.size,
            mimetype: file.mimetype
          });

          const response = await axios.post(
            `${config.openWebUIUrl}/api/v1/documents`,
            formData,
            {
              headers: {
                ...formData.getHeaders(),
                'Authorization': req.headers.authorization || ''
              },
              timeout: 120000 // 2 minute timeout for large files
            }
          );

          uploadResults.push({
            filename: file.originalname,
            success: true,
            documentId: response.data.id,
            size: file.size
          });

        } catch (uploadError) {
          logger.error('File upload error:', {
            filename: file.originalname,
            error: uploadError.message
          });

          uploadResults.push({
            filename: file.originalname,
            success: false,
            error: uploadError.message
          });
        }
      }

      res.json({ 
        uploads: uploadResults,
        totalFiles: req.files.length,
        successCount: uploadResults.filter(r => r.success).length
      });

    } catch (error) {
      logger.error('Upload processing error:', error);
      res.status(500).json({ 
        error: 'Upload processing failed',
        message: error.message
      });
    }
  }
);

// Get available models
app.get('/api/models', authenticateToken, async (req, res) => {
  try {
    const response = await axios.get(`${config.openWebUIUrl}/api/models`, {
      headers: {
        'Authorization': req.headers.authorization || ''
      }
    });

    res.json(response.data);
  } catch (error) {
    logger.error('Models API Error:', error.message);
    res.status(500).json({ error: 'Failed to fetch models' });
  }
});

// Get user info
app.get('/api/user', authenticateToken, async (req, res) => {
  try {
    if (!req.headers.authorization) {
      return res.status(401).json({ error: 'Authorization required' });
    }

    const response = await axios.get(`${config.openWebUIUrl}/api/v1/auths/`, {
      headers: {
        'Authorization': req.headers.authorization
      }
    });

    res.json(response.data);
  } catch (error) {
    logger.error('User API Error:', error.message);
    res.status(error.response?.status || 500).json({ 
      error: 'Failed to fetch user info',
      message: error.response?.data?.message || error.message
    });
  }
});

// Error handling middleware
app.use((error, req, res, next) => {
  logger.error('Unhandled error:', {
    message: error.message,
    stack: error.stack,
    path: req.path,
    method: req.method
  });

  res.status(500).json({ 
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ 
    error: 'Not found',
    path: req.originalUrl 
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  process.exit(0);
});

app.listen(PORT, () => {
  logger.info(`Second Chair API Bridge running on port ${PORT}`, {
    nodeEnv: process.env.NODE_ENV,
    corsOrigin: process.env.CORS_ORIGIN,
    openWebUIUrl: config.openWebUIUrl
  });
});