// @vitest-environment node
import { afterEach, expect, test, vi } from 'vitest';
import viteConfig from '../vite.config';

afterEach(() => vi.unstubAllEnvs());

async function apiProxy() {
  const config = await viteConfig({ command: 'serve', mode: 'development' });
  return config.server?.proxy?.['/api'];
}

test('API_PROXY_TARGET이 없으면 /api를 8081 포트로 넘긴다', async () => {
  vi.stubEnv('API_PROXY_TARGET', undefined);
  expect(await apiProxy()).toMatchObject({ target: 'http://localhost:8081' });
});

test('API_PROXY_TARGET이 있으면 /api를 그 주소로 넘긴다', async () => {
  vi.stubEnv('API_PROXY_TARGET', 'http://localhost:3000');
  expect(await apiProxy()).toMatchObject({ target: 'http://localhost:3000' });
});
