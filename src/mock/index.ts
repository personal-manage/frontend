import { readCandles } from './candles';
import { MISTAKE_TYPES } from './examples';
import {
  createJournal,
  listJournals,
  readJournal,
  updateJournal,
  writtenTrades,
} from './journals';
import { fail } from './responses';
import { listTrades } from './trades';

/** 개발 화면에서 서버 대신 응답한다. 형식과 규칙은 `docs/api/stocks.md`를 따른다. */
export async function respond(request: Request): Promise<Response> {
  const { pathname, searchParams } = new URL(request.url);
  const route = `${request.method} ${pathname}`;
  switch (route) {
    case 'GET /api/stocks/journals':
      return listJournals(searchParams);
    case 'POST /api/stocks/journals':
      return createJournal(await request.json());
    case 'GET /api/stocks/trades':
      return listTrades(searchParams, writtenTrades());
    case 'GET /api/stocks/candles':
      return readCandles(searchParams);
    case 'GET /api/common-codes/MISTAKE_TYPE':
      return Response.json(MISTAKE_TYPES);
  }
  const one = /^(GET|PUT) \/api\/stocks\/journals\/([^/]+)$/.exec(route);
  const [, method, journalId = ''] = one ?? [];
  if (method === 'GET') return readJournal(journalId);
  if (method === 'PUT') return updateJournal(journalId, await request.json());
  return fail(404, '없는 주소입니다.');
}
