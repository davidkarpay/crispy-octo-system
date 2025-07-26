const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/server');
const { DatabaseTestUtils, sequelize } = require('../setup/database');

describe('Cases Routes', () => {
  let testUser, authToken, testClient, testCase;

  beforeAll(async () => {
    await DatabaseTestUtils.setupTestDatabase();
  });

  afterAll(async () => {
    await sequelize.close();
  });

  beforeEach(async () => {
    await DatabaseTestUtils.cleanDatabase();
    
    // Setup test data
    testUser = await DatabaseTestUtils.createTestUser();
    testClient = await DatabaseTestUtils.createTestClient(testUser.id);
    testCase = await DatabaseTestUtils.createTestCase(testUser.id, testClient.id);
    
    authToken = jwt.sign(
      { userId: testUser.id, email: testUser.email },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  });

  describe('GET /api/cases', () => {
    test('should return all cases for authenticated user', async () => {
      // Create additional case
      const secondCase = await DatabaseTestUtils.createTestCase(testUser.id, testClient.id, {
        caseNumber: 'CF-2024-002',
        charges: ['Battery']
      });

      const response = await request(app)
        .get('/api/cases')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      expect(response.body[0]).toHaveProperty('caseNumber');
      expect(response.body[0]).toHaveProperty('client');
      expect(response.body[0]).toHaveProperty('hearings');
      
      // Should be ordered by updated_at DESC
      expect(new Date(response.body[0].updated_at).getTime())
        .toBeGreaterThanOrEqual(new Date(response.body[1].updated_at).getTime());
    });

    test('should return empty array when user has no cases', async () => {
      const newUser = await DatabaseTestUtils.createTestUser({ email: 'nocase@example.com' });
      const newUserToken = jwt.sign(
        { userId: newUser.id, email: newUser.email },
        process.env.JWT_SECRET || 'test-secret'
      );

      const response = await request(app)
        .get('/api/cases')
        .set('Authorization', `Bearer ${newUserToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(0);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get('/api/cases');

      expect(response.status).toBe(401);
    });

    test('should not return cases from other users', async () => {
      // Create another user with a case
      const otherUser = await DatabaseTestUtils.createTestUser({ email: 'other@example.com' });
      const otherClient = await DatabaseTestUtils.createTestClient(otherUser.id);
      await DatabaseTestUtils.createTestCase(otherUser.id, otherClient.id, {
        caseNumber: 'CF-2024-999'
      });

      const response = await request(app)
        .get('/api/cases')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(1);
      expect(response.body[0].caseNumber).toBe(testCase.caseNumber);
    });
  });

  describe('GET /api/cases/:id', () => {
    test('should return specific case with full details', async () => {
      const hearing = await DatabaseTestUtils.createTestHearing(testCase.id);

      const response = await request(app)
        .get(`/api/cases/${testCase.id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        id: testCase.id,
        caseNumber: testCase.caseNumber,
        charges: testCase.charges,
        status: testCase.status
      });
      expect(response.body.client).toMatchObject({
        firstName: testClient.firstName,
        lastName: testClient.lastName
      });
      expect(response.body.hearings).toHaveLength(1);
      expect(response.body.files).toEqual([]);
    });

    test('should return 404 for non-existent case', async () => {
      const response = await request(app)
        .get('/api/cases/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
      expect(response.body.error).toBe('Case not found');
    });

    test('should not allow access to other users cases', async () => {
      const otherUser = await DatabaseTestUtils.createTestUser({ email: 'other@example.com' });
      const otherClient = await DatabaseTestUtils.createTestClient(otherUser.id);
      const otherCase = await DatabaseTestUtils.createTestCase(otherUser.id, otherClient.id, {
        caseNumber: 'CF-2024-999'
      });

      const response = await request(app)
        .get(`/api/cases/${otherCase.id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/cases/${testCase.id}`);

      expect(response.status).toBe(401);
    });
  });

  describe('POST /api/cases', () => {
    test('should create new case with valid data', async () => {
      const caseData = {
        caseNumber: 'CF-2024-NEW',
        clientId: testClient.id,
        charges: ['DUI', 'Reckless Driving'],
        courtDivision: 'Criminal Division B',
        judge: 'Judge Smith',
        prosecutor: 'ASA Johnson'
      };

      const response = await request(app)
        .post('/api/cases')
        .set('Authorization', `Bearer ${authToken}`)
        .send(caseData);

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({
        caseNumber: caseData.caseNumber,
        clientId: caseData.clientId,
        charges: caseData.charges,
        courtDivision: caseData.courtDivision,
        status: 'active'
      });
      expect(response.body.userId).toBe(testUser.id);
    });

    test('should reject case with duplicate case number', async () => {
      const caseData = {
        caseNumber: testCase.caseNumber, // Duplicate
        clientId: testClient.id,
        charges: ['Theft'],
        courtDivision: 'Criminal Division A'
      };

      const response = await request(app)
        .post('/api/cases')
        .set('Authorization', `Bearer ${authToken}`)
        .send(caseData);

      expect(response.status).toBe(409);
    });

    test('should validate required fields', async () => {
      const response = await request(app)
        .post('/api/cases')
        .set('Authorization', `Bearer ${authToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ msg: expect.stringContaining('case') }),
          expect.objectContaining({ msg: expect.stringContaining('client') }),
          expect.objectContaining({ msg: expect.stringContaining('charges') })
        ])
      );
    });

    test('should reject invalid client ID', async () => {
      const caseData = {
        caseNumber: 'CF-2024-INVALID',
        clientId: 99999, // Non-existent client
        charges: ['Theft'],
        courtDivision: 'Criminal Division A'
      };

      const response = await request(app)
        .post('/api/cases')
        .set('Authorization', `Bearer ${authToken}`)
        .send(caseData);

      expect(response.status).toBe(400);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .post('/api/cases')
        .send({
          caseNumber: 'CF-2024-UNAUTH',
          clientId: testClient.id,
          charges: ['Theft'],
          courtDivision: 'Criminal Division A'
        });

      expect(response.status).toBe(401);
    });
  });

  describe('PUT /api/cases/:id', () => {
    test('should update case with valid data', async () => {
      const updateData = {
        status: 'closed',
        disposition: 'Dismissed',
        notes: 'Case dismissed due to lack of evidence'
      };

      const response = await request(app)
        .put(`/api/cases/${testCase.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send(updateData);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject(updateData);
      expect(response.body.id).toBe(testCase.id);
    });

    test('should return 404 for non-existent case', async () => {
      const response = await request(app)
        .put('/api/cases/99999')
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'closed' });

      expect(response.status).toBe(404);
    });

    test('should not allow updating other users cases', async () => {
      const otherUser = await DatabaseTestUtils.createTestUser({ email: 'other@example.com' });
      const otherClient = await DatabaseTestUtils.createTestClient(otherUser.id);
      const otherCase = await DatabaseTestUtils.createTestCase(otherUser.id, otherClient.id, {
        caseNumber: 'CF-2024-OTHER'
      });

      const response = await request(app)
        .put(`/api/cases/${otherCase.id}`)
        .set('Authorization', `Bearer ${authToken}`)
        .send({ status: 'closed' });

      expect(response.status).toBe(404);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .put(`/api/cases/${testCase.id}`)
        .send({ status: 'closed' });

      expect(response.status).toBe(401);
    });
  });

  describe('DELETE /api/cases/:id', () => {
    test('should delete case successfully', async () => {
      const response = await request(app)
        .delete(`/api/cases/${testCase.id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(204);

      // Verify case was deleted
      const getResponse = await request(app)
        .get(`/api/cases/${testCase.id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(getResponse.status).toBe(404);
    });

    test('should return 404 for non-existent case', async () => {
      const response = await request(app)
        .delete('/api/cases/99999')
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    test('should not allow deleting other users cases', async () => {
      const otherUser = await DatabaseTestUtils.createTestUser({ email: 'other@example.com' });
      const otherClient = await DatabaseTestUtils.createTestClient(otherUser.id);
      const otherCase = await DatabaseTestUtils.createTestCase(otherUser.id, otherClient.id, {
        caseNumber: 'CF-2024-OTHER'
      });

      const response = await request(app)
        .delete(`/api/cases/${otherCase.id}`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(404);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .delete(`/api/cases/${testCase.id}`);

      expect(response.status).toBe(401);
    });
  });

  describe('GET /api/cases/:id/timeline', () => {
    test('should return case timeline with hearings', async () => {
      const hearing1 = await DatabaseTestUtils.createTestHearing(testCase.id, {
        hearingType: 'Arraignment',
        scheduledDate: new Date('2024-01-15')
      });
      const hearing2 = await DatabaseTestUtils.createTestHearing(testCase.id, {
        hearingType: 'Pre-trial',
        scheduledDate: new Date('2024-02-15')
      });

      const response = await request(app)
        .get(`/api/cases/${testCase.id}/timeline`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      
      // Should be ordered by scheduledDate ASC
      expect(new Date(response.body[0].scheduledDate).getTime())
        .toBeLessThan(new Date(response.body[1].scheduledDate).getTime());
      
      expect(response.body[0].hearingType).toBe('Arraignment');
      expect(response.body[1].hearingType).toBe('Pre-trial');
    });

    test('should return empty timeline for case with no hearings', async () => {
      const newCase = await DatabaseTestUtils.createTestCase(testUser.id, testClient.id, {
        caseNumber: 'CF-2024-EMPTY'
      });

      const response = await request(app)
        .get(`/api/cases/${newCase.id}/timeline`)
        .set('Authorization', `Bearer ${authToken}`);

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(0);
    });

    test('should require authentication', async () => {
      const response = await request(app)
        .get(`/api/cases/${testCase.id}/timeline`);

      expect(response.status).toBe(401);
    });
  });
});