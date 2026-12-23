import type { RouteObject } from 'react-router';
import { queryClient } from '@/shared/api/queryClient';
import { journalListQuery, journalQuery } from './api';
import { JournalDetailPage } from './JournalDetailPage';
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
];
