import { defineConfig, devices } from '@playwright/test';
import { loadEnv } from 'vite';

// 개발 서버(5173)가 켜져 있어도 겹치지 않는 포트에 빌드 결과를 띄운다. 포트는 환경 변수 E2E_PORT로 바꾼다.
const { E2E_PORT = '18173' } = loadEnv('', false, 'E2E_');
if (!/^\d+$/.test(E2E_PORT) || Number(E2E_PORT) < 1024 || Number(E2E_PORT) > 65535) {
  throw new Error(`E2E_PORT는 1024~65535의 정수여야 합니다: "${E2E_PORT}"`);
}
const port = Number(E2E_PORT);
const baseURL = `http://localhost:${port}`;

export default defineConfig({
  testDir: 'e2e',
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], baseURL, locale: 'ko-KR', screenshot: 'only-on-failure' },
  webServer: {
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    // url로 기다리면 빌드하는 사이에 같은 포트를 잡은 다른 앱을 시험할 수 있어, 직접 띄운 서버의 출력을 기다린다.
    wait: { stdout: /Local:/ },
  },
});
