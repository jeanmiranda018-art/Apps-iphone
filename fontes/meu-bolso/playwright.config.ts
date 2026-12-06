import { defineConfig, devices } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';

// usa o Chromium já instalado no ambiente, se houver
const dir = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
const chromiumDir = existsSync(dir) ? readdirSync(dir).find((d) => /^chromium-\d+/.test(d)) : undefined;
const exe = chromiumDir ? `${dir}/${chromiumDir}/chrome-linux64/chrome` : undefined;
const launchOptions = exe && existsSync(exe) ? { executablePath: exe } : {};

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  outputDir: 'test-results',
  use: { baseURL: 'http://localhost:4173', locale: 'pt-BR', timezoneId: 'America/Araguaina', launchOptions },
  webServer: { command: 'npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: true },
  projects: [
    { name: 'iphone-13-pro', use: { ...devices['iPhone 13 Pro'], browserName: 'chromium', viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 } },
    { name: 'iphone-16', use: { ...devices['iPhone 13 Pro'], browserName: 'chromium', viewport: { width: 393, height: 852 }, deviceScaleFactor: 3 } },
    { name: 'android', use: { ...devices['Pixel 7'], browserName: 'chromium' } },
    { name: 'computador', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 860 } } },
  ],
});
