// Jest setup file for backend tests
require('dotenv').config({ path: '.env.test' });

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-jwt-secret-key-for-testing-only';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://test:test@localhost:5432/casemanagement_test';

// Increase timeout for database operations
jest.setTimeout(30000);

// Mock external services
jest.mock('fs', () => ({
  ...jest.requireActual('fs'),
  promises: {
    ...jest.requireActual('fs').promises,
    unlink: jest.fn().mockResolvedValue(undefined)
  }
}));

// Mock file upload middleware
jest.mock('multer', () => {
  const mockMulter = () => ({
    single: () => (req, res, next) => {
      req.file = {
        originalname: 'test-file.pdf',
        path: '/tmp/test-file.pdf',
        size: 1024,
        mimetype: 'application/pdf'
      };
      next();
    }
  });
  
  mockMulter.diskStorage = jest.fn(() => ({}));
  
  return mockMulter;
});

// Console suppression for cleaner test output
const originalConsoleError = console.error;
const originalConsoleWarn = console.warn;

beforeAll(() => {
  console.error = (...args) => {
    if (args[0]?.includes?.('SequelizeConnectionError') || 
        args[0]?.includes?.('connection')) {
      return;
    }
    originalConsoleError(...args);
  };
  
  console.warn = (...args) => {
    if (args[0]?.includes?.('deprecated')) {
      return;
    }
    originalConsoleWarn(...args);
  };
});

afterAll(() => {
  console.error = originalConsoleError;
  console.warn = originalConsoleWarn;
});

// Global test utilities
global.testUtils = {
  generateJWT: (payload, expiresIn = '1h') => {
    const jwt = require('jsonwebtoken');
    return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
  },
  
  sleep: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
  
  expectValidationError: (response, field) => {
    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ 
          msg: expect.stringContaining(field) 
        })
      ])
    );
  }
};