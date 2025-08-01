const axios = require('axios');
const CourtListenerService = require('../../src/services/courtListenerService');

// Mock axios
jest.mock('axios');
const mockedAxios = axios;

describe('CourtListenerService', () => {
  let service;

  beforeAll(() => {
    // Set test environment variables
    process.env.COURTLISTENER_API_TOKEN = 'test-token-123';
    process.env.NODE_ENV = 'test';
  });

  beforeEach(() => {
    // Reset the module to get a fresh instance
    jest.resetModules();
    delete require.cache[require.resolve('../../src/services/courtListenerService')];
    service = require('../../src/services/courtListenerService');
    jest.clearAllMocks();
    
    // Reset rate limiter for each test
    service.requestQueue = [];
    service.lastRequestTime = 0;
  });

  afterEach(() => {
    jest.resetAllMocks();
  });

  describe('Constructor', () => {
    test('should initialize with correct configuration', () => {
      expect(service.baseURL).toBe('https://www.courtlistener.com/api/rest/v3');
      expect(service.apiToken).toBe('test-token-123');
      expect(service.requestsPerSecond).toBe(5);
    });

    test('should create axios client with correct headers', () => {
      expect(service.apiClient.defaults.baseURL).toBe('https://www.courtlistener.com/api/rest/v3');
      expect(service.apiClient.defaults.headers['Authorization']).toBe('Token test-token-123');
    });
  });

  describe('Rate Limiting', () => {
    test('should enforce rate limiting between requests', async () => {
      const mockResponse = { data: { results: [] } };
      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockResolvedValue(mockResponse)
      });

      const startTime = Date.now();
      
      // Make multiple requests
      const promises = [
        service.searchOpinions({ q: 'test1' }),
        service.searchOpinions({ q: 'test2' }),
        service.searchOpinions({ q: 'test3' })
      ];

      await Promise.all(promises);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // Should take at least 400ms (200ms * 2 delays for 3 requests)
      expect(duration).toBeGreaterThan(300);
    });

    test('should not delay first request', async () => {
      const mockResponse = { data: { results: [] } };
      mockedAxios.create.mockReturnValue({
        get: jest.fn().mockResolvedValue(mockResponse)
      });

      const startTime = Date.now();
      await service.searchOpinions({ q: 'test' });
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      // First request should be immediate (less than 100ms including processing)
      expect(duration).toBeLessThan(100);
    });
  });

  describe('Search Methods', () => {
    const mockOpinionResponse = {
      data: {
        count: 2,
        results: [
          {
            id: 1,
            resource_uri: '/api/rest/v3/opinions/1/',
            absolute_url: '/opinion/1/test-case/',
            cluster: {
              id: 10,
              case_name: 'Test v. Case',
              date_filed: '2023-01-15',
              court: {
                id: 'ca1',
                full_name: 'United States Court of Appeals for the First Circuit'
              }
            },
            download_url: 'https://example.com/opinion.pdf',
            plain_text: 'This is the opinion text...'
          },
          {
            id: 2,
            resource_uri: '/api/rest/v3/opinions/2/',
            absolute_url: '/opinion/2/another-case/',
            cluster: {
              id: 11,
              case_name: 'Another v. Test',
              date_filed: '2023-02-20',
              court: {
                id: 'ca2',
                full_name: 'United States Court of Appeals for the Second Circuit'
              }
            },
            download_url: 'https://example.com/opinion2.pdf',
            plain_text: 'Another opinion text...'
          }
        ]
      }
    };

    const mockDocketResponse = {
      data: {
        count: 1,
        results: [
          {
            id: 100,
            resource_uri: '/api/rest/v3/dockets/100/',
            case_name: 'Docket Test Case',
            docket_number: '1:23-cv-00001',
            court: {
              id: 'dcd',
              full_name: 'United States District Court for the District of Columbia'
            },
            date_created: '2023-01-01',
            date_last_filing: '2023-06-15'
          }
        ]
      }
    };

    beforeEach(() => {
      mockedAxios.create.mockReturnValue({
        get: jest.fn()
          .mockImplementationOnce(() => Promise.resolve(mockOpinionResponse))
          .mockImplementationOnce(() => Promise.resolve(mockDocketResponse))
          .mockImplementationOnce(() => Promise.resolve({ data: { count: 0, results: [] } }))
      });
    });

    test('searchOpinions should return formatted results', async () => {
      const apiClient = { get: jest.fn().mockResolvedValue(mockOpinionResponse) };
      service.apiClient = apiClient;

      const result = await service.searchOpinions({ q: 'test case' });

      expect(apiClient.get).toHaveBeenCalledWith('/opinions/', {
        params: { q: 'test case' }
      });

      expect(result).toEqual({
        success: true,
        data: mockOpinionResponse.data.results,
        count: 2,
        formatted: [
          {
            id: 1,
            title: 'Test v. Case',
            court: 'United States Court of Appeals for the First Circuit',
            date: '2023-01-15',
            url: 'https://www.courtlistener.com/opinion/1/test-case/',
            downloadUrl: 'https://example.com/opinion.pdf',
            snippet: 'This is the opinion text...',
            type: 'opinion'
          },
          {
            id: 2,
            title: 'Another v. Test',
            court: 'United States Court of Appeals for the Second Circuit',
            date: '2023-02-20',
            url: 'https://www.courtlistener.com/opinion/2/another-case/',
            downloadUrl: 'https://example.com/opinion2.pdf',
            snippet: 'Another opinion text...',
            type: 'opinion'
          }
        ]
      });
    });

    test('searchDockets should return formatted results', async () => {
      const apiClient = { get: jest.fn().mockResolvedValue(mockDocketResponse) };
      service.apiClient = apiClient;

      const result = await service.searchDockets({ q: 'test docket', court: 'dcd' });

      expect(apiClient.get).toHaveBeenCalledWith('/dockets/', {
        params: { q: 'test docket', court: 'dcd' }
      });

      expect(result).toEqual({
        success: true,
        data: mockDocketResponse.data.results,
        count: 1,
        formatted: [
          {
            id: 100,
            title: 'Docket Test Case',
            docketNumber: '1:23-cv-00001',
            court: 'United States District Court for the District of Columbia',
            dateCreated: '2023-01-01',
            lastFiling: '2023-06-15',
            url: 'https://www.courtlistener.com/docket/100/',
            type: 'docket'
          }
        ]
      });
    });

    test('comprehensiveSearch should combine all search types', async () => {
      const apiClient = {
        get: jest.fn()
          .mockResolvedValueOnce(mockOpinionResponse)
          .mockResolvedValueOnce(mockDocketResponse)
          .mockResolvedValueOnce({ data: { count: 0, results: [] } })
      };
      service.apiClient = apiClient;

      const result = await service.comprehensiveSearch({
        q: 'test',
        includeOpinions: true,
        includeDockets: true,
        includeAudio: true
      });

      expect(apiClient.get).toHaveBeenCalledTimes(3);
      expect(result.opinions).toHaveLength(2);
      expect(result.dockets).toHaveLength(1);
      expect(result.audio).toHaveLength(0);
      expect(result.summary.totalResults).toBe(3);
    });
  });

  describe('Error Handling', () => {
    test('should handle API errors gracefully', async () => {
      const error = new Error('API Error');
      error.response = {
        status: 403,
        data: { detail: 'Authentication credentials were not provided.' }
      };

      const apiClient = { get: jest.fn().mockRejectedValue(error) };
      service.apiClient = apiClient;

      const result = await service.searchOpinions({ q: 'test' });

      expect(result).toEqual({
        success: false,
        error: 'Authentication credentials were not provided.',
        status: 403
      });
    });

    test('should handle network errors', async () => {
      const error = new Error('Network Error');
      const apiClient = { get: jest.fn().mockRejectedValue(error) };
      service.apiClient = apiClient;

      const result = await service.searchOpinions({ q: 'test' });

      expect(result).toEqual({
        success: false,
        error: 'Network Error'
      });
    });

    test('should handle rate limit errors', async () => {
      const error = new Error('Rate Limited');
      error.response = {
        status: 429,
        data: { detail: 'Request was throttled. Expected available in 60 seconds.' }
      };

      const apiClient = { get: jest.fn().mockRejectedValue(error) };
      service.apiClient = apiClient;

      const result = await service.searchOpinions({ q: 'test' });

      expect(result).toEqual({
        success: false,
        error: 'Request was throttled. Expected available in 60 seconds.',
        status: 429
      });
    });
  });

  describe('Data Import', () => {
    test('importCaseData should format and validate case data', async () => {
      const mockCase = {
        id: 1,
        resource_uri: '/api/rest/v3/dockets/1/',
        case_name: 'Smith v. Jones',
        docket_number: '1:23-cv-00001',
        court: {
          id: 'dcd',
          full_name: 'U.S. District Court for D.C.'
        },
        date_created: '2023-01-01',
        date_last_filing: '2023-06-15'
      };

      const result = await service.importCaseData(mockCase);

      expect(result).toEqual({
        success: true,
        importedCase: {
          sourceId: '1',
          source: 'courtlistener',
          title: 'Smith v. Jones',
          caseNumber: '1:23-cv-00001',
          court: 'U.S. District Court for D.C.',
          dateCreated: '2023-01-01',
          lastFiling: '2023-06-15',
          status: 'Active',
          metadata: JSON.stringify({
            courtListenerId: 1,
            resourceUri: '/api/rest/v3/dockets/1/',
            courtId: 'dcd',
            importDate: expect.any(String)
          })
        }
      });
    });

    test('importCaseData should handle missing required fields', async () => {
      const invalidCase = {
        id: 1
        // Missing required fields
      };

      const result = await service.importCaseData(invalidCase);

      expect(result.success).toBe(false);
      expect(result.error).toContain('Missing required fields');
    });
  });

  describe('Court Information', () => {
    test('getCourts should return formatted court list', async () => {
      const mockCourtsResponse = {
        data: {
          results: [
            {
              id: 'ca1',
              full_name: 'United States Court of Appeals for the First Circuit',
              short_name: 'C.A.1',
              jurisdiction: 'F'
            },
            {
              id: 'dcd',
              full_name: 'United States District Court for the District of Columbia',
              short_name: 'D.D.C.',
              jurisdiction: 'FD'
            }
          ]
        }
      };

      const apiClient = { get: jest.fn().mockResolvedValue(mockCourtsResponse) };
      service.apiClient = apiClient;

      const result = await service.getCourts();

      expect(result).toEqual({
        success: true,
        courts: [
          {
            id: 'ca1',
            name: 'United States Court of Appeals for the First Circuit',
            shortName: 'C.A.1',
            jurisdiction: 'F'
          },
          {
            id: 'dcd',
            name: 'United States District Court for the District of Columbia',
            shortName: 'D.D.C.',
            jurisdiction: 'FD'
          }
        ]
      });
    });
  });

  describe('Utility Methods', () => {
    test('formatOpinionResult should format opinion data correctly', () => {
      const opinion = {
        id: 1,
        cluster: {
          case_name: 'Test Case',
          date_filed: '2023-01-15',
          court: { full_name: 'Test Court' }
        },
        absolute_url: '/opinion/1/test/',
        download_url: 'https://example.com/test.pdf',
        plain_text: 'Opinion text content...'
      };

      const result = service.formatOpinionResult(opinion);

      expect(result).toEqual({
        id: 1,
        title: 'Test Case',
        court: 'Test Court',
        date: '2023-01-15',
        url: 'https://www.courtlistener.com/opinion/1/test/',
        downloadUrl: 'https://example.com/test.pdf',
        snippet: 'Opinion text content...',
        type: 'opinion'
      });
    });

    test('formatDocketResult should format docket data correctly', () => {
      const docket = {
        id: 100,
        case_name: 'Docket Case',
        docket_number: '1:23-cv-00001',
        court: { full_name: 'Test Court' },
        date_created: '2023-01-01',
        date_last_filing: '2023-06-15'
      };

      const result = service.formatDocketResult(docket);

      expect(result).toEqual({
        id: 100,
        title: 'Docket Case',
        docketNumber: '1:23-cv-00001',
        court: 'Test Court',
        dateCreated: '2023-01-01',
        lastFiling: '2023-06-15',
        url: 'https://www.courtlistener.com/docket/100/',
        type: 'docket'
      });
    });

    test('validateCaseData should identify missing required fields', () => {
      const invalidCase = {
        id: 1
        // Missing case_name, court, etc.
      };

      const result = service.validateCaseData(invalidCase);

      expect(result.isValid).toBe(false);
      expect(result.missingFields).toContain('case_name');
      expect(result.missingFields).toContain('court');
    });

    test('validateCaseData should pass valid case data', () => {
      const validCase = {
        id: 1,
        case_name: 'Valid Case',
        court: { full_name: 'Valid Court' },
        docket_number: '1:23-cv-00001'
      };

      const result = service.validateCaseData(validCase);

      expect(result.isValid).toBe(true);
      expect(result.missingFields).toHaveLength(0);
    });
  });

  describe('Integration Tests', () => {
    test('should handle full search workflow', async () => {
      const apiClient = {
        get: jest.fn()
          .mockResolvedValueOnce(mockOpinionResponse)
          .mockResolvedValueOnce(mockDocketResponse)
          .mockResolvedValueOnce({ data: { count: 0, results: [] } })
      };
      service.apiClient = apiClient;

      const searchParams = {
        q: 'constitutional law',
        court: 'ca1',
        includeOpinions: true,
        includeDockets: true,
        includeAudio: false,
        limit: 20
      };

      const result = await service.comprehensiveSearch(searchParams);

      expect(result.summary.totalResults).toBeGreaterThan(0);
      expect(result.opinions.length + result.dockets.length + result.audio.length)
        .toBe(result.summary.totalResults);
    });
  });
});