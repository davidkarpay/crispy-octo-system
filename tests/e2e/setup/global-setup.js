// Global setup for E2E tests
const { chromium } = require('@playwright/test');

async function globalSetup(config) {
  console.log('🚀 Setting up E2E test environment...');

  const browser = await chromium.launch();
  const page = await browser.newPage();

  try {
    // Wait for the application to be ready
    await page.goto(config.use.baseURL);
    await page.waitForLoadState('networkidle');

    // Create test user accounts
    await setupTestUsers(page);

    // Seed test data
    await seedTestData(page);

    console.log('✅ E2E test environment setup complete');

  } catch (error) {
    console.error('❌ E2E setup failed:', error);
    throw error;
  } finally {
    await browser.close();
  }
}

async function setupTestUsers(page) {
  console.log('👤 Creating test user accounts...');
  
  const testUsers = [
    {
      email: 'test.attorney@example.com',
      password: 'TestPassword123!',
      firstName: 'Test',
      lastName: 'Attorney',
      barNumber: 'FL123456',
      role: 'attorney'
    },
    {
      email: 'admin@example.com', 
      password: 'AdminPassword123!',
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin'
    }
  ];

  for (const user of testUsers) {
    try {
      // Navigate to registration
      await page.goto('/login');
      await page.click('text=Don\'t have an account? Sign up');

      // Fill registration form
      if (user.firstName) await page.fill('[placeholder="First name"]', user.firstName);
      if (user.lastName) await page.fill('[placeholder="Last name"]', user.lastName);
      await page.fill('[placeholder="Email address"]', user.email);
      await page.fill('[placeholder="Password"]', user.password);
      if (user.barNumber) await page.fill('[placeholder="Bar number (optional)"]', user.barNumber);

      // Submit registration
      await page.click('button:has-text("Create Account")');

      // Wait for success or check if user already exists
      try {
        await page.waitForURL('/', { timeout: 5000 });
        console.log(`✅ Created user: ${user.email}`);
      } catch {
        // User might already exist, try logging in
        await page.goto('/login');
        await page.fill('[placeholder="Email address"]', user.email);
        await page.fill('[placeholder="Password"]', user.password);
        await page.click('button:has-text("Sign In")');
        
        try {
          await page.waitForURL('/', { timeout: 5000 });
          console.log(`✅ User exists: ${user.email}`);
        } catch {
          console.log(`⚠️ Could not create or login user: ${user.email}`);
        }
      }

      // Logout for next user
      if (page.url() !== '/login') {
        await page.click('[title="Logout"]');
        await page.waitForURL('/login');
      }

    } catch (error) {
      console.error(`❌ Failed to setup user ${user.email}:`, error.message);
    }
  }
}

async function seedTestData(page) {
  console.log('🌱 Seeding test data...');

  try {
    // Login as test attorney
    await page.goto('/login');
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await page.waitForURL('/');

    // Create test client
    await createTestClient(page);

    // Create test case
    await createTestCase(page);

    // Create test hearing
    await createTestHearing(page);

    console.log('✅ Test data seeded successfully');

  } catch (error) {
    console.error('❌ Failed to seed test data:', error);
  }
}

async function createTestClient(page) {
  try {
    await page.goto('/clients');
    
    // Check if client already exists
    const existingClient = await page.locator('text=John Doe').first();
    if (await existingClient.isVisible()) {
      console.log('✅ Test client already exists');
      return;
    }

    // Create new client
    await page.click('button:has-text("New Client")');
    
    await page.fill('[name="firstName"]', 'John');
    await page.fill('[name="lastName"]', 'Doe');
    await page.fill('[name="dateOfBirth"]', '1990-01-01');
    await page.fill('[name="phoneNumber"]', '555-0123');
    await page.fill('[name="email"]', 'john.doe@email.com');
    
    await page.click('button:has-text("Create Client")');
    await page.waitForSelector('text=Client created successfully');
    
    console.log('✅ Test client created');
  } catch (error) {
    console.log('⚠️ Could not create test client:', error.message);
  }
}

async function createTestCase(page) {
  try {
    await page.goto('/');
    
    // Check if case already exists
    const existingCase = await page.locator('text=CF-2024-E2E').first();
    if (await existingCase.isVisible()) {
      console.log('✅ Test case already exists');
      return;
    }

    // Create new case
    await page.click('button:has-text("New Case")');
    
    await page.fill('[name="caseNumber"]', 'CF-2024-E2E');
    await page.selectOption('[name="clientId"]', { label: 'John Doe' });
    await page.fill('[name="charges"]', 'Theft - Third Degree');
    await page.fill('[name="courtDivision"]', 'Criminal Division A');
    
    await page.click('button:has-text("Create Case")');
    await page.waitForSelector('text=Case created successfully');
    
    console.log('✅ Test case created');
  } catch (error) {
    console.log('⚠️ Could not create test case:', error.message);
  }
}

async function createTestHearing(page) {
  try {
    // Navigate to hearings
    await page.goto('/hearings');
    
    // Check if hearing already exists
    const existingHearing = await page.locator('text=Arraignment').first();  
    if (await existingHearing.isVisible()) {
      console.log('✅ Test hearing already exists');
      return;
    }

    // Create new hearing
    await page.click('button:has-text("New Hearing")');
    
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="hearingType"]', 'Arraignment');
    
    // Set hearing date to next week
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const dateString = nextWeek.toISOString().split('T')[0] + 'T10:00';
    await page.fill('[name="scheduledDate"]', dateString);
    
    await page.fill('[name="courtroom"]', 'A-1');
    await page.fill('[name="judge"]', 'Judge Smith');
    
    await page.click('button:has-text("Create Hearing")');
    await page.waitForSelector('text=Hearing created successfully');
    
    console.log('✅ Test hearing created');
  } catch (error) {
    console.log('⚠️ Could not create test hearing:', error.message);
  }
}

module.exports = globalSetup;