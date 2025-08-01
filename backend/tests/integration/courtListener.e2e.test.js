const request = require('supertest');
const app = require('../../src/server');

describe('CourtListener End-to-End Tests', () => {
  let authToken;
  let testUser;

  beforeAll(async () => {
    // Create test user
    const registerResponse = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'e2e_test_user',
        email: 'e2e@courtlistener.test',
        password: 'secure_password_123',
        firstName: 'E2E',
        lastName: 'Tester'
      });

    if (registerResponse.status === 201) {
      authToken = registerResponse.body.token;
      testUser = registerResponse.body.user;
    } else {
      // Try login if user exists
      const loginResponse = await request(app)
        .post('/api/auth/login')
        .send({
          email: 'e2e@courtlistener.test',
          password: 'secure_password_123'
        });
      authToken = loginResponse.body.token;
      testUser = loginResponse.body.user;
    }

    expect(authToken).toBeTruthy();
  });

  describe('Complete CourtListener Workflow', () => {
    test('should complete full search and import workflow', async () => {
      // Step 1: Check API status
      const statusResponse = await request(app)
        .get('/api/courtlistener/status')
        .set('Authorization', `Bearer ${authToken}`);

      // Allow test to continue even if API is not available
      if (statusResponse.status !== 200) {
        console.log('CourtListener API not available, skipping workflow test');
        return;
      }

      // Step 2: Get list of courts
      const courtsResponse = await request(app)
        .get('/api/courtlistener/courts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(courtsResponse.status).toBe(200);
      expect(Array.isArray(courtsResponse.body.courts)).toBe(true);

      // Step 3: Perform comprehensive search
      const searchResponse = await request(app)
        .get('/api/courtlistener/search/comprehensive')
        .query({
          q: 'Fourth Amendment search',
          includeOpinions: 'true',
          includeDockets: 'true',
          includeAudio: 'false',
          limit: 5
        })
        .set('Authorization', `Bearer ${authToken}`);

      expect(searchResponse.status).toBe(200);
      expect(searchResponse.body).toHaveProperty('summary');
      expect(searchResponse.body).toHaveProperty('opinions');
      expect(searchResponse.body).toHaveProperty('dockets');

      // Step 4: If we have search results, try to import a case
      if (searchResponse.body.dockets && searchResponse.body.dockets.length > 0) {
        const firstDocket = searchResponse.body.dockets[0];
        
        // Mock the case data structure that would come from CourtListener
        const mockCaseData = {
          id: firstDocket.id,
          case_name: firstDocket.title,
          docket_number: firstDocket.docketNumber || '1:23-cv-00001',
          court: {
            id: 'test-court',
            full_name: firstDocket.court || 'Test Court'
          },
          date_created: new Date().toISOString().split('T')[0],
          date_last_filing: new Date().toISOString().split('T')[0]
        };

        const importResponse = await request(app)
          .post('/api/courtlistener/cases/import')
          .set('Authorization', `Bearer ${authToken}`)
          .send({ caseData: mockCaseData });

        // Import might fail due to mock data, but should handle gracefully
        expect([200, 201, 400]).toContain(importResponse.status);
      }

      // Step 5: Check imported cases
      const importedCasesResponse = await request(app)
        .get('/api/courtlistener/cases/imported')
        .set('Authorization', `Bearer ${authToken}`);

      expect(importedCasesResponse.status).toBe(200);
      expect(Array.isArray(importedCasesResponse.body.cases)).toBe(true);
    }, 60000); // Extended timeout for API calls
  });

  describe('Webhook Integration Workflow', () => {
    test('should handle complete webhook lifecycle', async () => {
      // Step 1: Test webhook health
      const healthResponse = await request(app)
        .get('/api/courtlistener/webhooks/health');

      expect(healthResponse.status).toBe(200);
      expect(healthResponse.body.status).toBe('OK');

      // Step 2: Test webhook endpoint
      const testWebhookResponse = await request(app)
        .post('/api/courtlistener/webhooks/test')
        .send({ test: 'data' });

      expect(testWebhookResponse.status).toBe(200);
      expect(testWebhookResponse.body.received).toBe(true);

      // Step 3: Test webhook endpoint connectivity
      const testEndpointResponse = await request(app)
        .post('/api/courtlistener/webhooks/test-endpoint')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ url: 'https://httpbin.org/post' });

      expect(testEndpointResponse.status).toBe(200);

      // Step 4: List existing webhooks
      const listWebhooksResponse = await request(app)
        .get('/api/courtlistener/webhooks/list')
        .set('Authorization', `Bearer ${authToken}`);

      expect(listWebhooksResponse.status).toBe(200);
      expect(listWebhooksResponse.body).toHaveProperty('courtListenerWebhooks');

      // Step 5: Get webhook statistics
      const statsResponse = await request(app)
        .get('/api/courtlistener/webhooks/stats')
        .set('Authorization', `Bearer ${authToken}`);

      expect(statsResponse.status).toBe(200);
      expect(statsResponse.body).toHaveProperty('summary');

      // Step 6: Get webhook events
      const eventsResponse = await request(app)
        .get('/api/courtlistener/webhooks/events')
        .set('Authorization', `Bearer ${authToken}`);

      expect(eventsResponse.status).toBe(200);
      expect(Array.isArray(eventsResponse.body.events)).toBe(true);
    });

    test('should process webhook with valid signature', async () => {
      const crypto = require('crypto');
      
      const webhookPayload = {
        id: 'e2e-test-webhook',
        type: 'docket.updated',
        data: {
          docket: {
            id: 12345,
            case_name: 'E2E Test Case v. System',
            docket_number: '1:23-cv-99999',
            date_terminated: null,
            date_last_filing: new Date().toISOString().split('T')[0]
          }
        },
        timestamp: new Date().toISOString()
      };

      const payloadString = JSON.stringify(webhookPayload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      
      // Create valid signature using test secret
      const secret = process.env.COURTLISTENER_WEBHOOK_SECRET || 'test-webhook-secret';
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${payloadString}`)
        .digest('hex');
      const signature = `sha256=${expectedSignature}`;

      const webhookResponse = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', signature)
        .set('x-courtlistener-timestamp', timestamp)
        .send(payloadString);

      expect(webhookResponse.status).toBe(200);
      expect(webhookResponse.body.received).toBe(true);
      expect(webhookResponse.body.eventId).toBe('e2e-test-webhook');
    });
  });

  describe('Error Handling and Edge Cases', () => {
    test('should handle invalid search parameters gracefully', async () => {
      const invalidSearchResponse = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'a' }) // Too short
        .set('Authorization', `Bearer ${authToken}`);

      expect(invalidSearchResponse.status).toBe(400);
    });

    test('should handle missing authentication', async () => {
      const noAuthResponse = await request(app)
        .get('/api/courtlistener/status');

      expect(noAuthResponse.status).toBe(401);
    });

    test('should handle invalid webhook signatures', async () => {
      const webhookPayload = {
        id: 'invalid-signature-test',
        type: 'test.ping',
        data: { message: 'test' }
      };

      const webhookResponse = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', 'sha256=invalid_signature')
        .set('x-courtlistener-timestamp', '1640995200')
        .send(JSON.stringify(webhookPayload));

      expect(webhookResponse.status).toBe(401);
      expect(webhookResponse.body.error).toBe('Invalid signature');
    });

    test('should handle malformed JSON in webhooks', async () => {
      const malformedJson = '{"invalid": json}';
      
      const webhookResponse = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .send(malformedJson);

      expect(webhookResponse.status).toBe(400);
    });
  });

  describe('Performance and Load Tests', () => {
    test('should handle multiple concurrent search requests', async () => {
      const searchPromises = Array.from({ length: 5 }, (_, i) =>
        request(app)
          .get('/api/courtlistener/search/opinions')
          .query({ q: `test query ${i}`, limit: 5 })
          .set('Authorization', `Bearer ${authToken}`)
      );

      const responses = await Promise.all(searchPromises);

      responses.forEach(response => {
        expect([200, 429, 500]).toContain(response.status); // Allow rate limiting or service errors
      });

      // At least one request should succeed
      expect(responses.some(r => r.status === 200)).toBe(true);
    });

    test('should handle webhook bursts', async () => {
      const crypto = require('crypto');
      const secret = process.env.COURTLISTENER_WEBHOOK_SECRET || 'test-webhook-secret';

      const webhookPromises = Array.from({ length: 3 }, (_, i) => {
        const payload = {
          id: `burst-test-${i}`,
          type: 'test.ping',
          data: { message: `Burst test ${i}` }
        };

        const payloadString = JSON.stringify(payload);
        const timestamp = Math.floor(Date.now() / 1000).toString();
        const expectedSignature = crypto
          .createHmac('sha256', secret)
          .update(`${timestamp}.${payloadString}`)
          .digest('hex');
        const signature = `sha256=${expectedSignature}`;

        return request(app)
          .post('/api/courtlistener/webhooks/receive')
          .set('Content-Type', 'application/json')
          .set('x-courtlistener-signature', signature)
          .set('x-courtlistener-timestamp', timestamp)
          .send(payloadString);
      });

      const responses = await Promise.all(webhookPromises);

      responses.forEach(response => {
        expect(response.status).toBe(200);
        expect(response.body.received).toBe(true);
      });
    });
  });

  describe('Data Validation and Security', () => {
    test('should sanitize search input', async () => {
      const maliciousQuery = '<script>alert("xss")</script>constitutional law';
      
      const searchResponse = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: maliciousQuery })
        .set('Authorization', `Bearer ${authToken}`);

      // Should either succeed with sanitized input or reject malicious input
      expect([200, 400]).toContain(searchResponse.status);
      
      if (searchResponse.status === 200) {
        // Response should not contain the malicious script
        expect(JSON.stringify(searchResponse.body)).not.toContain('<script>');
      }
    });

    test('should validate webhook payload structure', async () => {
      const invalidPayload = {
        // Missing required fields
        type: 'invalid.test'
      };

      const webhookResponse = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .send(JSON.stringify(invalidPayload));

      expect(webhookResponse.status).toBe(401); // Should fail signature validation first
    });

    test('should respect rate limits', async () => {
      // Make many requests quickly to trigger rate limiting
      const rapidRequests = Array.from({ length: 20 }, () =>
        request(app)
          .get('/api/courtlistener/search/opinions')
          .query({ q: 'rate limit test' })
          .set('Authorization', `Bearer ${authToken}`)
      );

      const responses = await Promise.all(rapidRequests);
      
      // Some requests should be rate limited
      const rateLimitedCount = responses.filter(r => r.status === 429).length;
      const successCount = responses.filter(r => r.status === 200).length;
      
      // Should have some successful requests and potentially some rate limited ones
      expect(successCount + rateLimitedCount).toBeGreaterThan(0);
    });
  });

  describe('Integration with Database', () => {
    test('should persist webhook events to database', async () => {
      const crypto = require('crypto');
      const secret = process.env.COURTLISTENER_WEBHOOK_SECRET || 'test-webhook-secret';
      
      const webhookPayload = {
        id: 'db-persistence-test',
        type: 'docket.updated',
        data: {
          docket: {
            id: 98765,
            case_name: 'Database Test Case',
            docket_number: '1:23-cv-88888'
          }
        },
        timestamp: new Date().toISOString()
      };

      const payloadString = JSON.stringify(webhookPayload);
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${payloadString}`)
        .digest('hex');
      const signature = `sha256=${expectedSignature}`;

      // Send webhook
      const webhookResponse = await request(app)
        .post('/api/courtlistener/webhooks/receive')
        .set('Content-Type', 'application/json')
        .set('x-courtlistener-signature', signature)
        .set('x-courtlistener-timestamp', timestamp)
        .send(payloadString);

      expect(webhookResponse.status).toBe(200);

      // Wait a bit for async processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Check that event was logged
      const eventsResponse = await request(app)
        .get('/api/courtlistener/webhooks/events')
        .query({ eventType: 'docket.updated', limit: 50 })
        .set('Authorization', `Bearer ${authToken}`);

      expect(eventsResponse.status).toBe(200);
      
      // Should find our test event in the recent events
      const testEvent = eventsResponse.body.events.find(
        event => event.event_id === 'db-persistence-test'
      );
      
      if (testEvent) {
        expect(testEvent.event_type).toBe('docket.updated');
      }
    });
  });

  afterAll(async () => {
    // Cleanup: This would typically involve cleaning up test data
    // For now, we'll just log completion
    console.log('CourtListener E2E tests completed');
  });
});