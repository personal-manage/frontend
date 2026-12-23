import type { RouteObject } from 'react-router';
import { JournalListPage } from './JournalListPage';

export const stocksRoutes: RouteObject[] = [
  { path: 'stocks/journals', Component: JournalListPage },
];
