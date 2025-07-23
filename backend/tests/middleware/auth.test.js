const jwt = require('jsonwebtoken');
const { authenticateToken, requireRole } = require('../../src/middleware/auth');
const { DatabaseTestUtils, sequelize } = require('../setup/database');

describe('Authentication Middleware', () => {
  let testUser;

  beforeAll(async () => {
    await DatabaseTestUtils.setupTestDatabase();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  beforeEach(async () => {
    await DatabaseTestUtils.cleanDatabase();
    testUser = await DatabaseTestUtils.createTestUser();
  });

  describe('authenticateToken', () => {
    let req, res, next;

    beforeEach(() => {
      req = {
        headers: {}
      };
      res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };
      next = jest.fn();
    });

    test('should authenticate valid token', async () => {
      const token = jwt.sign(
        { userId: testUser.id, email: testUser.email },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '1h' }
      );

      req.headers.authorization = `Bearer ${token}`;

      await authenticateToken(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(req.user).toBeDefined();
      expect(req.user.id).toBe(testUser.id);
      expect(req.user.email).toBe(testUser.email);
    });

    test('should reject request without authorization header', async () => {
      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Access token required' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should reject request without Bearer token', async () => {
      req.headers.authorization = 'InvalidFormat token';

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Access token required' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should reject invalid token', async () => {
      req.headers.authorization = 'Bearer invalid-token';

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid or expired token' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should reject expired token', async () => {
      const expiredToken = jwt.sign(
        { userId: testUser.id, email: testUser.email },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '-1h' }
      );

      req.headers.authorization = `Bearer ${expiredToken}`;

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid or expired token' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should reject token for non-existent user', async () => {
      const token = jwt.sign(
        { userId: 99999, email: 'nonexistent@example.com' },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '1h' }
      );

      req.headers.authorization = `Bearer ${token}`;

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(401);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid token' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should handle database errors gracefully', async () => {
      // Close the database connection to simulate error
      await sequelize.close();

      const token = jwt.sign(
        { userId: testUser.id, email: testUser.email },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '1h' }
      );

      req.headers.authorization = `Bearer ${token}`;

      await authenticateToken(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Invalid or expired token' });
      expect(next).not.toHaveBeenCalled();

      // Reconnect for cleanup
      await sequelize.authenticate();
    });
  });

  describe('requireRole', () => {
    let req, res, next;

    beforeEach(() => {
      req = {
        user: {
          id: testUser.id,
          role: 'attorney'
        }
      };
      res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };
      next = jest.fn();
    });

    test('should allow access for authorized role', () => {
      const middleware = requireRole(['attorney', 'admin']);
      
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    test('should allow access for admin role', () => {
      req.user.role = 'admin';
      const middleware = requireRole(['admin']);
      
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
      expect(res.status).not.toHaveBeenCalled();
    });

    test('should deny access for unauthorized role', () => {
      req.user.role = 'paralegal';
      const middleware = requireRole(['admin']);
      
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Insufficient permissions' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should handle multiple allowed roles', () => {
      const middleware = requireRole(['attorney', 'admin', 'supervisor']);
      
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    test('should handle single role requirement', () => {
      const middleware = requireRole(['attorney']);
      
      middleware(req, res, next);

      expect(next).toHaveBeenCalled();
    });

    test('should deny access when user has no role', () => {
      req.user.role = undefined;
      const middleware = requireRole(['attorney']);
      
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Insufficient permissions' });
      expect(next).not.toHaveBeenCalled();
    });

    test('should deny access with empty roles array', () => {
      const middleware = requireRole([]);
      
      middleware(req, res, next);

      expect(res.status).toHaveBeenCalledWith(403);
      expect(res.json).toHaveBeenCalledWith({ error: 'Insufficient permissions' });
      expect(next).not.toHaveBeenCalled();
    });
  });

  describe('Integration with Express routes', () => {
    test('should work correctly in middleware chain', async () => {
      const token = jwt.sign(
        { userId: testUser.id, email: testUser.email },
        process.env.JWT_SECRET || 'test-secret',
        { expiresIn: '1h' }
      );

      const req = {
        headers: {
          authorization: `Bearer ${token}`
        }
      };

      const res = {
        status: jest.fn().mockReturnThis(),
        json: jest.fn().mockReturnThis()
      };

      let nextCallCount = 0;
      const next = () => {
        nextCallCount++;
      };

      // Simulate middleware chain: auth -> role check -> route handler
      await authenticateToken(req, res, next);
      
      expect(nextCallCount).toBe(1);
      expect(req.user).toBeDefined();

      // Now test role middleware
      const roleMiddleware = requireRole(['attorney']);
      roleMiddleware(req, res, next);

      expect(nextCallCount).toBe(2);
      expect(res.status).not.toHaveBeenCalled();
    });
  });
});