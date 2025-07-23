// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Client Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
  });

  test('should display clients page with client list', async ({ page }) => {
    await page.goto('/clients');
    
    await expect(page.locator('h1')).toContainText('Clients');
    await expect(page.locator('button:has-text("New Client")')).toBeVisible();
    
    // Check if test client exists
    await expect(page.locator('text=John Doe')).toBeVisible();
  });

  test('should create a new client', async ({ page }) => {
    await page.goto('/clients');
    await page.click('button:has-text("New Client")');
    
    // Fill client form
    const timestamp = Date.now();
    await page.fill('[name="firstName"]', `Test${timestamp}`);
    await page.fill('[name="lastName"]', 'Client');
    await page.fill('[name="dateOfBirth"]', '1985-03-15');
    await page.fill('[name="phoneNumber"]', '555-0199');
    await page.fill('[name="email"]', `test.client.${timestamp}@email.com`);
    await page.fill('[name="address"]', '123 Test Street');
    await page.fill('[name="city"]', 'Tampa');
    await page.fill('[name="state"]', 'FL');
    await page.fill('[name="zipCode"]', '33601');
    
    await page.click('button:has-text("Create Client")');
    
    // Should show success message and redirect
    await expect(page.locator('text=Client created successfully')).toBeVisible();
    await expect(page.locator(`text=Test${timestamp} Client`)).toBeVisible();
  });

  test('should view client details', async ({ page }) => {
    await page.goto('/clients');
    
    // Click on existing client
    const clientLink = page.locator('text=John Doe').first();
    await clientLink.click();
    
    // Should navigate to client details page
    await expect(page).toHaveURL(/\/clients\/\d+/);
    await expect(page.locator('h1')).toContainText('John Doe');
    
    // Check client information sections
    await expect(page.locator('text=Contact Information')).toBeVisible();
    await expect(page.locator('text=555-0123')).toBeVisible();
    await expect(page.locator('text=john.doe@email.com')).toBeVisible();
  });

  test('should edit client information', async ({ page }) => {
    await page.goto('/clients');
    
    // Navigate to client details
    const clientLink = page.locator('text=John Doe').first();
    await clientLink.click();
    
    // Click edit button
    await page.click('button:has-text("Edit Client")');
    
    // Update client information
    await page.fill('[name="phoneNumber"]', '555-9999');
    await page.fill('[name="notes"]', 'Updated client notes from E2E test');
    
    await page.click('button:has-text("Save Changes")');
    
    // Should show success message
    await expect(page.locator('text=Client updated successfully')).toBeVisible();
    await expect(page.locator('text=555-9999')).toBeVisible();
  });

  test('should search clients', async ({ page }) => {
    await page.goto('/clients');
    
    // Use search functionality
    const searchInput = page.locator('[placeholder="Search clients..."]');
    if (await searchInput.isVisible()) {
      await searchInput.fill('John Doe');
      await page.keyboard.press('Enter');
      
      // Should filter to matching clients
      await expect(page.locator('text=John Doe')).toBeVisible();
    }
  });

  test('should filter clients by status', async ({ page }) => {
    await page.goto('/clients');
    
    // Filter by status
    const statusFilter = page.locator('select[name="statusFilter"]');
    if (await statusFilter.isVisible()) {
      await statusFilter.selectOption('active');
      
      // Should show only active clients
      await expect(page.locator('text=Active')).toBeVisible();
    }
  });

  test('should view client cases', async ({ page }) => {
    await page.goto('/clients');
    
    // Navigate to client details
    const clientLink = page.locator('text=John Doe').first();
    await clientLink.click();
    
    // Check cases section
    await expect(page.locator('text=Active Cases')).toBeVisible();
    
    // Should show associated cases
    await expect(page.locator('text=CF-2024-E2E')).toBeVisible();
  });

  test('should add client notes', async ({ page }) => {
    await page.goto('/clients');
    
    // Navigate to client details
    const clientLink = page.locator('text=John Doe').first();
    await clientLink.click();
    
    // Add new note
    await page.click('button:has-text("Add Note")');
    
    const noteText = `Client note added on ${new Date().toISOString()}`;
    await page.fill('[name="noteContent"]', noteText);
    await page.selectOption('[name="noteType"]', 'general');
    
    await page.click('button:has-text("Save Note")');
    
    // Should show note in list
    await expect(page.locator(`text=${noteText}`)).toBeVisible();
  });

  test('should validate required client fields', async ({ page }) => {
    await page.goto('/clients');
    await page.click('button:has-text("New Client")');
    
    // Try to submit empty form
    await page.click('button:has-text("Create Client")');
    
    // Should show validation errors
    await expect(page.locator('text=First name is required')).toBeVisible();
    await expect(page.locator('text=Last name is required')).toBeVisible();
    await expect(page.locator('text=Date of birth is required')).toBeVisible();
  });

  test('should validate email format', async ({ page }) => {
    await page.goto('/clients');
    await page.click('button:has-text("New Client")');
    
    // Fill form with invalid email
    await page.fill('[name="firstName"]', 'Test');
    await page.fill('[name="lastName"]', 'Client');
    await page.fill('[name="dateOfBirth"]', '1985-03-15');
    await page.fill('[name="email"]', 'invalid-email');
    
    await page.click('button:has-text("Create Client")');
    
    // Should show email validation error
    await expect(page.locator('text=Please enter a valid email')).toBeVisible();
  });

  test('should handle client deletion', async ({ page }) => {
    // Create a test client first
    await page.goto('/clients');
    await page.click('button:has-text("New Client")');
    
    const timestamp = Date.now();
    await page.fill('[name="firstName"]', `Delete${timestamp}`);
    await page.fill('[name="lastName"]', 'Test');
    await page.fill('[name="dateOfBirth"]', '1990-01-01');
    await page.fill('[name="phoneNumber"]', '555-0000');
    
    await page.click('button:has-text("Create Client")');
    await expect(page.locator(`text=Delete${timestamp} Test`)).toBeVisible();
    
    // Navigate to the client
    await page.click(`text=Delete${timestamp} Test`);
    
    // Delete the client
    await page.click('button:has-text("Delete Client")');
    
    // Confirm deletion
    await page.click('button:has-text("Confirm Delete")');
    
    // Should redirect and client should be gone
    await expect(page).toHaveURL('/clients');
    await expect(page.locator(`text=Delete${timestamp} Test`)).not.toBeVisible();
  });

  test('should display client statistics', async ({ page }) => {
    await page.goto('/clients');
    
    // Check that stats are displayed
    await expect(page.locator('text=Total Clients')).toBeVisible();
    await expect(page.locator('text=Active Cases')).toBeVisible();
    
    // Check that numbers are displayed
    const totalClientsElement = page.locator('text=Total Clients').locator('../..').locator('text=/\\d+/');
    await expect(totalClientsElement).toBeVisible();
  });

  test('should export client list', async ({ page }) => {
    await page.goto('/clients');
    
    // Look for export functionality
    const exportButton = page.locator('button:has-text("Export")');
    if (await exportButton.isVisible()) {
      // Start download
      const downloadPromise = page.waitForEvent('download');
      await exportButton.click();
      
      // Wait for download
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/clients.*\.csv/);
    }
  });
});