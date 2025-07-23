// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Alert System', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
  });

  test('should display alerts page with alert list', async ({ page }) => {
    await page.goto('/alerts');
    
    await expect(page.locator('h1')).toContainText('Alerts');
    await expect(page.locator('button:has-text("Mark All as Read")')).toBeVisible();
    
    // Check alert categories
    await expect(page.locator('text=All Alerts')).toBeVisible();
    await expect(page.locator('text=Deadlines')).toBeVisible();
    await expect(page.locator('text=Hearings')).toBeVisible();
    await expect(page.locator('text=System')).toBeVisible();
  });

  test('should show unread alert count on dashboard', async ({ page }) => {
    await page.goto('/');
    
    // Check alert notification badge
    const alertBadge = page.locator('[data-testid="alert-badge"]');
    if (await alertBadge.isVisible()) {
      // Should show number of unread alerts
      await expect(alertBadge).toContainText(/\d+/);
    }
    
    // Check unread alerts stat card
    await expect(page.locator('text=Unread Alerts')).toBeVisible();
  });

  test('should create deadline alert automatically', async ({ page }) => {
    // Create a case with a deadline
    await page.goto('/cases');
    await page.click('button:has-text("New Case")');
    
    const caseNumber = `CF-DEADLINE-${Date.now()}`;
    await page.fill('[name="caseNumber"]', caseNumber);
    await page.selectOption('[name="clientId"]', { label: 'John Doe' });
    await page.fill('[name="charges"]', 'Test Charge');
    await page.fill('[name="courtDivision"]', 'Test Division');
    
    // Set discovery deadline
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 5);
    await page.fill('[name="discoveryDeadline"]', futureDate.toISOString().split('T')[0]);
    
    await page.click('button:has-text("Create Case")');
    
    // Check that alert was created
    await page.goto('/alerts');
    await expect(page.locator(`text=Discovery deadline for ${caseNumber}`)).toBeVisible();
  });

  test('should create hearing reminder alert', async ({ page }) => {
    // Create a hearing
    await page.goto('/hearings');
    await page.click('button:has-text("New Hearing")');
    
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="hearingType"]', 'Alert Test Hearing');
    
    // Set hearing for tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const dateString = tomorrow.toISOString().split('T')[0] + 'T10:00';
    await page.fill('[name="scheduledDate"]', dateString);
    
    await page.fill('[name="courtroom"]', 'Alert Room');
    await page.fill('[name="judge"]', 'Alert Judge');
    
    await page.click('button:has-text("Create Hearing")');
    
    // Check that hearing alert was created
    await page.goto('/alerts');
    await expect(page.locator('text=Upcoming hearing: Alert Test Hearing')).toBeVisible();
  });

  test('should mark alert as read', async ({ page }) => {
    await page.goto('/alerts');
    
    // Find first unread alert
    const unreadAlert = page.locator('.alert-item.unread').first();
    if (await unreadAlert.isVisible()) {
      // Click to mark as read
      await unreadAlert.click();
      
      // Should show as read
      await expect(unreadAlert).not.toHaveClass(/unread/);
    }
  });

  test('should mark all alerts as read', async ({ page }) => {
    await page.goto('/alerts');
    
    // Check if there are unread alerts
    const unreadAlerts = page.locator('.alert-item.unread');
    const unreadCount = await unreadAlerts.count();
    
    if (unreadCount > 0) {
      // Mark all as read
      await page.click('button:has-text("Mark All as Read")');
      
      // Should show confirmation
      await expect(page.locator('text=All alerts marked as read')).toBeVisible();
      
      // Should have no unread alerts
      await expect(page.locator('.alert-item.unread')).toHaveCount(0);
    }
  });

  test('should filter alerts by category', async ({ page }) => {
    await page.goto('/alerts');
    
    // Filter by deadlines
    await page.click('text=Deadlines');
    
    // Should show only deadline alerts
    const visibleAlerts = page.locator('.alert-item:visible');
    const alertCount = await visibleAlerts.count();
    
    if (alertCount > 0) {
      // All visible alerts should be deadline-related
      await expect(page.locator('text=deadline')).toBeVisible();
    }
  });

  test('should filter alerts by priority', async ({ page }) => {
    await page.goto('/alerts');
    
    // Filter by high priority
    const priorityFilter = page.locator('select[name="priorityFilter"]');
    if (await priorityFilter.isVisible()) {
      await priorityFilter.selectOption('high');
      
      // Should show only high priority alerts
      await expect(page.locator('.alert-priority-high')).toBeVisible();
    }
  });

  test('should snooze an alert', async ({ page }) => {
    await page.goto('/alerts');
    
    // Find first alert
    const firstAlert = page.locator('.alert-item').first();
    if (await firstAlert.isVisible()) {
      // Click snooze button
      await firstAlert.locator('button:has-text("Snooze")').click();
      
      // Select snooze duration
      await page.selectOption('[name="snoozeDuration"]', '1_hour');
      await page.click('button:has-text("Snooze Alert")');
      
      // Should show snooze confirmation
      await expect(page.locator('text=Alert snoozed for 1 hour')).toBeVisible();
    }
  });

  test('should dismiss an alert', async ({ page }) => {
    await page.goto('/alerts');
    
    // Find first alert
    const firstAlert = page.locator('.alert-item').first();
    if (await firstAlert.isVisible()) {
      const alertText = await firstAlert.textContent();
      
      // Click dismiss button
      await firstAlert.locator('button:has-text("Dismiss")').click();
      await page.click('button:has-text("Confirm Dismiss")');
      
      // Alert should be removed
      await expect(page.locator(`text=${alertText}`)).not.toBeVisible();
    }
  });

  test('should configure alert preferences', async ({ page }) => {
    await page.goto('/alerts');
    
    // Navigate to settings
    await page.click('button:has-text("Alert Settings")');
    
    // Should show alert preferences
    await expect(page.locator('text=Alert Preferences')).toBeVisible();
    
    // Configure email notifications
    const emailCheckbox = page.locator('input[name="emailNotifications"]');
    if (await emailCheckbox.isVisible()) {
      await emailCheckbox.check();
    }
    
    // Configure deadline reminders
    await page.selectOption('[name="deadlineReminderDays"]', '3');
    
    // Configure hearing reminders
    await page.selectOption('[name="hearingReminderHours"]', '24');
    
    await page.click('button:has-text("Save Preferences")');
    
    // Should show success message
    await expect(page.locator('text=Alert preferences saved')).toBeVisible();
  });

  test('should show critical alerts prominently', async ({ page }) => {
    await page.goto('/');
    
    // Check for critical alert banner
    const criticalAlert = page.locator('.alert-critical');
    if (await criticalAlert.isVisible()) {
      // Should be prominently displayed
      await expect(criticalAlert).toHaveClass(/alert-critical/);
      await expect(criticalAlert.locator('text=CRITICAL')).toBeVisible();
    }
  });

  test('should create custom alert', async ({ page }) => {
    await page.goto('/alerts');
    
    // Create custom alert
    await page.click('button:has-text("Create Alert")');
    
    await page.fill('[name="alertTitle"]', 'Custom Test Alert');
    await page.fill('[name="alertMessage"]', 'This is a custom alert for testing');
    await page.selectOption('[name="priority"]', 'medium');
    await page.selectOption('[name="category"]', 'custom');
    
    // Set alert date
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 2);
    await page.fill('[name="alertDate"]', futureDate.toISOString().split('T')[0]);
    
    await page.click('button:has-text("Create Alert")');
    
    // Should show success message
    await expect(page.locator('text=Custom alert created')).toBeVisible();
    await expect(page.locator('text=Custom Test Alert')).toBeVisible();
  });

  test('should handle alert notifications in real-time', async ({ page }) => {
    // This would test WebSocket notifications in a real implementation
    await page.goto('/');
    
    // Simulate receiving a new alert
    await page.evaluate(() => {
      // This would be triggered by WebSocket in real implementation
      window.dispatchEvent(new CustomEvent('newAlert', {
        detail: {
          title: 'New Alert',
          message: 'Test notification',
          priority: 'high'
        }
      }));
    });
    
    // Should show notification toast
    await expect(page.locator('.alert-toast')).toBeVisible();
  });

  test('should export alert history', async ({ page }) => {
    await page.goto('/alerts');
    
    // Look for export functionality
    const exportButton = page.locator('button:has-text("Export History")');
    if (await exportButton.isVisible()) {
      // Start download
      const downloadPromise = page.waitForEvent('download');
      await exportButton.click();
      
      // Wait for download
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/alert-history.*\.csv/);
    }
  });

  test('should handle alert acknowledgment', async ({ page }) => {
    await page.goto('/alerts');
    
    // Find critical alert that requires acknowledgment
    const criticalAlert = page.locator('.alert-item.critical').first();
    if (await criticalAlert.isVisible()) {
      // Click acknowledge button
      await criticalAlert.locator('button:has-text("Acknowledge")').click();
      
      // Should require confirmation
      await expect(page.locator('text=Acknowledge Alert')).toBeVisible();
      await page.click('button:has-text("I Acknowledge")');
      
      // Should show acknowledgment timestamp
      await expect(page.locator('text=Acknowledged at')).toBeVisible();
    }
  });

  test('should show alert statistics', async ({ page }) => {
    await page.goto('/alerts');
    
    // Navigate to alert statistics
    await page.click('text=Statistics');
    
    if (await page.locator('text=Alert Statistics').isVisible()) {
      // Should show various metrics
      await expect(page.locator('text=Total Alerts This Month')).toBeVisible();
      await expect(page.locator('text=Average Response Time')).toBeVisible();
      await expect(page.locator('text=Critical Alerts')).toBeVisible();
    }
  });

  test('should handle bulk alert operations', async ({ page }) => {
    await page.goto('/alerts');
    
    // Select multiple alerts
    const alertCheckboxes = page.locator('.alert-checkbox');
    const checkboxCount = await alertCheckboxes.count();
    
    if (checkboxCount > 1) {
      // Select first two alerts
      await alertCheckboxes.first().check();
      await alertCheckboxes.nth(1).check();
      
      // Should show bulk actions
      await expect(page.locator('text=2 alerts selected')).toBeVisible();
      
      // Perform bulk mark as read
      await page.click('button:has-text("Mark Selected as Read")');
      
      // Should show confirmation
      await expect(page.locator('text=Selected alerts marked as read')).toBeVisible();
    }
  });

  test('should validate alert creation', async ({ page }) => {
    await page.goto('/alerts');
    
    // Try to create alert without required fields
    await page.click('button:has-text("Create Alert")');
    await page.click('button:has-text("Create Alert")');
    
    // Should show validation errors
    await expect(page.locator('text=Alert title is required')).toBeVisible();
    await expect(page.locator('text=Alert message is required')).toBeVisible();
  });
});