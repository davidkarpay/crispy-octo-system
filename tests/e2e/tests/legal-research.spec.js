// @ts-check
const { test, expect } = require('@playwright/test');

test.describe('Legal Research System', () => {
  test.beforeEach(async ({ page }) => {
    // Login before each test
    await page.goto('/login');
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    await expect(page).toHaveURL('/');
  });

  test('should display research page with search interface', async ({ page }) => {
    await page.goto('/research');
    
    await expect(page.locator('h1')).toContainText('Legal Research');
    await expect(page.locator('[placeholder="Enter your legal question..."]')).toBeVisible();
    await expect(page.locator('button:has-text("Search")')).toBeVisible();
    
    // Check research categories
    await expect(page.locator('text=Case Law')).toBeVisible();
    await expect(page.locator('text=Statutes')).toBeVisible();
    await expect(page.locator('text=Regulations')).toBeVisible();
  });

  test('should perform basic legal research query', async ({ page }) => {
    await page.goto('/research');
    
    // Enter research query
    const searchQuery = 'Florida theft statute elements';
    await page.fill('[placeholder="Enter your legal question..."]', searchQuery);
    await page.click('button:has-text("Search")');
    
    // Should show loading state
    await expect(page.locator('text=Searching legal databases...')).toBeVisible();
    
    // Wait for results (with longer timeout for AI processing)
    await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    
    // Should show relevant results
    await expect(page.locator('text=theft')).toBeVisible();
    await expect(page.locator('text=Florida')).toBeVisible();
  });

  test('should filter research results by source type', async ({ page }) => {
    await page.goto('/research');
    
    // Perform search
    await page.fill('[placeholder="Enter your legal question..."]', 'criminal procedure');
    await page.click('button:has-text("Search")');
    
    await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    
    // Apply source filter
    const sourceFilter = page.locator('select[name="sourceFilter"]');
    if (await sourceFilter.isVisible()) {
      await sourceFilter.selectOption('case_law');
      
      // Should update results
      await expect(page.locator('text=Case Law Results')).toBeVisible();
    }
  });

  test('should filter research results by jurisdiction', async ({ page }) => {
    await page.goto('/research');
    
    // Perform search
    await page.fill('[placeholder="Enter your legal question..."]', 'drug possession defense');
    await page.click('button:has-text("Search")');
    
    await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    
    // Apply jurisdiction filter
    const jurisdictionFilter = page.locator('select[name="jurisdictionFilter"]');
    if (await jurisdictionFilter.isVisible()) {
      await jurisdictionFilter.selectOption('florida');
      
      // Should update results to Florida-specific
      await expect(page.locator('text=Florida')).toBeVisible();
    }
  });

  test('should save research results', async ({ page }) => {
    await page.goto('/research');
    
    // Perform search
    await page.fill('[placeholder="Enter your legal question..."]', 'Miranda rights waiver');
    await page.click('button:has-text("Search")');
    
    await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    
    // Save first result
    const saveButton = page.locator('button:has-text("Save")').first();
    if (await saveButton.isVisible()) {
      await saveButton.click();
      
      // Should show save confirmation
      await expect(page.locator('text=Research saved successfully')).toBeVisible();
    }
  });

  test('should view saved research', async ({ page }) => {
    await page.goto('/research');
    
    // Navigate to saved research tab
    await page.click('text=Saved Research');
    
    // Should show saved research items
    await expect(page.locator('text=Your Saved Research')).toBeVisible();
    
    // If saved items exist, should be able to view them
    const savedItem = page.locator('.saved-research-item').first();
    if (await savedItem.isVisible()) {
      await savedItem.click();
      
      // Should display saved research details
      await expect(page.locator('text=Research Details')).toBeVisible();
    }
  });

  test('should use research in case context', async ({ page }) => {
    // Navigate to a case first
    await page.goto('/');
    const caseLink = page.locator('text=CF-2024-E2E').first();
    
    if (await caseLink.isVisible()) {
      await caseLink.click();
      
      // Go to Research tab within case
      await page.click('text=Research');
      
      // Should show case-specific research interface
      await expect(page.locator('text=Legal Research')).toBeVisible();
      await expect(page.locator('text=Related to CF-2024-E2E')).toBeVisible();
      
      // Perform case-specific research
      await page.fill('[placeholder="Research question for this case..."]', 'theft defense strategies');
      await page.click('button:has-text("Research")');
      
      await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    }
  });

  test('should create research memo', async ({ page }) => {
    await page.goto('/research');
    
    // Navigate to memos section
    await page.click('text=Research Memos');
    await page.click('button:has-text("New Memo")');
    
    // Fill memo form
    const memoTitle = `Research Memo ${Date.now()}`;
    await page.fill('[name="memoTitle"]', memoTitle);
    await page.selectOption('[name="caseId"]', { label: 'CF-2024-E2E' });
    await page.fill('[name="researchQuestion"]', 'What are the elements of theft in Florida?');
    await page.fill('[name="findings"]', 'Florida Statute 812.014 defines theft...');
    await page.fill('[name="conclusion"]', 'Based on the research, the prosecution must prove...');
    
    await page.click('button:has-text("Save Memo")');
    
    // Should show success message
    await expect(page.locator('text=Research memo saved successfully')).toBeVisible();
    await expect(page.locator(`text=${memoTitle}`)).toBeVisible();
  });

  test('should search within case law', async ({ page }) => {
    await page.goto('/research');
    
    // Select case law category
    await page.click('text=Case Law');
    
    // Should show case law search interface
    await expect(page.locator('text=Case Law Search')).toBeVisible();
    
    // Search for specific cases
    await page.fill('[name="caseSearch"]', 'State v. Smith');
    await page.click('button:has-text("Search Cases")');
    
    // Should show case results
    await expect(page.locator('text=Case Results')).toBeVisible({ timeout: 20000 });
  });

  test('should search within statutes', async ({ page }) => {
    await page.goto('/research');
    
    // Select statutes category
    await page.click('text=Statutes');
    
    // Should show statute search interface
    await expect(page.locator('text=Statute Search')).toBeVisible();
    
    // Search for specific statutes
    await page.fill('[name="statuteSearch"]', 'Florida Statute 812');
    await page.click('button:has-text("Search Statutes")');
    
    // Should show statute results
    await expect(page.locator('text=Statute Results')).toBeVisible({ timeout: 20000 });
  });

  test('should use AI legal assistant', async ({ page }) => {
    await page.goto('/research');
    
    // Navigate to AI assistant
    await page.click('text=AI Assistant');
    
    // Should show AI chat interface
    await expect(page.locator('text=Legal AI Assistant')).toBeVisible();
    await expect(page.locator('[placeholder="Ask a legal question..."]')).toBeVisible();
    
    // Ask AI question
    await page.fill('[placeholder="Ask a legal question..."]', 'What is the burden of proof in criminal cases?');
    await page.click('button:has-text("Ask")');
    
    // Should show AI response
    await expect(page.locator('text=In criminal cases, the burden of proof')).toBeVisible({ timeout: 20000 });
  });

  test('should cite legal sources properly', async ({ page }) => {
    await page.goto('/research');
    
    // Perform search
    await page.fill('[placeholder="Enter your legal question..."]', 'hearsay exceptions');
    await page.click('button:has-text("Search")');
    
    await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    
    // Click on a result to view details
    const firstResult = page.locator('.research-result').first();
    if (await firstResult.isVisible()) {
      await firstResult.click();
      
      // Should show proper legal citation
      await expect(page.locator('text=Citation:')).toBeVisible();
      await expect(page.locator('text=F.3d')).toBeVisible();
    }
  });

  test('should export research results', async ({ page }) => {
    await page.goto('/research');
    
    // Perform search
    await page.fill('[placeholder="Enter your legal question..."]', 'constitutional rights');
    await page.click('button:has-text("Search")');
    
    await expect(page.locator('text=Research Results')).toBeVisible({ timeout: 30000 });
    
    // Export results
    const exportButton = page.locator('button:has-text("Export Results")');
    if (await exportButton.isVisible()) {
      const downloadPromise = page.waitForEvent('download');
      await exportButton.click();
      
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/research-results.*\.pdf/);
    }
  });

  test('should handle research history', async ({ page }) => {
    await page.goto('/research');
    
    // Navigate to research history
    await page.click('text=Research History');
    
    // Should show previous research queries
    await expect(page.locator('text=Recent Research')).toBeVisible();
    
    // If history exists, should be able to view previous research
    const historyItem = page.locator('.research-history-item').first();
    if (await historyItem.isVisible()) {
      await historyItem.click();
      
      // Should reload previous research results
      await expect(page.locator('text=Research Results')).toBeVisible();
    }
  });

  test('should validate research input', async ({ page }) => {
    await page.goto('/research');
    
    // Try to search with empty query
    await page.click('button:has-text("Search")');
    
    // Should show validation error
    await expect(page.locator('text=Please enter a research question')).toBeVisible();
    
    // Try with too short query
    await page.fill('[placeholder="Enter your legal question..."]', 'a');
    await page.click('button:has-text("Search")');
    
    // Should show minimum length error
    await expect(page.locator('text=Research question must be at least 3 characters')).toBeVisible();
  });

  test('should handle research errors gracefully', async ({ page }) => {
    // Simulate network error
    await page.route('**/api/research/**', route => {
      route.abort('failed');
    });
    
    await page.goto('/research');
    
    // Attempt research
    await page.fill('[placeholder="Enter your legal question..."]', 'network error test');
    await page.click('button:has-text("Search")');
    
    // Should show error message
    await expect(page.locator('text=Research service unavailable')).toBeVisible({ timeout: 10000 });
  });
});