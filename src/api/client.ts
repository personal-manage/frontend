import axios from 'axios';

// 모든 REST 요청은 이 클라이언트를 거친다. 인증 처리는 백엔드의 로그인 방식이 정해지면 여기에 더한다.
export const apiClient = axios.create({
  baseURL: '/api',
  timeout: 10_000,
});
