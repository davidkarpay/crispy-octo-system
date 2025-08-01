const crypto = require('crypto');
const axios = require('axios');
const CourtListenerWebhookService = require('../../src/services/courtListenerWebhookService');

// Mock dependencies
jest.mock('axios');
jest.mock('../../src/models', () => ({
  sequelize: {
    models: {
      Case: {
        findOne: jest.fn(),
        findAll: jest.fn()
      },
      Task: {
        create: jest.fn()
      },
      Alert: {
        create: jest.fn()
      }
    },
    query: jest.fn()
  }
}));

const mockedAxios = axios;

describe('CourtListenerWebhookService', () => {
  let service;
  let mockSequelize;

  beforeAll(() => {
    process.env.COURTLISTENER_WEBHOOK_SECRET = 'test-secret-key';
    process.env.COURTLISTENER_API_TOKEN = 'test-api-token';
  });

  beforeEach(() => {
    // Reset the module to get a fresh instance
    jest.resetModules();
    delete require.cache[require.resolve('../../src/services/courtListenerWebhookService')];
    const CourtListenerWebhookServiceClass = require('../../src/services/courtListenerWebhookService');
    service = CourtListenerWebhookServiceClass;
    
    // Mock the apiClient
    service.apiClient = {
      post: jest.fn(),
      get: jest.fn(),
      patch: jest.fn(),
      delete: jest.fn()
    };

    mockSequelize = require('../../src/models').sequelize;
    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Webhook Signature Verification', () => {
    test('should verify valid webhook signature', () => {
      const payload = '{"test": "data"}';
      const timestamp = '1640995200';
      const secret = 'test-secret-key';
      
      const expectedSignature = crypto
        .createHmac('sha256', secret)
        .update(`${timestamp}.${payload}`)
        .digest('hex');
      
      const signature = `sha256=${expectedSignature}`;

      const result = service.verifyWebhookSignature(payload, signature, timestamp);
      expect(result).toBe(true);
    });

    test('should reject invalid webhook signature', () => {
      const payload = '{"test": "data"}';
      const timestamp = '1640995200';
      const signature = 'sha256=invalid_signature';

      const result = service.verifyWebhookSignature(payload, signature, timestamp);
      expect(result).toBe(false);
    });

    test('should handle missing webhook secret gracefully', () => {
      const originalSecret = process.env.COURTLISTENER_WEBHOOK_SECRET;
      delete process.env.COURTLISTENER_WEBHOOK_SECRET;
      
      // Recreate service without secret
      jest.resetModules();
      const CourtListenerWebhookService = require('../../src/services/courtListenerWebhookService');
      const serviceNoSecret = CourtListenerWebhookService;

      const result = serviceNoSecret.verifyWebhookSignature('payload', 'signature', 'timestamp');
      expect(result).toBe(true); // Should allow in development

      process.env.COURTLISTENER_WEBHOOK_SECRET = originalSecret;
    });

    test('should handle signature verification errors', () => {
      const consoleSpy = jest.spyOn(console, 'error').mockImplementation();
      
      const result = service.verifyWebhookSignature('payload', null, 'timestamp');
      expect(result).toBe(false);
      expect(consoleSpy).toHaveBeenCalled();
      
      consoleSpy.mockRestore();
    });
  });

  describe('Webhook Event Processing', () => {
    const mockEvent = {
      id: 'webhook-123',
      type: 'docket.updated',
      data: {
        docket: {
          id: 456,
          case_name: 'Test v. Case',
          docket_number: '1:23-cv-00001',
          date_terminated: null,
          date_last_filing: '2023-06-15'
        }
      },
      timestamp: '2023-07-31T12:00:00Z'
    };

    beforeEach(() => {
      mockSequelize.query.mockResolvedValue([[]]);
    });

    test('should process docket.updated event successfully', async () => {
      const mockCase = {
        id: 1,
        title: 'Test v. Case',
        caseNumber: '1:23-cv-00001',
        metadata: '{}',
        update: jest.fn().mockResolvedValue()
      };

      mockSequelize.models.Case.findOne.mockResolvedValue(mockCase);

      const result = await service.processWebhookEvent(mockEvent);

      expect(result.status).toBe('processed');
      expect(result.action).toBe('updated_existing_case');
      expect(mockCase.update).toHaveBeenCalled();
      expect(mockSequelize.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO webhook_events'),
        expect.any(Object)
      );
    });

    test('should handle new docket events for untracked cases', async () => {
      mockSequelize.models.Case.findOne.mockResolvedValue(null);

      const result = await service.processWebhookEvent(mockEvent);

      expect(result.status).toBe('processed');
      expect(result.action).toBe('logged_new_case');
    });

    test('should process docket.filed events', async () => {
      const filingEvent = {
        ...mockEvent,
        type: 'docket.filed',
        data: {
          docket: mockEvent.data.docket,
          docket_entry: {
            id: 789,
            entry_number: 12,
            description: 'Motion to Dismiss',
            date_filed: '2023-07-30'
          }
        }
      };

      const mockCase = {
        id: 1,
        title: 'Test v. Case',
        clientId: 100
      };

      mockSequelize.models.Case.findOne.mockResolvedValue(mockCase);
      mockSequelize.models.Task.create.mockResolvedValue({});

      const result = await service.processDocketFilingEvent(filingEvent.data);

      expect(result.status).toBe('processed');
      expect(result.action).toBe('created_filing_review_task');
      expect(mockSequelize.models.Task.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Review New Filing: Motion to Dismiss',
          caseId: 1,
          clientId: 100
        })
      );
    });

    test('should process opinion.published events', async () => {
      const opinionEvent = {
        ...mockEvent,
        type: 'opinion.published',
        data: {
          opinion: {
            id: 999,
            absolute_url: '/opinion/999/test-case/'
          },
          cluster: {
            id: 888,
            case_name: 'Test v. Case',
            court: 'ca1',
            date_filed: '2023-07-30',
            citation_string: '123 F.3d 456'
          }
        }
      };

      const mockCases = [{
        id: 1,
        title: 'Related Case',
        clientId: 200
      }];

      mockSequelize.models.Case.findAll.mockResolvedValue(mockCases);
      mockSequelize.models.Alert.create.mockResolvedValue({});

      const result = await service.processOpinionEvent(opinionEvent.data, 'opinion.published');

      expect(result.status).toBe('processed');
      expect(result.action).toBe('created_opinion_alerts');
      expect(mockSequelize.models.Alert.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'New Opinion Available',
          caseId: 1,
          clientId: 200
        })
      );
    });

    test('should handle case.terminated events', async () => {
      const terminationEvent = {
        ...mockEvent,
        type: 'case.terminated'
      };

      const mockCase = {
        id: 1,
        status: 'Active',
        metadata: '{}',
        update: jest.fn().mockResolvedValue()
      };

      mockSequelize.models.Case.findOne.mockResolvedValue(mockCase);

      const result = await service.processCaseStatusEvent(terminationEvent.data, 'case.terminated');

      expect(result.status).toBe('processed');
      expect(result.action).toBe('updated_case_status');
      expect(result.newStatus).toBe('Closed');
      expect(mockCase.update).toHaveBeenCalledWith(
        expect.objectContaining({
          status: 'Closed',
          dateTerminated: expect.any(Date)
        })
      );
    });

    test('should handle unsupported event types', async () => {
      const unsupportedEvent = {
        ...mockEvent,
        type: 'unknown.event'
      };

      const result = await service.processWebhookEvent(unsupportedEvent);

      expect(result.status).toBe('ignored');
      expect(result.reason).toBe('unsupported_event_type');
    });

    test('should handle processing errors gracefully', async () => {
      const errorEvent = { ...mockEvent };
      
      mockSequelize.models.Case.findOne.mockRejectedValue(new Error('Database error'));

      const result = await service.processWebhookEvent(errorEvent);

      expect(result.status).toBe('error');
      expect(result.error).toContain('Database error');
      expect(result.eventId).toBe('webhook-123');
    });
  });

  describe('Webhook Management', () => {
    beforeEach(() => {
      // apiClient is already mocked in the main beforeEach
    });

    test('should register webhook successfully', async () => {
      const mockResponse = {
        data: {
          id: 'webhook-456',
          url: 'https://example.com/webhook',
          events: ['docket.updated'],
          enabled: true
        }
      };

      service.apiClient.post.mockResolvedValue(mockResponse);

      const result = await service.registerWebhook('https://example.com/webhook', ['docket.updated']);

      expect(service.apiClient.post).toHaveBeenCalledWith('/webhooks/', {
        url: 'https://example.com/webhook',
        events: ['docket.updated'],
        enabled: true
      });
      expect(result).toEqual(mockResponse.data);
    });

    test('should handle webhook registration errors', async () => {
      const error = new Error('Registration failed');
      error.response = {
        data: { detail: 'Invalid URL provided' }
      };

      service.apiClient.post.mockRejectedValue(error);

      await expect(service.registerWebhook('invalid-url'))
        .rejects.toThrow('Failed to register webhook: Invalid URL provided');
    });

    test('should list webhooks successfully', async () => {
      const mockResponse = {
        data: {
          results: [
            { id: 'webhook-1', url: 'https://example1.com', enabled: true },
            { id: 'webhook-2', url: 'https://example2.com', enabled: false }
          ]
        }
      };

      service.apiClient.get.mockResolvedValue(mockResponse);

      const result = await service.listWebhooks();

      expect(service.apiClient.get).toHaveBeenCalledWith('/webhooks/');
      expect(result).toEqual(mockResponse.data);
    });

    test('should update webhook successfully', async () => {
      const mockResponse = {
        data: {
          id: 'webhook-456',
          events: ['docket.updated', 'opinion.published'],
          enabled: true
        }
      };

      service.apiClient.patch.mockResolvedValue(mockResponse);

      const updates = { events: ['docket.updated', 'opinion.published'] };
      const result = await service.updateWebhook('webhook-456', updates);

      expect(service.apiClient.patch).toHaveBeenCalledWith('/webhooks/webhook-456/', updates);
      expect(result).toEqual(mockResponse.data);
    });

    test('should delete webhook successfully', async () => {
      service.apiClient.delete.mockResolvedValue({});

      const result = await service.deleteWebhook('webhook-456');

      expect(service.apiClient.delete).toHaveBeenCalledWith('/webhooks/webhook-456/');
      expect(result).toEqual({ success: true });
    });

    test('should require API token for webhook operations', async () => {
      const originalToken = process.env.COURTLISTENER_API_TOKEN;
      delete process.env.COURTLISTENER_API_TOKEN;

      jest.resetModules();
      const CourtListenerWebhookService = require('../../src/services/courtListenerWebhookService');
      const serviceNoToken = CourtListenerWebhookService;

      await expect(serviceNoToken.registerWebhook('https://example.com'))
        .rejects.toThrow('CourtListener API token required for webhook registration');

      process.env.COURTLISTENER_API_TOKEN = originalToken;
    });
  });

  describe('Webhook Endpoint Testing', () => {
    test('should test webhook endpoint connectivity successfully', async () => {
      const mockResponse = { status: 200 };
      mockedAxios.post.mockResolvedValue(mockResponse);

      const result = await service.testWebhookEndpoint('https://example.com/webhook');

      expect(mockedAxios.post).toHaveBeenCalledWith(
        'https://example.com/webhook',
        expect.objectContaining({
          type: 'test.ping',
          data: { message: 'Test webhook from 2d Chair' }
        }),
        expect.objectContaining({
          headers: { 'Content-Type': 'application/json' },
          timeout: 10000
        })
      );

      expect(result).toEqual({
        success: true,
        status: 200,
        message: 'Webhook endpoint is reachable'
      });
    });

    test('should handle webhook endpoint test failures', async () => {
      const error = new Error('Connection refused');
      mockedAxios.post.mockRejectedValue(error);

      const result = await service.testWebhookEndpoint('https://unreachable.com/webhook');

      expect(result).toEqual({
        success: false,
        error: 'Connection refused',
        message: 'Webhook endpoint test failed'
      });
    });
  });

  describe('Helper Methods', () => {
    test('should create filing review task correctly', async () => {
      const mockCase = {
        id: 1,
        title: 'Test Case',
        caseNumber: '1:23-cv-00001',
        clientId: 100
      };

      const mockDocketEntry = {
        id: 789,
        entry_number: 15,
        description: 'Motion for Summary Judgment',
        date_filed: '2023-07-30'
      };

      mockSequelize.models.Task.create.mockResolvedValue({});

      await service.createFilingReviewTask(mockCase, mockDocketEntry);

      expect(mockSequelize.models.Task.create).toHaveBeenCalledWith({
        title: 'Review New Filing: Motion for Summary Judgment',
        description: expect.stringContaining('Entry #15'),
        caseId: 1,
        clientId: 100,
        priority: 'Medium',
        status: 'To Do',
        dueDate: expect.any(Date),
        metadata: JSON.stringify({
          source: 'courtlistener_webhook',
          docketEntryId: 789,
          entryNumber: 15,
          filingDate: '2023-07-30'
        })
      });
    });

    test('should create opinion alert correctly', async () => {
      const mockCase = {
        id: 1,
        title: 'Test Case',
        clientId: 100
      };

      const mockOpinion = { id: 999 };
      const mockCluster = {
        id: 888,
        case_name: 'Related v. Case',
        court: 'ca1',
        date_filed: '2023-07-30',
        citation_string: '123 F.3d 456'
      };

      mockSequelize.models.Alert.create.mockResolvedValue({});

      await service.createOpinionAlert(mockCase, mockOpinion, mockCluster, 'opinion.published');

      expect(mockSequelize.models.Alert.create).toHaveBeenCalledWith({
        title: 'New Opinion Available',
        message: expect.stringContaining('Related v. Case'),
        type: 'opinion_update',
        caseId: 1,
        clientId: 100,
        metadata: JSON.stringify({
          source: 'courtlistener_webhook',
          opinionId: 999,
          clusterId: 888,
          court: 'ca1',
          dateDecision: '2023-07-30',
          citation: '123 F.3d 456'
        })
      });
    });

    test('should log webhook events to database', async () => {
      const mockEvent = {
        id: 'test-123',
        type: 'test.event',
        data: { test: 'data' }
      };

      mockSequelize.query.mockResolvedValue([[]]);

      await service.logWebhookEvent(mockEvent);

      expect(mockSequelize.query).toHaveBeenCalledWith(
        expect.stringContaining('CREATE TABLE IF NOT EXISTS webhook_events'),
        undefined
      );

      expect(mockSequelize.query).toHaveBeenCalledWith(
        expect.stringContaining('INSERT INTO webhook_events'),
        {
          replacements: ['test-123', 'test.event', JSON.stringify(mockEvent)]
        }
      );
    });

    test('should map docket status to local status correctly', () => {
      expect(service.mapDocketStatusToLocal(null)).toBe('Active');
      expect(service.mapDocketStatusToLocal('2023-07-30')).toBe('Closed');
    });
  });

  describe('Notification Methods', () => {
    test('should log notifications correctly', () => {
      const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

      const mockCase = { title: 'Test Case' };
      const mockEntry = { entry_number: 15 };

      service.notifyUsersOfNewFiling(mockCase, mockEntry);

      expect(consoleSpy).toHaveBeenCalledWith(
        'New filing notification: Test Case - Entry #15'
      );

      consoleSpy.mockRestore();
    });
  });
});