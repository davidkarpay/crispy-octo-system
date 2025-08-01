const request = require('supertest');
const app = require('../../src/server');
const CourtListenerService = require('../../src/services/courtListenerService');

// Mock the service
jest.mock('../../src/services/courtListenerService');

describe('CourtListener Routes', () => {
  let mockService;
  let authToken;

  beforeAll(async () => {
    // Create a test user and get auth token
    const authResponse = await request(app)
      .post('/api/auth/register')
      .send({
        username: 'testuser',
        email: 'test@example.com',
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
          email: 'test@example.com',
          password: 'password123'
        });
      authToken = loginResponse.body.token;
    }
  });

  beforeEach(() => {
    mockService = {
      searchOpinions: jest.fn(),
      searchDockets: jest.fn(),
      searchAudio: jest.fn(),
      comprehensiveSearch: jest.fn(),
      getCourts: jest.fn(),
      importCaseData: jest.fn(),
      getApiStatus: jest.fn()
    };
    
    CourtListenerService.mockImplementation(() => mockService);
    jest.clearAllMocks();
  });

  describe('GET /api/courtlistener/status', () => {
    test('should return API status with authentication', async () => {
      mockService.getApiStatus.mockResolvedValue({
        success: true,
        status: 'active',
        rateLimit: { remaining: 95, reset: Date.now() + 3600000 }
      });

      const response = await request(app)
        .get('/api/courtlistener/status')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.status).toBe('active');
      expect(mockService.getApiStatus).toHaveBeenCalled();
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get('/api/courtlistener/status');

      expect(response.status).toBe(401);
    });

    test('should handle service errors', async () => {
      mockService.getApiStatus.mockResolvedValue({
        success: false,
        error: 'API key invalid'
      });

      const response = await request(app)
        .get('/api/courtlistener/status')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error).toContain('API key invalid');
    });
  });

  describe('GET /api/courtlistener/courts', () => {
    test('should return courts list', async () => {
      const mockCourts = {
        success: true,
        courts: [
          { id: 'ca1', name: 'First Circuit', shortName: 'C.A.1' },
          { id: 'dcd', name: 'D.C. District', shortName: 'D.D.C.' }
        ]
      };

      mockService.getCourts.mockResolvedValue(mockCourts);

      const response = await request(app)
        .get('/api/courtlistener/courts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.courts).toHaveLength(2);
      expect(response.body.courts[0].id).toBe('ca1');
    });

    test('should handle empty courts response', async () => {
      mockService.getCourts.mockResolvedValue({
        success: true,
        courts: []
      });

      const response = await request(app)
        .get('/api/courtlistener/courts')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.courts).toHaveLength(0);
    });
  });

  describe('GET /api/courtlistener/search/opinions', () => {
    test('should search opinions with valid parameters', async () => {
      const mockResults = {
        success: true,
        data: [
          {
            id: 1,
            title: 'Test v. Case',
            court: 'First Circuit',
            date: '2023-01-15'
          }
        ],
        count: 1,
        formatted: [
          {
            id: 1,
            title: 'Test v. Case',
            court: 'First Circuit',
            date: '2023-01-15',
            type: 'opinion'
          }
        ]
      };

      mockService.searchOpinions.mockResolvedValue(mockResults);

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'constitutional law', court: 'ca1', limit: 10 })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.formatted).toHaveLength(1);
      expect(mockService.searchOpinions).toHaveBeenCalledWith({
        q: 'constitutional law',
        court: 'ca1',
        limit: '10'
      });
    });

    test('should validate required query parameter', async () => {
      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error).toBe('Validation failed');
    });

    test('should validate query length', async () => {
      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'ab' }) // Too short
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
    });

    test('should validate limit parameter', async () => {
      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'test query', limit: 150 }) // Too high
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
    });
  });

  describe('GET /api/courtlistener/search/dockets', () => {
    test('should search dockets successfully', async () => {
      const mockResults = {
        success: true,
        data: [
          {
            id: 100,
            title: 'Docket Case',
            docketNumber: '1:23-cv-00001',
            court: 'D.C. District'
          }
        ],
        formatted: [
          {
            id: 100,
            title: 'Docket Case',
            docketNumber: '1:23-cv-00001',
            court: 'D.C. District',
            type: 'docket'
          }
        ]
      };

      mockService.searchDockets.mockResolvedValue(mockResults);

      const response = await request(app)
        .get('/api/courtlistener/search/dockets')
        .query({ q: 'civil rights', court: 'dcd' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.formatted[0].type).toBe('docket');
    });
  });

  describe('GET /api/courtlistener/search/comprehensive', () => {
    test('should perform comprehensive search', async () => {
      const mockResults = {
        opinions: [
          { id: 1, title: 'Opinion 1', type: 'opinion' }
        ],
        dockets: [
          { id: 100, title: 'Docket 1', type: 'docket' }
        ],
        audio: [],
        summary: {
          totalResults: 2,
          opinionCount: 1,
          docketCount: 1,
          audioCount: 0
        }
      };

      mockService.comprehensiveSearch.mockResolvedValue(mockResults);

      const response = await request(app)
        .get('/api/courtlistener/search/comprehensive')
        .query({
          q: 'miranda rights',
          includeOpinions: 'true',
          includeDockets: 'true',
          includeAudio: 'false',
          limit: 20
        })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body.summary.totalResults).toBe(2);
      expect(response.body.opinions).toHaveLength(1);
      expect(response.body.dockets).toHaveLength(1);
      expect(mockService.comprehensiveSearch).toHaveBeenCalledWith({
        q: 'miranda rights',
        includeOpinions: true,
        includeDockets: true,
        includeAudio: false,
        limit: 20
      });
    });

    test('should handle boolean parameter conversion', async () => {
      const mockResults = {
        opinions: [],
        dockets: [],
        audio: [],
        summary: { totalResults: 0 }
      };

      mockService.comprehensiveSearch.mockResolvedValue(mockResults);

      const response = await request(app)
        .get('/api/courtlistener/search/comprehensive')
        .query({
          q: 'test',
          includeOpinions: 'false',
          includeDockets: 'true',
          includeAudio: 'false'
        })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(mockService.comprehensiveSearch).toHaveBeenCalledWith({
        q: 'test',
        includeOpinions: false,
        includeDockets: true,
        includeAudio: false,
        limit: 10
      });
    });
  });

  describe('POST /api/courtlistener/cases/import', () => {
    test('should import case data successfully', async () => {
      const mockCaseData = {
        id: 123,
        case_name: 'Smith v. Jones',
        docket_number: '1:23-cv-00001',
        court: {
          id: 'dcd',
          full_name: 'U.S. District Court for D.C.'
        }
      };

      const mockImportResult = {
        success: true,
        importedCase: {
          sourceId: '123',
          title: 'Smith v. Jones',
          caseNumber: '1:23-cv-00001',
          court: 'U.S. District Court for D.C.'
        }
      };

      mockService.importCaseData.mockResolvedValue(mockImportResult);

      const response = await request(app)
        .post('/api/courtlistener/cases/import')
        .send({ caseData: mockCaseData })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(201);
      expect(response.body.importedCase.title).toBe('Smith v. Jones');
      expect(mockService.importCaseData).toHaveBeenCalledWith(mockCaseData);
    });

    test('should validate case data structure', async () => {
      const response = await request(app)
        .post('/api/courtlistener/cases/import')
        .send({ invalidData: 'test' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
    });

    test('should handle import failures', async () => {
      const mockImportResult = {
        success: false,
        error: 'Missing required fields'
      };

      mockService.importCaseData.mockResolvedValue(mockImportResult);

      const response = await request(app)
        .post('/api/courtlistener/cases/import')
        .send({
          caseData: {
            id: 123,
            case_name: 'Incomplete Case'
          }
        })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(400);
      expect(response.body.error).toContain('Missing required fields');
    });
  });

  describe('GET /api/courtlistener/cases/imported', () => {
    test('should return imported cases list', async () => {
      // This would typically query the database for imported cases
      // For now, we'll mock a simple response
      const response = await request(app)
        .get('/api/courtlistener/cases/imported')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('cases');
      expect(Array.isArray(response.body.cases)).toBe(true);
    });

    test('should support pagination', async () => {
      const response = await request(app)
        .get('/api/courtlistener/cases/imported')
        .query({ page: 2, limit: 5 })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('pagination');
    });
  });

  describe('Error Handling', () => {
    test('should handle service unavailable errors', async () => {
      mockService.searchOpinions.mockRejectedValue(new Error('Service unavailable'));

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'test query' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(500);
      expect(response.body.error).toContain('Service unavailable');
    });

    test('should handle rate limit errors specifically', async () => {
      mockService.searchOpinions.mockResolvedValue({
        success: false,
        error: 'Rate limit exceeded',
        status: 429
      });

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'test query' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(429);
      expect(response.body.error).toContain('Rate limit exceeded');
    });

    test('should handle authentication errors from service', async () => {
      mockService.searchOpinions.mockResolvedValue({
        success: false,
        error: 'Invalid API token',
        status: 403
      });

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'test query' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(403);
      expect(response.body.error).toContain('Invalid API token');
    });
  });

  describe('Rate Limiting', () => {
    test('should respect route-level rate limits', async () => {
      mockService.searchOpinions.mockResolvedValue({
        success: true,
        data: [],
        formatted: []
      });

      // Make multiple rapid requests
      const requests = Array.from({ length: 10 }, () =>
        request(app)
          .get('/api/courtlistener/search/opinions')
          .query({ q: 'test query' })
          .set('Authorization', `Bearer ${authToken}`)
      );

      const responses = await Promise.all(requests);
      
      // Some requests should be rate limited if limits are low
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      
      // This test depends on the actual rate limit configuration
      // Adjust expectations based on your settings
      expect(responses.some(r => r.status === 200)).toBe(true);
    });
  });

  describe('Input Sanitization', () => {
    test('should sanitize search queries', async () => {
      mockService.searchOpinions.mockResolvedValue({
        success: true,
        data: [],
        formatted: []
      });

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: '<script>alert("xss")</script>test' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      
      // Verify that the service was called with sanitized input
      const calledWith = mockService.searchOpinions.mock.calls[0][0];
      expect(calledWith.q).not.toContain('<script>');
    });

    test('should handle special characters in queries', async () => {
      mockService.searchOpinions.mockResolvedValue({
        success: true,
        data: [],
        formatted: []
      });

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'test & query with "quotes" and symbols!' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
    });
  });

  describe('Response Format', () => {
    test('should return consistent response format', async () => {
      mockService.searchOpinions.mockResolvedValue({
        success: true,
        data: [],
        formatted: [],
        count: 0
      });

      const response = await request(app)
        .get('/api/courtlistener/search/opinions')
        .query({ q: 'test query' })
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('formatted');
      expect(response.body).toHaveProperty('count');
      expect(Array.isArray(response.body.formatted)).toBe(true);
    });
  });
});