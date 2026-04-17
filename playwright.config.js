// @ts-check
const baseConfig = require('./tests/playwright.config');

/**
 * Root-level Playwright config that references ./tests/playwright.config.js
 * @see https://playwright.dev/docs/test-configuration
 */
module.exports = {
  ...baseConfig,
  testDir: './tests/specs',
  outputDir: './tests/test-results',
};