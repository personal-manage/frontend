import { defineConfig, devices } from '@playwright/test';

// 개발 서버(5173)가 켜져 있어도 겹치지 않는 포트에 빌드 결과를 띄운다.
const baseURL = 'http://localhost:18173';

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL, locale: 'ko-KR', screenshot: 'only-on-failure' },
  webServer: {
    command: 'npm run build && npm run preview -- --port 18173 --strictPort',
    url: baseURL,
    reuseExistingServer: false,
  },
});
