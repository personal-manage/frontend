import babel from '@rolldown/plugin-babel';
import react, { reactCompilerPreset } from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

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
  };
});
