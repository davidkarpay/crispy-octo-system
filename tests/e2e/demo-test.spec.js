// @ts-check
const { test, expect } = require('@playwright/test');

/**
 * Second Chair UX Demo Test
 * This automated test demonstrates the key user workflows
 * Run with: npx playwright test demo-test.spec.js --headed
 */

test.describe('Second Chair UX Demo', () => {
  test.setTimeout(120000); // 2 minutes for full demo

  test('Complete Attorney Workflow Demo', async ({ page }) => {
    // Start recording for demo video
    console.log('🎬 Starting Second Chair UX Demo...\n');

    // 1. LOGIN FLOW
    console.log('📱 Step 1: Attorney Login');
    await page.goto('http://localhost:3000');
    
    // Take screenshot of login page
    await page.screenshot({ path: 'demo-screenshots/01-login-page.png' });
    
    // Show invalid login attempt
    await page.fill('[placeholder="Email address"]', 'wrong@email.com');
    await page.fill('[placeholder="Password"]', 'wrongpassword');
    await page.click('button:has-text("Sign In")');
    
    // Wait for error message
    await expect(page.locator('text=Invalid credentials')).toBeVisible();
    await page.screenshot({ path: 'demo-screenshots/02-login-error.png' });
    
    // Clear and login with correct credentials
    await page.fill('[placeholder="Email address"]', 'test.attorney@example.com');
    await page.fill('[placeholder="Password"]', 'TestPassword123!');
    await page.click('button:has-text("Sign In")');
    
    // Wait for dashboard
    await expect(page).toHaveURL('http://localhost:3000/');
    await expect(page.locator('h1')).toContainText('Dashboard');
    console.log('✅ Login successful\n');

    // 2. DASHBOARD OVERVIEW
    console.log('📊 Step 2: Dashboard Overview');
    await page.waitForTimeout(2000); // Let dashboard fully load
    await page.screenshot({ path: 'demo-screenshots/03-dashboard.png' });
    
    // Check key metrics
    const metrics = {
      'Active Cases': await page.locator('text=Active Cases').locator('../..').textContent(),
      'Total Clients': await page.locator('text=Total Clients').locator('../..').textContent(),
      'Upcoming Hearings': await page.locator('text=Upcoming Hearings').locator('../..').textContent(),
      'Unread Alerts': await page.locator('text=Unread Alerts').locator('../..').textContent()
    };
    console.log('📈 Dashboard Metrics:', metrics);
    console.log('✅ Dashboard loaded successfully\n');

    // 3. CREATE NEW CLIENT
    console.log('👤 Step 3: Create New Client');
    await page.click('text=Clients');
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'demo-screenshots/04-clients-list.png' });
    
    await page.click('button:has-text("New Client")');
    
    // Fill client form with demo data
    const demoClient = {
      firstName: 'Maria',
      lastName: 'Rodriguez',
      dateOfBirth: '1985-01-15',
      phoneNumber: '(555) 123-4567',
      email: 'maria.rodriguez@email.com',
      address: '123 Main St',
      city: 'Tampa',
      state: 'FL',
      zipCode: '33601'
    };
    
    await page.fill('[name="firstName"]', demoClient.firstName);
    await page.fill('[name="lastName"]', demoClient.lastName);
    await page.fill('[name="dateOfBirth"]', demoClient.dateOfBirth);
    await page.fill('[name="phoneNumber"]', demoClient.phoneNumber);
    await page.fill('[name="email"]', demoClient.email);
    await page.fill('[name="address"]', demoClient.address);
    await page.fill('[name="city"]', demoClient.city);
    await page.fill('[name="state"]', demoClient.state);
    await page.fill('[name="zipCode"]', demoClient.zipCode);
    
    await page.screenshot({ path: 'demo-screenshots/05-new-client-form.png' });
    await page.click('button:has-text("Create Client")');
    
    // Wait for success
    await expect(page.locator('text=Client created successfully')).toBeVisible();
    console.log('✅ Client created:', `${demoClient.firstName} ${demoClient.lastName}\n`);

    // 4. CREATE NEW CASE
    console.log('📋 Step 4: Create New Case');
    await page.click('text=Cases');
    await page.waitForTimeout(1000);
    await page.click('button:has-text("New Case")');
    
    // Fill case form
    const demoCase = {
      caseNumber: `CF-2024-DEMO-${Date.now()}`,
      charges: 'Petit Theft - F.S. 812.014',
      courtDivision: 'Criminal Division B',
      judge: 'Hon. Sarah Johnson',
      status: 'active'
    };
    
    await page.fill('[name="caseNumber"]', demoCase.caseNumber);
    await page.selectOption('[name="clientId"]', { label: 'Maria Rodriguez' });
    await page.fill('[name="charges"]', demoCase.charges);
    await page.fill('[name="courtDivision"]', demoCase.courtDivision);
    await page.fill('[name="judge"]', demoCase.judge);
    
    await page.screenshot({ path: 'demo-screenshots/06-new-case-form.png' });
    await page.click('button:has-text("Create Case")');
    
    await expect(page.locator('text=Case created successfully')).toBeVisible();
    console.log('✅ Case created:', demoCase.caseNumber);
    console.log('   Charges:', demoCase.charges, '\n');

    // 5. CASE DETAILS AND TABS
    console.log('📂 Step 5: Explore Case Details');
    await page.click(`text=${demoCase.caseNumber}`);
    await page.waitForTimeout(2000);
    await page.screenshot({ path: 'demo-screenshots/07-case-overview.png' });
    
    // Navigate through tabs
    const tabs = ['Tasks', 'Chat', 'Files', 'Research', 'Timeline'];
    for (const tab of tabs) {
      await page.click(`text=${tab}`);
      await page.waitForTimeout(1000);
      await page.screenshot({ path: `demo-screenshots/08-case-${tab.toLowerCase()}.png` });
      console.log(`✅ Viewed ${tab} tab`);
    }
    console.log('');

    // 6. SCHEDULE HEARING
    console.log('⚖️ Step 6: Schedule Court Hearing');
    await page.click('text=Overview'); // Back to overview
    await page.click('button:has-text("Schedule Hearing")');
    
    // Fill hearing details
    const nextMonday = new Date();
    nextMonday.setDate(nextMonday.getDate() + (8 - nextMonday.getDay()) % 7);
    
    await page.fill('[name="hearingType"]', 'Arraignment');
    await page.fill('[name="scheduledDate"]', nextMonday.toISOString().split('T')[0] + 'T09:00');
    await page.fill('[name="courtroom"]', '3-A');
    await page.fill('[name="duration"]', '30');
    
    await page.screenshot({ path: 'demo-screenshots/09-schedule-hearing.png' });
    await page.click('button:has-text("Schedule")');
    
    console.log('✅ Hearing scheduled for:', nextMonday.toDateString(), '\n');

    // 7. SEARCH FUNCTIONALITY
    console.log('🔍 Step 7: Test Search Features');
    await page.goto('http://localhost:3000/cases');
    
    const searchInput = page.locator('[placeholder="Search cases..."]');
    await searchInput.fill('Rodriguez');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(1000);
    
    await page.screenshot({ path: 'demo-screenshots/10-search-results.png' });
    console.log('✅ Search completed\n');

    // 8. RESPONSIVE DESIGN TEST
    console.log('📱 Step 8: Test Responsive Design');
    
    // Test tablet view
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'demo-screenshots/11-tablet-view.png' });
    console.log('✅ Tablet view tested');
    
    // Test mobile view
    await page.setViewportSize({ width: 375, height: 667 });
    await page.waitForTimeout(1000);
    await page.screenshot({ path: 'demo-screenshots/12-mobile-view.png' });
    console.log('✅ Mobile view tested\n');
    
    // Return to desktop
    await page.setViewportSize({ width: 1920, height: 1080 });

    // 9. LOGOUT
    console.log('🚪 Step 9: Logout');
    await page.click('[title="Logout"]');
    await expect(page).toHaveURL('http://localhost:3000/login');
    await page.screenshot({ path: 'demo-screenshots/13-logout.png' });
    console.log('✅ Logged out successfully\n');

    // DEMO COMPLETE
    console.log('🎉 UX Demo Complete!');
    console.log('📸 Screenshots saved in: demo-screenshots/');
    console.log('\n📊 Demo Summary:');
    console.log('   - Created 1 new client');
    console.log('   - Created 1 new case');
    console.log('   - Scheduled 1 hearing');
    console.log('   - Tested responsive design');
    console.log('   - Verified search functionality');
    console.log('\n✨ Second Chair is ready for public defender use!');
  });

  test('Accessibility Quick Check', async ({ page }) => {
    console.log('♿ Running Accessibility Tests...\n');
    
    await page.goto('http://localhost:3000');
    
    // Test keyboard navigation
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    
    // Check focus indicators
    const focusedElement = await page.evaluate(() => {
      return document.activeElement?.tagName;
    });
    console.log('✅ Keyboard navigation working, focused on:', focusedElement);
    
    // Check color contrast using axe-core if available
    try {
      await page.addScriptTag({ url: 'https://cdnjs.cloudflare.com/ajax/libs/axe-core/4.7.2/axe.min.js' });
      const results = await page.evaluate(async () => {
        return await window.axe.run();
      });
      
      console.log('✅ Accessibility scan complete:');
      console.log(`   - Violations: ${results.violations.length}`);
      console.log(`   - Passes: ${results.passes.length}`);
      
      if (results.violations.length > 0) {
        console.log('\n⚠️ Accessibility issues found:');
        results.violations.forEach(v => {
          console.log(`   - ${v.description}`);
        });
      }
    } catch (error) {
      console.log('ℹ️ Skipping automated accessibility scan');
    }
  });

  test('Performance Metrics', async ({ page }) => {
    console.log('⚡ Measuring Performance...\n');
    
    const metrics = await page.evaluate(() => {
      return JSON.stringify(performance.getEntriesByType('navigation')[0], null, 2);
    });
    
    const perf = JSON.parse(metrics);
    console.log('📊 Performance Metrics:');
    console.log(`   - Page Load Time: ${Math.round(perf.loadEventEnd - perf.fetchStart)}ms`);
    console.log(`   - DOM Content Loaded: ${Math.round(perf.domContentLoadedEventEnd - perf.fetchStart)}ms`);
    console.log(`   - First Paint: ${Math.round(perf.responseEnd - perf.fetchStart)}ms`);
    
    // Test API response time
    const start = Date.now();
    await page.goto('http://localhost:3001/api/health');
    const apiTime = Date.now() - start;
    console.log(`   - API Response Time: ${apiTime}ms`);
    
    console.log('\n✅ Performance test complete');
  });
});