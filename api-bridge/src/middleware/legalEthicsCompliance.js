const crypto = require('crypto');
const logger = require('../utils/logger');

/**
 * Legal Ethics Compliance Middleware
 * Ensures all API interactions comply with legal professional responsibility rules
 */

// Model Rules of Professional Conduct references
const ETHICS_RULES = {
  CONFIDENTIALITY: '1.6',
  COMPETENCE: '1.1',
  DILIGENCE: '1.3',
  COMMUNICATION: '1.4',
  SAFEGUARDING_PROPERTY: '1.15',
  CONFLICT_OF_INTEREST: '1.7-1.10',
  UNAUTHORIZED_PRACTICE: '5.5'
};

/**
 * Data classification for ethics compliance
 */
const DATA_CLASSIFICATIONS = {
  PUBLIC: 'public',
  CONFIDENTIAL: 'confidential',
  PRIVILEGED: 'privileged',
  WORK_PRODUCT: 'work_product',
  HIGHLY_SENSITIVE: 'highly_sensitive'
};

/**
 * Middleware to ensure attorney authentication
 */
const requireAttorney = (req, res, next) => {
  if (!req.user || !req.user.barNumber) {
    logger.securityEvent('Unauthorized Access Attempt', 'high', {
      ip: req.ip,
      path: req.path,
      userAgent: req.get('User-Agent')
    });
    
    return res.status(403).json({
      error: 'Access restricted to licensed attorneys only',
      ethicsRule: ETHICS_RULES.UNAUTHORIZED_PRACTICE
    });
  }
  
  logger.auditAccess(req, 'attorney_verified', req.path);
  next();
};

/**
 * Middleware to sanitize sensitive data before AI processing
 */
const sanitizeSensitiveData = (req, res, next) => {
  if (req.body.messages) {
    req.body.messages = req.body.messages.map(message => ({
      ...message,
      content: sanitizeContent(message.content)
    }));
  }
  
  // Log data categories for audit trail
  const dataCategories = identifyDataCategories(req.body);
  req.ethicsMetadata = {
    dataCategories,
    sanitized: true,
    timestamp: new Date().toISOString()
  };
  
  logger.auditData('data_sanitization', 'api_request', req.user?.barNumber, {
    categories: dataCategories,
    requestId: req.id
  });
  
  next();
};

/**
 * Sanitize content to remove PII and sensitive information
 */
function sanitizeContent(content) {
  if (!content || typeof content !== 'string') return content;
  
  // Patterns for sensitive data
  const patterns = {
    ssn: /\b\d{3}-?\d{2}-?\d{4}\b/g,
    email: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
    phone: /\b(?:\+?1[-.\s]?)?\(?([0-9]{3})\)?[-.\s]?([0-9]{3})[-.\s]?([0-9]{4})\b/g,
    creditCard: /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g,
    dob: /\b(?:0[1-9]|1[0-2])[-\/](?:0[1-9]|[12]\d|3[01])[-\/](?:19|20)\d{2}\b/g,
    address: /\b\d+\s+[\w\s]+(?:street|st|avenue|ave|road|rd|boulevard|blvd|lane|ln|drive|dr|court|ct|circle|cir|plaza|pl)\b/gi,
    // Custom patterns for legal contexts
    caseNumber: /\b(?:CR|CV|Case\s*No\.?)\s*\d{2,4}[-]?\d{2,6}\b/gi,
    docketNumber: /\b(?:Docket|Dkt\.?)\s*(?:No\.?)?\s*\d{2,}[-]?\d{2,}\b/gi
  };
  
  let sanitized = content;
  
  // Replace sensitive patterns
  Object.entries(patterns).forEach(([type, pattern]) => {
    sanitized = sanitized.replace(pattern, `[REDACTED_${type.toUpperCase()}]`);
  });
  
  // Additional sanitization for client names (heuristic approach)
  // This is imperfect but adds a layer of protection
  sanitized = sanitizeClientNames(sanitized);
  
  return sanitized;
}

/**
 * Heuristic sanitization of potential client names
 */
