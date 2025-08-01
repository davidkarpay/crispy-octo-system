const express = require('express');
const router = express.Router();
const courtListenerWebhookService = require('../services/courtListenerWebhookService');
const { body, validationResult } = require('express-validator');

// Middleware to parse raw body for signature verification
const rawBodyParser = express.raw({ type: 'application/json' });

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validation failed',
      details: errors.array()
    });
  }
  next();
};

// Webhook receiver endpoint (public - no auth required)
router.post('/receive', rawBodyParser, async (req, res) => {
  try {
    const signature = req.headers['x-courtlistener-signature'] || req.headers['x-hub-signature-256'];
    const timestamp = req.headers['x-courtlistener-timestamp'] || req.headers['x-timestamp'];
    const payload = req.body.toString();

    // Verify webhook signature if secret is configured
    if (process.env.COURTLISTENER_WEBHOOK_SECRET && signature) {
      const isValid = courtListenerWebhookService.verifyWebhookSignature(
        payload,
        signature,
        timestamp
      );

      if (!isValid) {
        console.warn('Invalid webhook signature received');
        return res.status(401).json({ error: 'Invalid signature' });
      }
    }

    // Parse the JSON payload
    let event;
    try {
      event = JSON.parse(payload);
    } catch (parseError) {
      return res.status(400).json({ error: 'Invalid JSON payload' });
    }

    // Process the webhook event
    const result = await courtListenerWebhookService.processWebhookEvent(event);

    // Log the processing result
    console.log(`Webhook processed: ${event.type} - ${result.status}`);

    // Return success response
    res.status(200).json({
      received: true,
      eventId: event.id,
      eventType: event.type,
      processResult: result
    });

  } catch (error) {
    console.error('Webhook processing error:', error);
    res.status(500).json({
      error: 'Webhook processing failed',
      message: error.message
    });
  }
});

// Test webhook endpoint (public)
router.post('/test', express.json(), (req, res) => {
  const testEvent = {
    id: `test-${Date.now()}`,
    type: 'test.ping',
    data: {
      message: 'Test webhook received successfully',
      timestamp: new Date().toISOString()
    },
    timestamp: new Date().toISOString()
  };

  console.log('Test webhook received:', testEvent);

  res.status(200).json({
    received: true,
    message: 'Test webhook processed successfully',
    event: testEvent
  });
});

// Webhook management endpoints (protected)

