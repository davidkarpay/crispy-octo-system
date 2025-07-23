// @ts-check
const { defineConfig, devices } = require('@playwright/test');

/**
 * Playwright E2E Testing Configuration for Second Chair
 * 
 * Tests critical user journeys for legal case management:
 * - Attorney login and authentication
 * - Client management workflows  
 * - Case creation and management
 * - Document upload and processing
 * - AI-powered legal research
 * - Court hearing management
 */

module.exports = defineConfig({
  testDir: './tests',
  
  /* Run tests in files in parallel */
  fullyParallel: true,
  
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: [
    ['html'],
    ['junit', { outputFile: 'test-results/e2e-results.xml' }],
    ['json', { outputFile: 'test-results/e2e-results.json' }]
  ],
  
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  use: {
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: process.env.BASE_URL || 'http://localhost:3000',
    
    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
    
    /* Take screenshot on failure */
    screenshot: 'only-on-failure',
    
    /* Record video on failure */
    video: 'retain-on-failure',
    
    /* Global timeout for each action */
    actionTimeout: 10000,
    
    /* Global timeout for navigation */
    navigationTimeout: 30000,
  },

  /* Configure projects for major browsers */
  projects: [
    /* Setup project to initialize test data */
    {
      name: 'setup',
      testMatch: 'setup/**/*.js',
    },
    
    {
      name: 'Desktop Chrome',
      use: { 
        ...devices['Desktop Chrome'],
        // Use previous setup
        dependencies: ['setup'],
      },
    },

    {
      name: 'Desktop Firefox',
      use: { 
        ...devices['Desktop Firefox'],
        dependencies: ['setup'],
      },
    },

    {
      name: 'Desktop Safari',
      use: { 
        ...devices['Desktop Safari'],
        dependencies: ['setup'],
      },
    },

    /* Mobile testing for future mobile support */
    {
      name: 'Mobile Chrome',
      use: { ...devices['Pixel 5'] },
    },
    {
      name: 'Mobile Safari',
      use: { ...devices['iPhone 12'] },
    },

    /* Accessibility testing */
    {
      name: 'Accessibility Tests',
      testMatch: 'accessibility/**/*.js',
      use: { ...devices['Desktop Chrome'] },
    },

    /* Security-focused E2E tests */
    {
      name: 'Security Tests',
      testMatch: 'security/**/*.js',
      use: { ...devices['Desktop Chrome'] },
    },
  ],

  /* Run your local dev server before starting the tests */
  webServer: process.env.CI ? undefined : {
    command: 'docker-compose -f docker-compose.e2e.yml up',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
  
  /* Global setup and teardown */
  globalSetup: require.resolve('./setup/global-setup.js'),
  globalTeardown: require.resolve('./setup/global-teardown.js'),
  
  /* Output directories */
  outputDir: 'test-results/',
  
  /* Expect timeout */
  expect: {
    timeout: 10000,
  },

  /* Test timeout */
  timeout: 60000,
});