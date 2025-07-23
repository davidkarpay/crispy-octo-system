// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Authentication System', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/login');
  });

  test('should display login form', async ({ page }) => {
    await expect(page).toHaveTitle(/Second Chair/);
    
    await expect(page.locator('h1')).toContainText('Second Chair');
    await expect(page.locator('h2')).toContainText('Sign in to your account');
    
    await expect(page.locator('[placeholder="Email address"]')).toBeVisible();
    await expect(page.locator('[placeholder="Password"]')).toBeVisible();
    await expect(page.locator('button:has-text("Sign In")')).toBeVisible();
  });

  test('should show validation errors for empty form', async ({ page }) => {
    await page.click('button:has-text("Sign In")');
    
    await expect(page.locator('text=Email is required')).toBeVisible();
    await expect(page.locator('text=Password is required')).toBeVisible();
  });

  test('should show error for invalid email format', async ({ page }) => {
    await page.fill('[placeholder="Email address"]', 'invalid-email');
    await page.fill('[placeholder="Password"]', 'password123');
    await page.click('button:has-text("Sign In")');
    
    await expect(page.locator('text=Please enter a valid email')).toBeVisible();
  });

  test('should show error for invalid credentials', async ({ page }) => {
    await page.fill('[placeholder="Email address"]', 'nonexistent@example.com');
    await page.fill('[placeholder="Password"]', 'wrongpassword');
    await page.click('button:has-text("Sign In")');
    
    // Wait for error toast or message
    await expect(page.locator('text=Invalid credentials')).toBeVisible({ timeout: 5000 });
  });

  test('should successfully login with valid credentials', async ({ page }) => {
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    
    // Should redirect to dashboard
    await expect(page).toHaveURL('/');
    await expect(page.locator('text=Dashboard')).toBeVisible();
    await expect(page.locator('text=Test Attorney')).toBeVisible();
  });

  test('should switch to registration mode', async ({ page }) => {
    await page.click('text=Don\'t have an account? Sign up');
    
    await expect(page.locator('h2')).toContainText('Create your account');
    await expect(page.locator('[placeholder="First name"]')).toBeVisible();
    await expect(page.locator('[placeholder="Last name"]')).toBeVisible();
    await expect(page.locator('[placeholder="Bar number (optional)"]')).toBeVisible();
    await expect(page.locator('button:has-text("Create Account")')).toBeVisible();
  });

  test('should validate registration form', async ({ page }) => {
    await page.click('text=Don\'t have an account? Sign up');
    await page.click('button:has-text("Create Account")');
    
    await expect(page.locator('text=First name is required')).toBeVisible();
    await expect(page.locator('text=Last name is required')).toBeVisible();
    await expect(page.locator('text=Email is required')).toBeVisible();
    await expect(page.locator('text=Password is required')).toBeVisible();
  });

  test('should validate password strength in registration', async ({ page }) => {
    await page.click('text=Don\'t have an account? Sign up');
    
    await page.fill('[placeholder="First name"]', 'Test');
    await page.fill('[placeholder="Last name"]', 'User');
    await page.fill('[placeholder="Email address"]', 'test@example.com');
    await page.fill('[placeholder="Password"]', 'weak');
    
    await page.click('button:has-text("Create Account")');
    
    await expect(page.locator('text=Password must be at least 8 characters')).toBeVisible();
  });

  test('should logout successfully', async ({ page }) => {
    // Login first
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
    
    // Logout
    await page.click('[title="Logout"]');
    
    // Should redirect to login
    await expect(page).toHaveURL('/login');
    await expect(page.locator('h2')).toContainText('Sign in to your account');
  });

  test('should preserve login state on page refresh', async ({ page }) => {
    // Login
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
    
    // Refresh page
    await page.reload();
    
    // Should still be logged in
    await expect(page).toHaveURL('/');
    await expect(page.locator('text=Dashboard')).toBeVisible();
  });

  test('should redirect unauthenticated users to login', async ({ page }) => {
    // Try to access protected route
    await page.goto('/clients');
    
    // Should redirect to login
    await expect(page).toHaveURL('/login');
  });

  test('should handle authentication errors gracefully', async ({ page }) => {
    // Simulate network error
    await page.route('**/api/auth/login', route => {
      route.abort('failed');
    });
    
    await page.fill('[placeholder="Email address"]', 'test@example.com');
    await page.fill('[placeholder="Password"]', 'password123');
    await page.click('button:has-text("Sign In")');
    
    // Should show network error message
    await expect(page.locator('text=Network error')).toBeVisible({ timeout: 5000 });
  });

  test('should show loading state during authentication', async ({ page }) => {
    // Delay the response
    await page.route('**/api/auth/login', async route => {
      await new Promise(resolve => setTimeout(resolve, 1000));
      route.continue();
    });
    
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    
    // Should show loading spinner
    await expect(page.locator('.animate-spin')).toBeVisible();
  });

  test('should remember login preference', async ({ page }) => {
    // This would test "Remember me" functionality if implemented
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    
    // Check remember me if available
    const rememberCheckbox = page.locator('input[type="checkbox"]');
    if (await rememberCheckbox.isVisible()) {
      await rememberCheckbox.check();
    }
    
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
  });
});