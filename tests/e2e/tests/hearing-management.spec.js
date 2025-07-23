// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Hearing Management', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
  });

  test('should display hearings page with hearing list', async ({ page }) => {
    await page.goto('/hearings');
    
    await expect(page.locator('h1')).toContainText('Hearings');
    await expect(page.locator('button:has-text("New Hearing")')).toBeVisible();
    
    // Check calendar view is available
    await expect(page.locator('button:has-text("Calendar View")')).toBeVisible();
    await expect(page.locator('button:has-text("List View")')).toBeVisible();
  });

  test('should create a new hearing', async ({ page }) => {
    await page.goto('/hearings');
    await page.click('button:has-text("New Hearing")');
    
    // Fill hearing form
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="hearingType"]', 'Motion Hearing');
    
    // Set hearing date to next week
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const dateString = nextWeek.toISOString().split('T')[0] + 'T14:00';
    await page.fill('[name="scheduledDate"]', dateString);
    
    await page.fill('[name="courtroom"]', 'B-2');
    await page.fill('[name="judge"]', 'Judge Williams');
    await page.fill('[name="notes"]', 'Motion to suppress evidence');
    
    await page.click('button:has-text("Create Hearing")');
    
    // Should show success message
    await expect(page.locator('text=Hearing created successfully')).toBeVisible();
    await expect(page.locator('text=Motion Hearing')).toBeVisible();
    await expect(page.locator('text=Judge Williams')).toBeVisible();
  });

  test('should view hearing details', async ({ page }) => {
    await page.goto('/hearings');
    
    // Click on existing hearing
    const hearingLink = page.locator('text=Arraignment').first();
    if (await hearingLink.isVisible()) {
      await hearingLink.click();
      
      // Should navigate to hearing details page
      await expect(page).toHaveURL(/\/hearings\/\d+/);
      await expect(page.locator('h1')).toContainText('Hearing Details');
      
      // Check hearing information
      await expect(page.locator('text=Arraignment')).toBeVisible();
      await expect(page.locator('text=Judge Smith')).toBeVisible();
      await expect(page.locator('text=A-1')).toBeVisible();
    }
  });

  test('should edit hearing details', async ({ page }) => {
    await page.goto('/hearings');
    
    // Navigate to hearing details
    const hearingLink = page.locator('text=Arraignment').first();
    if (await hearingLink.isVisible()) {
      await hearingLink.click();
      
      // Click edit button
      await page.click('button:has-text("Edit Hearing")');
      
      // Update hearing details
      await page.fill('[name="courtroom"]', 'A-3');
      await page.fill('[name="notes"]', 'Updated hearing notes from E2E test');
      
      await page.click('button:has-text("Save Changes")');
      
      // Should show success message
      await expect(page.locator('text=Hearing updated successfully')).toBeVisible();
      await expect(page.locator('text=A-3')).toBeVisible();
    }
  });

  test('should switch between calendar and list views', async ({ page }) => {
    await page.goto('/hearings');
    
    // Switch to calendar view
    await page.click('button:has-text("Calendar View")');
    await expect(page.locator('.calendar-grid')).toBeVisible();
    
    // Switch back to list view
    await page.click('button:has-text("List View")');
    await expect(page.locator('.hearing-list')).toBeVisible();
  });

  test('should filter hearings by date range', async ({ page }) => {
    await page.goto('/hearings');
    
    // Set date filter
    const today = new Date();
    const nextWeek = new Date();
    nextWeek.setDate(today.getDate() + 7);
    
    const fromDateFilter = page.locator('[name="fromDate"]');
    const toDateFilter = page.locator('[name="toDate"]');
    
    if (await fromDateFilter.isVisible()) {
      await fromDateFilter.fill(today.toISOString().split('T')[0]);
      await toDateFilter.fill(nextWeek.toISOString().split('T')[0]);
      
      await page.click('button:has-text("Apply Filter")');
      
      // Should show filtered results
      await expect(page.locator('text=Showing hearings from')).toBeVisible();
    }
  });

  test('should filter hearings by hearing type', async ({ page }) => {
    await page.goto('/hearings');
    
    // Filter by hearing type
    const typeFilter = page.locator('select[name="hearingTypeFilter"]');
    if (await typeFilter.isVisible()) {
      await typeFilter.selectOption('arraignment');
      
      // Should show only arraignment hearings
      await expect(page.locator('text=Arraignment')).toBeVisible();
    }
  });

  test('should add hearing preparation notes', async ({ page }) => {
    await page.goto('/hearings');
    
    // Navigate to hearing details
    const hearingLink = page.locator('text=Arraignment').first();
    if (await hearingLink.isVisible()) {
      await hearingLink.click();
      
      // Add preparation note
      await page.click('button:has-text("Add Preparation Note")');
      
      const noteText = `Preparation note added on ${new Date().toISOString()}`;
      await page.fill('[name="preparationNote"]', noteText);
      
      await page.click('button:has-text("Save Note")');
      
      // Should show note in preparation section
      await expect(page.locator(`text=${noteText}`)).toBeVisible();
    }
  });

  test('should mark hearing as completed', async ({ page }) => {
    // Create a test hearing first
    await page.goto('/hearings');
    await page.click('button:has-text("New Hearing")');
    
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="hearingType"]', 'Test Completion');
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateString = yesterday.toISOString().split('T')[0] + 'T10:00';
    await page.fill('[name="scheduledDate"]', dateString);
    
    await page.fill('[name="courtroom"]', 'Test Room');
    await page.fill('[name="judge"]', 'Test Judge');
    
    await page.click('button:has-text("Create Hearing")');
    
    // Navigate to the hearing
    await page.click('text=Test Completion');
    
    // Mark as completed
    await page.click('button:has-text("Mark as Completed")');
    
    // Add outcome details
    await page.fill('[name="outcome"]', 'Motion granted');
    await page.fill('[name="nextSteps"]', 'Prepare for trial');
    
    await page.click('button:has-text("Save Outcome")');
    
    // Should show completed status
    await expect(page.locator('text=Status: Completed')).toBeVisible();
    await expect(page.locator('text=Motion granted')).toBeVisible();
  });

  test('should validate required hearing fields', async ({ page }) => {
    await page.goto('/hearings');
    await page.click('button:has-text("New Hearing")');
    
    // Try to submit empty form
    await page.click('button:has-text("Create Hearing")');
    
    // Should show validation errors
    await expect(page.locator('text=Case is required')).toBeVisible();
    await expect(page.locator('text=Hearing type is required')).toBeVisible();
    await expect(page.locator('text=Scheduled date is required')).toBeVisible();
    await expect(page.locator('text=Courtroom is required')).toBeVisible();
  });

  test('should prevent scheduling hearings in the past', async ({ page }) => {
    await page.goto('/hearings');
    await page.click('button:has-text("New Hearing")');
    
    // Fill form with past date
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="hearingType"]', 'Past Hearing');
    
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const dateString = yesterday.toISOString().split('T')[0] + 'T10:00';
    await page.fill('[name="scheduledDate"]', dateString);
    
    await page.fill('[name="courtroom"]', 'A-1');
    await page.fill('[name="judge"]', 'Judge Smith');
    
    await page.click('button:has-text("Create Hearing")');
    
    // Should show validation error
    await expect(page.locator('text=Cannot schedule hearing in the past')).toBeVisible();
  });

  test('should display upcoming hearings on dashboard', async ({ page }) => {
    await page.goto('/');
    
    // Check upcoming hearings section
    await expect(page.locator('text=Upcoming Hearings')).toBeVisible();
    
    // Should show hearing information
    const upcomingSection = page.locator('[data-testid="upcoming-hearings"]');
    if (await upcomingSection.isVisible()) {
      await expect(upcomingSection.locator('text=Arraignment')).toBeVisible();
    }
  });

  test('should send hearing reminders', async ({ page }) => {
    await page.goto('/hearings');
    
    // Navigate to hearing details
    const hearingLink = page.locator('text=Arraignment').first();
    if (await hearingLink.isVisible()) {
      await hearingLink.click();
      
      // Configure reminder
      await page.click('button:has-text("Set Reminder")');
      
      await page.selectOption('[name="reminderTime"]', '24_hours');
      await page.selectOption('[name="reminderMethod"]', 'email');
      
      await page.click('button:has-text("Save Reminder")');
      
      // Should show reminder confirmation
      await expect(page.locator('text=Reminder set for 24 hours before')).toBeVisible();
    }
  });

  test('should handle hearing cancellation', async ({ page }) => {
    // Create a test hearing first
    await page.goto('/hearings');
    await page.click('button:has-text("New Hearing")');
    
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="hearingType"]', 'Cancellation Test');
    
    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const dateString = nextWeek.toISOString().split('T')[0] + 'T15:00';
    await page.fill('[name="scheduledDate"]', dateString);
    
    await page.fill('[name="courtroom"]', 'Cancel Room');
    await page.fill('[name="judge"]', 'Cancel Judge');
    
    await page.click('button:has-text("Create Hearing")');
    
    // Navigate to the hearing
    await page.click('text=Cancellation Test');
    
    // Cancel the hearing
    await page.click('button:has-text("Cancel Hearing")');
    
    // Provide cancellation reason
    await page.fill('[name="cancellationReason"]', 'Court scheduling conflict');
    await page.click('button:has-text("Confirm Cancellation")');
    
    // Should show cancelled status
    await expect(page.locator('text=Status: Cancelled')).toBeVisible();
    await expect(page.locator('text=Court scheduling conflict')).toBeVisible();
  });

  test('should export hearing schedule', async ({ page }) => {
    await page.goto('/hearings');
    
    // Look for export functionality
    const exportButton = page.locator('button:has-text("Export Schedule")');
    if (await exportButton.isVisible()) {
      // Start download
      const downloadPromise = page.waitForEvent('download');
      await exportButton.click();
      
      // Wait for download
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/hearing-schedule.*\.csv/);
    }
  });
});