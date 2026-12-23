import axios from 'axios';

// 모든 REST 요청은 이 인스턴스를 거친다. 토큰 처리는 로그인 기능을 만들 때 더한다.
export const http = axios.create({
  baseURL: '/api',
  timeout: 10_000,
});

/**
 * 서버 대신 `src/mock`이 응답하는지. 개발 서버에서만 켜지고 `VITE_API=server`로 끈다.
 * `import.meta.hot`은 개발 서버에만 있어, 어떤 빌드에도 목이 들어가지 않는다.
 */
export const usesMock = import.meta.hot !== undefined && import.meta.env.VITE_API !== 'server';
if (usesMock) {
  http.defaults.adapter = 'fetch';
  http.defaults.env = {
    ...http.defaults.env,
    fetch: async (input, init) => (await import('@/mock')).respond(new Request(input, init)),
  };
}

/**
 * 서버가 거부한 요청의 응답. 시간 초과와 연결 끊김, 형식이 다른 응답은 null이다.
 * null이면 서버가 요청을 처리했는지 알 수 없다.
 */
export function rejectedResponse(error: unknown): { status: number; data: unknown } | null {
  return axios.isAxiosError<unknown>(error) && error.response ? error.response : null;
}
