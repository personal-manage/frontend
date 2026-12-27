import type { RouteObject } from 'react-router';
import { queryClient } from '@/shared/api/queryClient';
import { journalListQuery, journalQuery, tradesQuery } from './api';
import { JournalDetailPage } from './JournalDetailPage';
import { JournalEditPage } from './JournalEditPage';
import { JournalListPage } from './JournalListPage';
import { JournalNewPage } from './JournalNewPage';
import { readJournalSearch } from './schema';

// 받아 둔 것이 있으면 바로 연다. 'static'과 달리, 저장한 뒤 예전 것으로 표시된 것은 새로 받아서 연다.
const UNTIL_SAVED = Infinity;

export const stocksRoutes: RouteObject[] = [
  {
    path: 'stocks/journals',
    loader: async ({ request }) => {
      const search = readJournalSearch(new URL(request.url).searchParams);
      // 목록과 함께 보내되 기다리지 않는다. 실패는 화면이 다시 조회해 알린다.
      queryClient.query(tradesQuery).catch(() => {});
      await queryClient.query({ ...journalListQuery(search), staleTime: UNTIL_SAVED });
      return null;
    },
    Component: JournalListPage,
  },
  { path: 'stocks/journals/new', Component: JournalNewPage },
  {
    path: 'stocks/journals/:journalId',
    loader: async ({ params: { journalId = '' } }) => {
      await queryClient.query({ ...journalQuery(journalId), staleTime: UNTIL_SAVED });
      return null;
    },
    Component: JournalDetailPage,
  },
  {
    path: 'stocks/journals/:journalId/edit',
    loader: async ({ params: { journalId = '' } }) => {
      // 예전 값을 고치기 시작하지 않게 늘 새로 받는다.
      await queryClient.query({ ...journalQuery(journalId), staleTime: 0 });
      return null;
    },
    Component: JournalEditPage,
  },
];
