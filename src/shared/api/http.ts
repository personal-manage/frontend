import axios from 'axios';

// 모든 REST 요청은 이 인스턴스를 거친다. 토큰 처리는 로그인 기능을 만들 때 더한다.
export const http = axios.create({
  baseURL: '/api',
  timeout: 10_000,
});
