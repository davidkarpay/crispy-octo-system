module.exports = {
  // Open WebUI configuration
  openWebUIUrl: process.env.OPEN_WEBUI_URL || 'http://localhost:3000',
  
  // Server configuration
  port: parseInt(process.env.PORT) || 3001,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // Security configuration
  jwtSecret: process.env.JWT_SECRET || 'your-jwt-secret-change-in-production',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  
  // Rate limiting
  rateLimit: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: parseInt(process.env.API_RATE_LIMIT) || 100
  },
  
  // File upload configuration
  upload: {
    maxFileSize: 50 * 1024 * 1024, // 50MB
    maxFiles: 10,
    allowedMimeTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
      'text/csv',
      'application/json'
    ]
  },
  
  // Logging configuration
  logging: {
    level: process.env.LOG_LEVEL || 'info',
    format: process.env.LOG_FORMAT || 'json'
  },
  
  // Request timeout configuration
  timeout: {
    default: 30000,      // 30 seconds
    chat: 60000,         // 60 seconds for chat
    upload: 120000       // 2 minutes for uploads
  }
};