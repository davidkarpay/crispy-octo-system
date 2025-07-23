// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Case Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
  });

  test('should display dashboard with case overview', async ({ page }) => {
    await expect(page.locator('h1')).toContainText('Dashboard');
    
    // Check stats cards
    await expect(page.locator('text=Active Cases')).toBeVisible();
    await expect(page.locator('text=Total Clients')).toBeVisible();
    await expect(page.locator('text=Upcoming Hearings')).toBeVisible();
    await expect(page.locator('text=Unread Alerts')).toBeVisible();
    
    // Check recent cases section
    await expect(page.locator('text=Recent Cases')).toBeVisible();
    
    // Check upcoming hearings section
    await expect(page.locator('text=Upcoming Hearings')).toBeVisible();
  });

  test('should navigate to case details', async ({ page }) => {
    // Look for a case in the dashboard
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      
      // Should navigate to case details page
      await expect(page).toHaveURL(/\/cases\/\d+/);
      await expect(page.locator('h1')).toContainText('Case #CF-2024-E2E');
      
      // Check case tabs
      await expect(page.locator('text=Overview')).toBeVisible();
      await expect(page.locator('text=Tasks')).toBeVisible();
      await expect(page.locator('text=Chat')).toBeVisible();
      await expect(page.locator('text=Files')).toBeVisible();
      await expect(page.locator('text=Research')).toBeVisible();
      await expect(page.locator('text=Timeline')).toBeVisible();
    }
  });

  test('should create a new case', async ({ page }) => {
    await page.goto('/cases');
    await page.click('button:has-text("New Case")');
    
    // Fill case form
    const caseNumber = `CF-${Date.now()}`;
    await page.fill('[name="caseNumber"]', caseNumber);
    
    // Select client (assuming John Doe exists from setup)
    await page.selectOption('[name="clientId"]', { label: 'John Doe' });
    
    // Add charges
    await page.fill('[name="charges"]', 'Battery');
    await page.fill('[name="courtDivision"]', 'Criminal Division B');
    await page.fill('[name="judge"]', 'Judge Johnson');
    
    await page.click('button:has-text("Create Case")');
    
    // Should show success message and redirect
    await expect(page.locator('text=Case created successfully')).toBeVisible();
    await expect(page.locator(`text=${caseNumber}`)).toBeVisible();
  });

  test('should edit case details', async ({ page }) => {
    // Navigate to existing case
    await page.goto('/');
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      
      // Click edit button
      await page.click('button:has-text("Edit Case")');
      
      // Update case details
      await page.fill('[name="notes"]', 'Updated case notes from E2E test');
      await page.selectOption('[name="status"]', 'pending');
      
      await page.click('button:has-text("Save Changes")');
      
      // Should show success message
      await expect(page.locator('text=Case updated successfully')).toBeVisible();
    }
  });

  test('should switch between case tabs', async ({ page }) => {
    // Navigate to existing case
    await page.goto('/');
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      
      // Test Tasks tab
      await page.click('text=Tasks');
      await expect(page.locator('text=Case Tasks')).toBeVisible();
      
      // Test Chat tab
      await page.click('text=Chat');
      await expect(page.locator('text=AI Assistant')).toBeVisible();
      
      // Test Files tab
      await page.click('text=Files');
      await expect(page.locator('text=Case Documents')).toBeVisible();
      
      // Test Research tab
      await page.click('text=Research');
      await expect(page.locator('text=Legal Research')).toBeVisible();
      
      // Test Timeline tab
      await page.click('text=Timeline');
      await expect(page.locator('text=Case Timeline')).toBeVisible();
      
      // Return to Overview
      await page.click('text=Overview');
      await expect(page.locator('text=Case Details')).toBeVisible();
    }
  });

  test('should add a task to case', async ({ page }) => {
    // Navigate to case and tasks tab
    await page.goto('/');
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      await page.click('text=Tasks');
      
      // Add new task
      await page.click('button:has-text("Add Task")');
      
      await page.fill('[name="title"]', 'Review discovery materials');
      await page.fill('[name="description"]', 'Analyze all documents provided by prosecution');
      await page.selectOption('[name="priority"]', 'high');
      
      // Set due date to next week
      const nextWeek = new Date();
      nextWeek.setDate(nextWeek.getDate() + 7);
      await page.fill('[name="dueDate"]', nextWeek.toISOString().split('T')[0]);
      
      await page.click('button:has-text("Create Task")');
      
      // Should show task in list
      await expect(page.locator('text=Review discovery materials')).toBeVisible();
      await expect(page.locator('text=HIGH PRIORITY')).toBeVisible();
    }
  });

  test('should upload a document to case', async ({ page }) => {
    // Navigate to case files tab
    await page.goto('/');
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      await page.click('text=Files');
      
      // Upload file
      await page.click('button:has-text("Upload Document")');
      
      // Create a test file
      const fileContent = 'This is a test legal document for E2E testing.';
      await page.setInputFiles('[type="file"]', {
        name: 'test-motion.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(fileContent)
      });
      
      await page.selectOption('[name="fileType"]', 'motion');
      await page.fill('[name="description"]', 'Test motion document');
      
      await page.click('button:has-text("Upload")');
      
      // Should show uploaded file
      await expect(page.locator('text=test-motion.txt')).toBeVisible();
      await expect(page.locator('text=motion')).toBeVisible();
    }
  });

  test('should use AI chat feature', async ({ page }) => {
    // Navigate to case chat tab
    await page.goto('/');
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      await page.click('text=Chat');
      
      // Start new chat thread
      await page.click('button:has-text("New Chat")');
      await page.fill('[name="title"]', 'Defense Strategy Discussion');
      await page.click('button:has-text("Create Thread")');
      
      // Send message to AI
      const chatInput = page.locator('[placeholder="Type your message..."]');
      await chatInput.fill('What are the elements of theft in Florida?');
      await page.click('button:has-text("Send")');
      
      // Should show message in chat
      await expect(page.locator('text=What are the elements of theft in Florida?')).toBeVisible();
      
      // Wait for AI response (with timeout)
      await expect(page.locator('text=Based on Florida law')).toBeVisible({ timeout: 15000 });
    }
  });

  test('should search cases', async ({ page }) => {
    await page.goto('/cases');
    
    // Use search functionality
    const searchInput = page.locator('[placeholder="Search cases..."]');
    if (await searchInput.isVisible()) {
      await searchInput.fill('CF-2024-E2E');
      await page.keyboard.press('Enter');
      
      // Should filter to matching cases
      await expect(page.locator('text=CF-2024-E2E')).toBeVisible();
    }
  });

  test('should filter cases by status', async ({ page }) => {
    await page.goto('/cases');
    
    // Filter by status
    const statusFilter = page.locator('[name="statusFilter"]');
    if (await statusFilter.isVisible()) {
      await statusFilter.selectOption('active');
      
      // Should show only active cases
      await expect(page.locator('text=Active')).toBeVisible();
    }
  });

  test('should display case statistics', async ({ page }) => {
    await page.goto('/');
    
    // Check that stats are displayed and are numbers
    const activeCasesElement = page.locator('text=Active Cases').locator('../..').locator('text=/\\d+/');
    await expect(activeCasesElement).toBeVisible();
    
    const totalClientsElement = page.locator('text=Total Clients').locator('../..').locator('text=/\\d+/');
    await expect(totalClientsElement).toBeVisible();
  });

  test('should handle case deletion', async ({ page }) => {
    // Create a test case first
    await page.goto('/cases');
    await page.click('button:has-text("New Case")');
    
    const testCaseNumber = `CF-DELETE-${Date.now()}`;
    await page.fill('[name="caseNumber"]', testCaseNumber);
    await page.selectOption('[name="clientId"]', { label: 'John Doe' });
    await page.fill('[name="charges"]', 'Test Charge');
    await page.fill('[name="courtDivision"]', 'Test Division');
    
    await page.click('button:has-text("Create Case")');
    await expect(page.locator(`text=${testCaseNumber}`)).toBeVisible();
    
    // Navigate to the case
    await page.click(`text=${testCaseNumber}`);
    
    // Delete the case
    await page.click('button:has-text("Delete Case")');
    
    // Confirm deletion
    await page.click('button:has-text("Confirm Delete")');
    
    // Should redirect and case should be gone
    await expect(page).toHaveURL('/cases');
    await expect(page.locator(`text=${testCaseNumber}`)).not.toBeVisible();
  });
});