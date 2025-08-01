const request = require('supertest');
const crypto = require('crypto');
const app = require('../../src/server');
const CourtListenerWebhookService = require('../../src/services/courtListenerWebhookService');

// Mock the webhook service
jest.mock('../../src/services/courtListenerWebhookService');

describe('CourtListener Webhook Routes', () => {
  let mockWebhookService;
  let authToken;

  beforeAll(async () => {
    // Set test environment variables
    process.env.COURTLISTENER_WEBHOOK_SECRET = 'test-webhook-secret';
    
    // Create a test user and get auth token
    const authResponse = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'testuser_webhooks',
        email: 'webhooks@example.com',
        password: 'password123',
        firstName: 'Test',
        lastName: 'User'
      });

    if (authResponse.status === 201) {
      authToken = authResponse.body.token;
    } else {
      // Try login if user already exists
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'webhooks@example.com',
          password: 'password123'
        });
      authToken = loginResponse.body.token;
    }
  });

  beforeEach(() => {
    mockWebhookService = {
      verifyWebhookSignature: jest.fn(),
      processWebhookEvent: jest.fn(),
      registerWebhook: jest.fn(),
      listWebhooks: jest.fn(),
      updateWebhook: jest.fn(),
      deleteWebhook: jest.fn(),
      testWebhookEndpoint: jest.fn(),
      supportedEvents: [
        'docket.created',
        'docket.updated',
        'opinion.published',
        'case.terminated'
      ]
    };
    
    CourtListenerWebhookService.mockImplementation(() => mockWebhookService);
    // Mock the exported instance
    Object.assign(CourtListenerWebhookService, mockWebhookService);
    
    jest.clearAllMocks();
  });

  describe('POST /api/courtlistener/webhooks/receive', () => {
    const createValidSignature = (payload, timestamp = '1640995200') => {
      const secret = 'test-webhook-secret';
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${payload}`)
        .digest('hex');
      return `sha256=${expectedSignature}`;
    };

    test('should receive and process valid webhook', async () => {
      const webhookPayload = {
        id: 'webhook-123',
        type: 'docket.updated',
        data: {
          docket: {
            id: 456,
            case_name: 'Test v. Case',
            docket_number: '1:23-cv-00001'
          }
        },
        timestamp: '2023-07-31T12:00:00Z'
      };

      const payloadString = JSON.stringify(webhookPayload);
      const timestamp = '1640995200';
      const signature = createValidSignature(payloadString, timestamp);

      mockWebhookService.verifyWebhookSignature.mockReturnValue(true);
      mockWebhookService.processWebhookEvent.mockResolvedValue({
        status: 'processed',
        action: 'updated_existing_case',
        caseId: 1
      });

      const response = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', signature)
        .set('x-courtlistener-timestamp', timestamp)
        .send(payloadString);

      expect(response.status).toBe(200);
      expect(response.body.received).toBe(true);
      expect(response.body.eventId).toBe('webhook-123');
      expect(response.body.eventType).toBe('docket.updated');
      expect(response.body.processResult.status).toBe('processed');

      expect(mockWebhookService.verifyWebhookSignature).toHaveBeenCalledWith(
        payloadString,
        signature,
        timestamp
      );
      expect(mockWebhookService.processWebhookEvent).toHaveBeenCalledWith(webhookPayload);
    });

    test('should reject webhook with invalid signature', async () => {
      const webhookPayload = {
        id: 'webhook-123',
        type: 'docket.updated',
        data: { docket: { id: 456 } }
      };

      const payloadString = JSON.stringify(webhookPayload);
      const invalidSignature = 'sha256=invalid_signature_here';

      mockWebhookService.verifyWebhookSignature.mockReturnValue(false);

      const response = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', invalidSignature)
        .set('x-courtlistener-timestamp', '1640995200')
        .send(payloadString);

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Invalid signature');
    });

    test('should handle webhook without signature when secret is configured', async () => {
      const webhookPayload = {
        id: 'webhook-123',
        type: 'test.ping',
        data: { message: 'test' }
      };

      const response = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify(webhookPayload));

      expect(response.status).toBe(401);
      expect(response.body.error).toBe('Invalid signature');
    });

    test('should handle invalid JSON payload', async () => {
      const invalidPayload = '{"invalid": json}';
      const signature = createValidSignature(invalidPayload);

      mockWebhookService.verifyWebhookSignature.mockReturnValue(true);

      const response = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', signature)
        .set('x-courtlistener-timestamp', '1640995200')
        .send(invalidPayload);

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Invalid JSON payload');
    });

    test('should handle processing errors gracefully', async () => {
      const webhookPayload = {
        id: 'webhook-123',
        type: 'docket.updated',
        data: { docket: { id: 456 } }
      };

      const payloadString = JSON.stringify(webhookPayload);
      const signature = createValidSignature(payloadString);

      mockWebhookService.verifyWebhookSignature.mockReturnValue(true);
      mockWebhookService.processWebhookEvent.mockRejectedValue(
        new Error('Database connection failed')
      );

      const response = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', signature)
        .set('x-courtlistener-timestamp', '1640995200')
        .send(payloadString);

      expect(response.status).toBe(500);
      expect(response.body.error).toBe('Webhook processing failed');
      expect(response.body.message).toBe('Database connection failed');
    });
  });

  describe('POST /api/courtlistener/webhooks/test', () => {
    test('should accept test webhook', async () => {
      const response = await request(app)
        .post('/api/courtlistener/webhooks/test')
        .set('Content-Type', 'application/json')
        .send({ test: 'data' });

      expect(response.status).toBe(200);
      expect(response.body.received).toBe(true);
      expect(response.body.message).toBe('Test webhook processed successfully');
      expect(response.body.event.type).toBe('test.ping');
    });

    test('should generate unique test event IDs', async () => {
      const response1 = await request(app)
        .post('/api/courtlistener/webhooks/test')
        .set('Content-Type', 'application/json')
        .send({});

      const response2 = await request(app)
        .post('/api/courtlistener/webhooks/test')
        .set('Content-Type', 'application/json')
        .send({});

      expect(response1.body.event.id).not.toBe(response2.body.event.id);
    });
  });

  describe('POST /api/courtlistener/webhooks/register', () => {
    test('should register new webhook successfully', async () => {
      const mockWebhookResponse = {
        id: 'webhook-456',
        url: 'https://example.com/webhook',
        events: ['docket.updated'],
        enabled: true
      };

      const mockTestResult = {
        success: true,
        status: 200,
        message: 'Webhook endpoint is reachable'
      };

      mockWebhookService.testWebhookEndpoint.mockResolvedValue(mockTestResult);
      mockWebhookService.registerWebhook.mockResolvedValue(mockWebhookResponse);

      // Mock database operations
      const mockSequelize = {
        query: jest.fn().mockResolvedValue([])
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .post('/api/courtlistener/webhooks/register')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          callbackUrl: 'https://example.com/webhook',
          events: ['docket.updated'],
          description: 'Test webhook'
        });

      expect(response.status).toBe(201);
      expect(response.body.webhook.id).toBe('webhook-456');
      expect(response.body.testResult.success).toBe(true);

      expect(mockWebhookService.testWebhookEndpoint).toHaveBeenCalledWith(
        'https://example.com/webhook'
      );
      expect(mockWebhookService.registerWebhook).toHaveBeenCalledWith(
        'https://example.com/webhook',
        ['docket.updated']
      );
    });

    test('should validate callback URL', async () => {
      const response = await request(app)
        .post('/api/courtlistener/webhooks/register')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          callbackUrl: 'not-a-valid-url',
          events: ['docket.updated']
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    test('should require authentication for webhook registration', async () => {
      const response = await request(app)
        .post('/api/courtlistener/webhooks/register')
        .send({
          callbackUrl: 'https://example.com/webhook',
          events: ['docket.updated']
        });

      expect(response.status).toBe(401);
    });

    test('should handle callback URL test failure', async () => {
      const mockTestResult = {
        success: false,
        error: 'Connection refused',
        message: 'Webhook endpoint test failed'
      };

      mockWebhookService.testWebhookEndpoint.mockResolvedValue(mockTestResult);

      const response = await request(app)
        .post('/api/courtlistener/webhooks/register')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          callbackUrl: 'https://unreachable.com/webhook',
          events: ['docket.updated']
        });

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Callback URL test failed');
    });
  });

  describe('GET /api/courtlistener/webhooks/list', () => {
    test('should list webhooks successfully', async () => {
      const mockWebhooksResponse = {
        results: [
          { id: 'webhook-1', url: 'https://example1.com', enabled: true },
          { id: 'webhook-2', url: 'https://example2.com', enabled: false }
        ]
      };

      const mockLocalConfigs = [
        { id: 1, webhook_id: 'webhook-1', callback_url: 'https://example1.com' }
      ];

      mockWebhookService.listWebhooks.mockResolvedValue(mockWebhooksResponse);

      // Mock database query
      const mockSequelize = {
        query: jest.fn().mockResolvedValue([mockLocalConfigs])
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .get('/api/courtlistener/webhooks/list')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.courtListenerWebhooks).toHaveLength(2);
      expect(response.body.localConfigurations).toHaveLength(1);
      expect(response.body.total).toBe(2);
    });

    test('should handle database errors gracefully', async () => {
      mockWebhookService.listWebhooks.mockResolvedValue({ results: [] });

      // Mock database error
      const mockSequelize = {
        query: jest.fn().mockRejectedValue(new Error('Database error'))
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .get('/api/courtlistener/webhooks/list')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.localConfigurations).toEqual([]);
    });
  });

  describe('PUT /api/courtlistener/webhooks/:webhookId', () => {
    test('should update webhook successfully', async () => {
      const mockUpdatedWebhook = {
        id: 'webhook-456',
        events: ['docket.updated', 'opinion.published'],
        enabled: true
      };

      mockWebhookService.updateWebhook.mockResolvedValue(mockUpdatedWebhook);

      // Mock database operations
      const mockSequelize = {
        query: jest.fn().mockResolvedValue([])
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .put('/api/courtlistener/webhooks/webhook-456')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          events: ['docket.updated', 'opinion.published'],
          description: 'Updated webhook'
        });

      expect(response.status).toBe(200);
      expect(response.body.webhook.events).toContain('opinion.published');

      expect(mockWebhookService.updateWebhook).toHaveBeenCalledWith(
        'webhook-456',
        {
          events: ['docket.updated', 'opinion.published'],
          description: 'Updated webhook'
        }
      );
    });

    test('should validate update parameters', async () => {
      const response = await request(app)
        .put('/api/courtlistener/webhooks/webhook-456')
        .set('Authorization', `Bearer ${authToken}`)
        .send({
          events: 'not-an-array',
          enabled: 'not-a-boolean'
        });

      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /api/courtlistener/webhooks/:webhookId', () => {
    test('should delete webhook successfully', async () => {
      mockWebhookService.deleteWebhook.mockResolvedValue({ success: true });

      // Mock database operations
      const mockSequelize = {
        query: jest.fn().mockResolvedValue([])
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .delete('/api/courtlistener/webhooks/webhook-456')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.message).toBe('Webhook deleted successfully');

      expect(mockWebhookService.deleteWebhook).toHaveBeenCalledWith('webhook-456');
    });
  });

  describe('GET /api/courtlistener/webhooks/events', () => {
    test('should return webhook events with pagination', async () => {
      const mockEvents = [
        {
          id: 1,
          event_id: 'webhook-123',
          event_type: 'docket.updated',
          status: 'processed',
          processed_at: '2023-07-31T12:00:00Z'
        }
      ];

      const mockCount = [{ count: 1 }];

      // Mock database operations
      const mockSequelize = {
        query: jest.fn()
          .mockResolvedValueOnce([mockEvents])
          .mockResolvedValueOnce([mockCount])
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .get('/api/courtlistener/webhooks/events')
        .query({ page: 1, limit: 10, eventType: 'docket.updated' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toHaveLength(1);
      expect(response.body.total).toBe(1);
      expect(response.body.page).toBe(1);
      expect(response.body.limit).toBe(10);
    });

    test('should handle database errors for events', async () => {
      // Mock database error
      const mockSequelize = {
        query: jest.fn().mockRejectedValue(new Error('Database error'))
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .get('/api/courtlistener/webhooks/events')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.events).toEqual([]);
      expect(response.body.total).toBe(0);
    });
  });

  describe('POST /api/courtlistener/webhooks/test-endpoint', () => {
    test('should test webhook endpoint successfully', async () => {
      const mockTestResult = {
        success: true,
        status: 200,
        message: 'Webhook endpoint is reachable'
      };

      mockWebhookService.testWebhookEndpoint.mockResolvedValue(mockTestResult);

      const response = await request(app)
        .post('/api/courtlistener/webhooks/test-endpoint')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ url: 'https://example.com/webhook' });

      expect(response.status).toBe(200);
      expect(response.body.testResult.success).toBe(true);
      expect(response.body.testResult.status).toBe(200);

      expect(mockWebhookService.testWebhookEndpoint).toHaveBeenCalledWith(
        'https://example.com/webhook'
      );
    });

    test('should validate URL parameter', async () => {
      const response = await request(app)
        .post('/api/courtlistener/webhooks/test-endpoint')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ url: 'not-a-valid-url' });

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/courtlistener/webhooks/stats', () => {
    test('should return webhook statistics', async () => {
      const mockStats = [
        {
          event_type: 'docket.updated',
          status: 'processed',
          count: 15,
          last_received: '2023-07-31T12:00:00Z'
        }
      ];

      const mockTotalStats = [{
        total_events: 20,
        processed_events: 18,
        error_events: 2,
        last_24h: 5
      }];

      // Mock database operations
      const mockSequelize = {
        query: jest.fn()
          .mockResolvedValueOnce([mockStats])
          .mockResolvedValueOnce([mockTotalStats])
      };
      require('../../src/models').sequelize = mockSequelize;

      const response = await request(app)
        .get('/api/courtlistener/webhooks/stats')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.eventStats).toHaveLength(1);
      expect(response.body.summary.total_events).toBe(20);
      expect(response.body.period).toBe('Last 30 days');
    });
  });

  describe('GET /api/courtlistener/webhooks/health', () => {
    test('should return health status', async () => {
      const response = await request(app)
        .get('/api/courtlistener/webhooks/health');

      expect(response.status).toBe(200);
      expect(response.body.status).toBe('OK');
      expect(response.body.service).toBe('CourtListener Webhooks');
      expect(response.body).toHaveProperty('timestamp');
      expect(response.body).toHaveProperty('supportedEvents');
      expect(response.body).toHaveProperty('endpoints');
      expect(response.body.endpoints.receive).toBe('/api/courtlistener/webhooks/receive');
    });
  });

  describe('Edge Cases and Security', () => {
    test('should handle very large webhook payloads', async () => {
      const largePayload = {
        id: 'webhook-large',
        type: 'docket.updated',
        data: {
          docket: {
            id: 456,
            case_name: 'A'.repeat(10000) // Very long case name
          }
        }
      };

      const payloadString = JSON.stringify(largePayload);
      const signature = createValidSignature(payloadString);

      mockWebhookService.verifyWebhookSignature.mockReturnValue(true);
      mockWebhookService.processWebhookEvent.mockResolvedValue({
        status: 'processed'
      });

      const response = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', signature)
        .set('x-courtlistener-timestamp', '1640995200')
        .send(payloadString);

      expect(response.status).toBe(200);
    });

    test('should handle concurrent webhook requests', async () => {
      const webhookPayload = {
        id: 'concurrent-test',
        type: 'docket.updated',
        data: { docket: { id: 456 } }
      };

      const payloadString = JSON.stringify(webhookPayload);
      const signature = createValidSignature(payloadString);

      mockWebhookService.verifyWebhookSignature.mockReturnValue(true);
      mockWebhookService.processWebhookEvent.mockResolvedValue({
        status: 'processed'
      });

      // Send multiple concurrent requests
      const requests = Array.from({ length: 5 }, () =>
        request(app)
          .post('/api/courtlistener/webhooks/receive')
          .set('Content-Type', 'application/json')
          .set('x-courtlistener-signature', signature)
          .set('x-courtlistener-timestamp', '1640995200')
          .send(payloadString)
      );

      const responses = await Promise.all(requests);

      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.received).toBe(true);
      });
    });
  });
});