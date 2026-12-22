import { http as mock, HttpResponse } from 'msw';
import { expect, test } from 'vitest';
import { server } from '@/test/server';
import { http } from './http';

test('요청을 /api 아래로 보낸다', async () => {
  server.use(mock.get('*/api/ping', () => HttpResponse.json({ ok: true })));
  const { data } = await http.get<unknown>('/ping');
  expect(data).toEqual({ ok: true });
});