function sanitizeClientNames(content) {
  // Common patterns that might indicate client names
  const nameIndicators = [
    /(?:client|defendant|plaintiff|witness|victim|suspect)\s+(\w+\s+\w+)/gi,
    /(?:Mr\.|Mrs\.|Ms\.|Dr\.)\s+(\w+\s+\w+)/gi,
    /(?:represented|representing|counsel for)\s+(\w+\s+\w+)/gi
  ];
  
  let sanitized = content;
  nameIndicators.forEach(pattern => {
    sanitized = sanitized.replace(pattern, (match, name) => {
      return match.replace(name, '[REDACTED_NAME]');
    });
  });
  
  return sanitized;
}

/**
 * Identify categories of data in request
 */
function identifyDataCategories(requestBody) {
  const categories = new Set();
  const content = JSON.stringify(requestBody).toLowerCase();
  
  // Check for various data types
  const categoryChecks = {
    'criminal_charges': /\b(felony|misdemeanor|charge|count|violation)\b/,
    'evidence': /\b(evidence|exhibit|discovery|witness|testimony)\b/,
    'case_strategy': /\b(strategy|defense|argument|motion|brief)\b/,
    'client_communication': /\b(client\s+(?:said|told|advised|communicated))\b/,
    'plea_negotiation': /\b(plea|offer|negotiat|bargain)\b/,
    'medical_records': /\b(medical|health|diagnosis|treatment|therapy)\b/,
    'financial_records': /\b(financial|bank|account|asset|income)\b/,
    'juvenile': /\b(juvenile|minor|child|youth)\b/
  };
  
  Object.entries(categoryChecks).forEach(([category, pattern]) => {
    if (pattern.test(content)) {
      categories.add(category);
    }
  });
  
  return Array.from(categories);
}

/**
 * Add ethics compliance headers to response
 */
const addEthicsHeaders = (req, res, next) => {
  res.set({
    'X-Legal-Ethics-Compliant': 'true',
    'X-Data-Classification': req.ethicsMetadata?.dataCategories?.join(',') || 'unknown',
    'X-Attorney-Verified': req.user?.barNumber ? 'true' : 'false',
    'X-Audit-Id': req.id || crypto.randomUUID()
  });
  next();
};

/**
 * Log completed AI interaction for ethics audit
 */
const logEthicsCompliance = (req, res, next) => {
  // Intercept response to log completion
  const originalSend = res.send;
  res.send = function(data) {
    // Log the interaction
    logger.auditData('ai_interaction_complete', 'legal_analysis', req.user?.barNumber, {
      requestId: req.id,
      dataCategories: req.ethicsMetadata?.dataCategories || [],
      responseSize: data ? data.length : 0,
      statusCode: res.statusCode,
      duration: Date.now() - req.startTime
    });
    
    // Check for potential ethics issues
    const ethicsIssues = checkForEthicsIssues(req, data);
    if (ethicsIssues.length > 0) {
      logger.securityEvent('Potential Ethics Concern', 'medium', {
        issues: ethicsIssues,
        requestId: req.id,
        attorneyBar: req.user?.barNumber
      });
    }
    
    originalSend.call(this, data);
  };
  next();
};

/**
 * Check for potential ethics issues in request/response
 */
function checkForEthicsIssues(req, responseData) {
  const issues = [];
  
  // Check for unauthorized practice indicators
  if (!req.user?.barNumber && req.path.includes('/legal')) {
    issues.push({
      rule: ETHICS_RULES.UNAUTHORIZED_PRACTICE,
      concern: 'Legal analysis requested without attorney verification'
    });
  }
  
  // Check for potential conflict indicators
  const content = JSON.stringify(req.body) + JSON.stringify(responseData);
  if (/conflict.*interest|adverse.*party|former.*client/i.test(content)) {
    issues.push({
      rule: ETHICS_RULES.CONFLICT_OF_INTEREST,
      concern: 'Potential conflict of interest mentioned'
    });
  }
  
  // Check for privileged information exposure
  if (/attorney.*client.*privilege|work.*product|confidential.*communication/i.test(content)) {
    issues.push({
      rule: ETHICS_RULES.CONFIDENTIALITY,
      concern: 'Privileged information potentially exposed'
    });
  }
  
  return issues;
}

