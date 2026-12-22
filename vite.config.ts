import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  // 개발 서버의 /api 요청을 백엔드로 넘긴다. 주소는 API_PROXY_TARGET으로 바꾼다.
  const { API_PROXY_TARGET = 'http://localhost:8081' } = loadEnv(mode, '.', 'API_');

  return {
    plugins: [react(), babel({ presets: [reactCompilerPreset()] })],
    resolve: { tsconfigPaths: true },
    server: {
      port: 5173,
      proxy: { '/api': { target: API_PROXY_TARGET, changeOrigin: true } },
    },
    test: {
      environment: 'happy-dom',
      setupFiles: './src/test/setup.ts',
      coverage: {
        include: ['src/**/*.{ts,tsx}'],
        exclude: ['src/**/*.test.{ts,tsx}', 'src/test/**', 'src/main.tsx'],
        thresholds: { perFile: true, statements: 80, branches: 80, functions: 80, lines: 80 },
      },
    },
  };
});