// Register a new webhook
router.post('/register', [
  body('callbackUrl').isURL().withMessage('Valid callback URL required'),
  body('events').optional().isArray().withMessage('Events must be an array'),
  body('description').optional().isString().trim()
], handleValidationErrors, async (req, res) => {
  try {
    const { callbackUrl, events, description } = req.body;

    // Test the callback URL first
    const testResult = await courtListenerWebhookService.testWebhookEndpoint(callbackUrl);
    if (!testResult.success) {
      return res.status(400).json({
        error: 'Callback URL test failed',
        details: testResult
      });
    }

    // Register with CourtListener
    const webhook = await courtListenerWebhookService.registerWebhook(callbackUrl, events);

    // Store webhook configuration locally
    const { sequelize } = require('../models');
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS webhook_configurations (
        id SERIAL PRIMARY KEY,
        webhook_id VARCHAR(255),
        callback_url TEXT,
        events JSONB,
        status VARCHAR(50) DEFAULT 'active',
        description TEXT,
        created_at TIMESTAMP DEFAULT NOW(),
        updated_at TIMESTAMP DEFAULT NOW()
      )
    `);

    await sequelize.query(`
      INSERT INTO webhook_configurations (webhook_id, callback_url, events, description)
      VALUES (?, ?, ?, ?)
    `, {
      replacements: [webhook.id, callbackUrl, JSON.stringify(events || []), description]
    });

    res.status(201).json({
      message: 'Webhook registered successfully',
      webhook: webhook,
      testResult: testResult
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to register webhook',
      message: error.message
    });
  }
});

// List all webhooks
router.get('/list', async (req, res) => {
  try {
    const webhooks = await courtListenerWebhookService.listWebhooks();
    
    // Also get local webhook configurations
    const { sequelize } = require('../models');
    const [localConfigs] = await sequelize.query(`
      SELECT * FROM webhook_configurations WHERE status = 'active'
      ORDER BY created_at DESC
    `).catch(() => [[]]);

    res.json({
      courtListenerWebhooks: webhooks.results || [],
      localConfigurations: localConfigs,
      total: (webhooks.results || []).length
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to list webhooks',
      message: error.message
    });
  }
});

// Update webhook
router.put('/:webhookId', [
  body('events').optional().isArray(),
  body('enabled').optional().isBoolean(),
  body('description').optional().isString().trim()
], handleValidationErrors, async (req, res) => {
  try {
    const { webhookId } = req.params;
    const updates = req.body;

    const updatedWebhook = await courtListenerWebhookService.updateWebhook(webhookId, updates);

    // Update local configuration
    const { sequelize } = require('../models');
    await sequelize.query(`
      UPDATE webhook_configurations 
      SET events = ?, description = ?, updated_at = NOW()
      WHERE webhook_id = ?
    `, {
      replacements: [
        JSON.stringify(updates.events || []),
        updates.description,
        webhookId
      ]
    }).catch(() => {}); // Ignore if table doesn't exist

    res.json({
      message: 'Webhook updated successfully',
      webhook: updatedWebhook
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to update webhook',
      message: error.message
    });
  }
});

// Delete webhook
router.delete('/:webhookId', async (req, res) => {
  try {
    const { webhookId } = req.params;

    await courtListenerWebhookService.deleteWebhook(webhookId);

    // Update local configuration
    const { sequelize } = require('../models');
    await sequelize.query(`
      UPDATE webhook_configurations 
      SET status = 'deleted', updated_at = NOW()
      WHERE webhook_id = ?
    `, {
      replacements: [webhookId]
    }).catch(() => {}); // Ignore if table doesn't exist

    res.json({
      message: 'Webhook deleted successfully'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to delete webhook',
      message: error.message
    });
  }
});

// Get webhook event history
router.get('/events', async (req, res) => {
  try {
    const { page = 1, limit = 50, eventType, status } = req.query;
    const offset = (page - 1) * limit;

    const { sequelize } = require('../models');
    
    let whereClause = '';
    const replacements = [];

    if (eventType) {
      whereClause += ' WHERE event_type = ?';
      replacements.push(eventType);
    }

    if (status) {
      whereClause += whereClause ? ' AND status = ?' : ' WHERE status = ?';
      replacements.push(status);
    }

    const [events] = await sequelize.query(`
      SELECT * FROM webhook_events 
      ${whereClause}
      ORDER BY processed_at DESC 
      LIMIT ? OFFSET ?
    `, {
      replacements: [...replacements, parseInt(limit), offset]
    }).catch(() => [[]]);

    const [totalCount] = await sequelize.query(`
      SELECT COUNT(*) as count FROM webhook_events ${whereClause}
    `, {
      replacements: replacements
    }).catch(() => [[{ count: 0 }]]);

    res.json({
      events: events,
      total: totalCount[0]?.count || 0,
      page: parseInt(page),
      limit: parseInt(limit),
      pages: Math.ceil((totalCount[0]?.count || 0) / limit)
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to get webhook events',
      message: error.message
    });
  }
});

// Test webhook endpoint connectivity
router.post('/test-endpoint', [
  body('url').isURL().withMessage('Valid URL required')
], handleValidationErrors, async (req, res) => {
  try {
    const { url } = req.body;
    const result = await courtListenerWebhookService.testWebhookEndpoint(url);
    
    res.json({
      testResult: result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to test endpoint',
      message: error.message
    });
  }
});

// Get webhook statistics
router.get('/stats', async (req, res) => {
  try {
    const { sequelize } = require('../models');
    
    const [stats] = await sequelize.query(`
      SELECT 
        event_type,
        status,
        COUNT(*) as count,
        MAX(processed_at) as last_received
      FROM webhook_events 
      WHERE processed_at > NOW() - INTERVAL '30 days'
      GROUP BY event_type, status
      ORDER BY count DESC
    `).catch(() => [[]]);

    const [totalStats] = await sequelize.query(`
      SELECT 
        COUNT(*) as total_events,
        COUNT(CASE WHEN status = 'processed' THEN 1 END) as processed_events,
        COUNT(CASE WHEN status = 'error' THEN 1 END) as error_events,
        COUNT(CASE WHEN processed_at > NOW() - INTERVAL '24 hours' THEN 1 END) as last_24h
      FROM webhook_events
    `).catch(() => [[{
      total_events: 0,
      processed_events: 0,
      error_events: 0,
      last_24h: 0
    }]]);

    res.json({
      eventStats: stats,
      summary: totalStats[0],
      period: 'Last 30 days'
    });

  } catch (error) {
    res.status(500).json({
      error: 'Failed to get webhook statistics',
      message: error.message
    });
  }
});

// Health check endpoint
router.get('/health', (req, res) => {
  res.json({
    status: 'OK',
    service: 'CourtListener Webhooks',
    timestamp: new Date().toISOString(),
    supportedEvents: courtListenerWebhookService.supportedEvents,
    endpoints: {
      receive: '/api/courtlistener/webhooks/receive',
      register: '/api/courtlistener/webhooks/register',
      list: '/api/courtlistener/webhooks/list',
      test: '/api/courtlistener/webhooks/test'
    }
  });
});

module.exports = router;