/**
 * Middleware to add legal disclaimers to AI responses
 */
const addLegalDisclaimers = (req, res, next) => {
  // Intercept JSON responses
  const originalJson = res.json;
  res.json = function(data) {
    if (data && data.answer) {
      data.legalDisclaimer = `This AI-generated analysis is for attorney review only and does not constitute legal advice. It must be verified by a licensed attorney before any use in legal proceedings or client communications. Use of this analysis is subject to Model Rules of Professional Conduct ${Object.values(ETHICS_RULES).join(', ')}.`;
      
      data.ethicsCompliance = {
        sanitized: true,
        attorneyVerified: !!req.user?.barNumber,
        dataClassification: req.ethicsMetadata?.dataCategories || [],
        timestamp: new Date().toISOString()
      };
    }
    
    originalJson.call(this, data);
  };
  next();
};

/**
 * Rate limiting by attorney to prevent abuse
 */
const attorneyRateLimit = require('express-rate-limit')({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 50, // Limit each attorney to 50 requests per window
  keyGenerator: (req) => req.user?.barNumber || req.ip,
  handler: (req, res) => {
    logger.securityEvent('Rate Limit Exceeded', 'low', {
      attorney: req.user?.barNumber,
      ip: req.ip
    });
    
    res.status(429).json({
      error: 'Too many requests. Please wait before making additional queries.',
      retryAfter: req.rateLimit.resetTime,
      ethicsNote: 'Excessive API usage may indicate improper delegation of legal work.'
    });
  }
});

/**
 * Middleware to enforce data retention policies
 */
const enforceDataRetention = (req, res, next) => {
  // Add retention metadata to request
  req.retentionPolicy = {
    category: determineRetentionCategory(req),
    retentionDays: getRetentionPeriod(req),
    destructionDate: calculateDestructionDate(req),
    legalHold: checkLegalHold(req)
  };
  
  // Log retention policy application
  logger.auditData('retention_policy_applied', 'api_request', req.user?.barNumber, {
    policy: req.retentionPolicy,
    requestId: req.id
  });
  
  next();
};

/**
 * Determine retention category based on data type
 */
function determineRetentionCategory(req) {
  const categories = req.ethicsMetadata?.dataCategories || [];
  
  if (categories.includes('juvenile')) return 'juvenile_records';
  if (categories.includes('criminal_charges')) return 'criminal_case';
  if (categories.includes('plea_negotiation')) return 'plea_communications';
  if (categories.includes('medical_records')) return 'medical_protected';
  
  return 'general_legal';
}

/**
 * Get retention period in days based on category
 */
function getRetentionPeriod(req) {
  const retentionPeriods = {
    'juvenile_records': 365 * 10, // 10 years
    'criminal_case': 365 * 7,     // 7 years
    'plea_communications': 365 * 7, // 7 years
    'medical_protected': 365 * 7,   // 7 years
    'general_legal': 365 * 5        // 5 years
  };
  
  const category = req.retentionPolicy?.category || 'general_legal';
  return retentionPeriods[category] || 365 * 7;
}

/**
 * Calculate destruction date
 */
function calculateDestructionDate(req) {
  const retentionDays = req.retentionPolicy?.retentionDays || 365 * 7;
  const destructionDate = new Date();
  destructionDate.setDate(destructionDate.getDate() + retentionDays);
  return destructionDate.toISOString();
}

/**
 * Check if data is subject to legal hold
 */
function checkLegalHold(req) {
  // This would check against a database of active legal holds
  // For now, return false
  return false;
}

module.exports = {
  requireAttorney,
  sanitizeSensitiveData,
  addEthicsHeaders,
  logEthicsCompliance,
  addLegalDisclaimers,
  attorneyRateLimit,
  enforceDataRetention,
  DATA_CLASSIFICATIONS,
  ETHICS_RULES
};