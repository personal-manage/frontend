import type { RouteObject } from 'react-router';
import { queryClient } from '@/shared/api/queryClient';
import { journalListQuery, journalQuery } from './api';
import { JournalDetailPage } from './JournalDetailPage';
import { JournalListPage } from './JournalListPage';
import { JournalNewPage } from './JournalNewPage';
import { readJournalSearch } from './schema';

export const stocksRoutes: RouteObject[] = [
  {
    path: 'stocks/journals',
    loader: async ({ request }) => {
      const search = readJournalSearch(new URL(request.url).searchParams);
      await queryClient.query({ ...journalListQuery(search), staleTime: 'static' });
      return null;
    },
    Component: JournalListPage,
  },
  { path: 'stocks/journals/new', Component: JournalNewPage },
  {
    path: 'stocks/journals/:journalId',
    loader: async ({ params: { journalId = '' } }) => {
      await queryClient.query({ ...journalQuery(journalId), staleTime: 'static' });
      return null;
    },
    Component: JournalDetailPage,
  },
];
