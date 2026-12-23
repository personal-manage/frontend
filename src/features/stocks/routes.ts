import type { RouteObject } from 'react-router';
import { queryClient } from '@/shared/api/queryClient';
import { journalListQuery } from './api';
import { JournalListPage } from './JournalListPage';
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
];
