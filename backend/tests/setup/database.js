const { sequelize, User, Client, Case, Hearing, CaseFile, ChatThread, ChatMessage, Task, Alert } = require('../../src/models');
const bcrypt = require('bcryptjs');

// Test database setup and utilities
class DatabaseTestUtils {
  static async setupTestDatabase() {
    // Force recreate all tables for clean tests
    await sequelize.sync({ force: true });
  }

  static async cleanDatabase() {
    // Clean all tables in correct order (respecting foreign keys)
    const models = [
      Alert, Task, ChatMessage, ChatThread, CaseFile, 
      Hearing, Case, Client, User
    ];
    
    for (const model of models) {
      await model.destroy({ where: {}, force: true });
    }
  }

  static async createTestUser(overrides = {}) {
    const defaultUser = {
      email: 'test@example.com',
      password: await bcrypt.hash('password123', 12),
      firstName: 'Test',
      lastName: 'User',
      role: 'attorney'
    };

    return await User.create({ ...defaultUser, ...overrides });
  }

  static async createTestClient(userId, overrides = {}) {
    const defaultClient = {
      userId,
      firstName: 'John',
      lastName: 'Doe',
      dateOfBirth: '1990-01-01',
      phoneNumber: '555-0123',
      email: 'john.doe@email.com',
      jailStatus: 'released'
    };

    return await Client.create({ ...defaultClient, ...overrides });
  }

  static async createTestCase(userId, clientId, overrides = {}) {
    const defaultCase = {
      userId,
      clientId,
      caseNumber: `CF-2024-${Math.floor(Math.random() * 1000).toString().padStart(3, '0')}`,
      courtDivision: 'Criminal Division A',
      charges: ['Theft - Third Degree'],
      status: 'active'
    };

    return await Case.create({ ...defaultCase, ...overrides });
  }

  static async createTestHearing(caseId, overrides = {}) {
    const defaultHearing = {
      caseId,
      hearingType: 'Arraignment',
      scheduledDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
      courtroom: 'A-1'
    };

    return await Hearing.create({ ...defaultHearing, ...overrides });
  }

  static async createTestTask(userId, caseId = null, overrides = {}) {
    const defaultTask = {
      userId,
      caseId,
      title: 'Review case files',
      description: 'Review all discovery materials',
      priority: 'medium',
      status: 'pending',
      dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000) // 3 days from now
    };

    return await Task.create({ ...defaultTask, ...overrides });
  }

  static async createTestAlert(userId, caseId = null, clientId = null, overrides = {}) {
    const defaultAlert = {
      userId,
      caseId,
      clientId,
      alertType: 'court_date',
      title: 'Upcoming Court Date',
      message: 'You have a court hearing scheduled',
      priority: 'medium',
      status: 'unread'
    };

    return await Alert.create({ ...defaultAlert, ...overrides });
  }

  static async createTestChatThread(caseId, overrides = {}) {
    const defaultThread = {
      caseId,
      title: 'Case Strategy Discussion',
      context: 'Discussing defense strategy for theft charges'
    };

    return await ChatThread.create({ ...defaultThread, ...overrides });
  }

  static async createTestChatMessage(threadId, overrides = {}) {
    const defaultMessage = {
      threadId,
      role: 'user',
      content: 'What are the elements of theft in Florida?'
    };

    return await ChatMessage.create({ ...defaultMessage, ...overrides });
  }

  static async createCompleteTestScenario() {
    // Creates a complete test scenario with related data
    const user = await this.createTestUser();
    const client = await this.createTestClient(user.id);
    const case_ = await this.createTestCase(user.id, client.id);
    const hearing = await this.createTestHearing(case_.id);
    const task = await this.createTestTask(user.id, case_.id);
    const alert = await this.createTestAlert(user.id, case_.id, client.id);
    const chatThread = await this.createTestChatThread(case_.id);
    const chatMessage = await this.createTestChatMessage(chatThread.id);

    return {
      user,
      client,
      case: case_,
      hearing,
      task,
      alert,
      chatThread,
      chatMessage
    };
  }
}

module.exports = {
  DatabaseTestUtils,
  sequelize
};