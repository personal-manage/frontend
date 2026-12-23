import { createBrowserRouter, redirect } from 'react-router';
import { stocksRoutes } from '@/features/stocks';
import { Layout } from './Layout';
import { LoadingBar } from './LoadingBar';
import { NotFound, RouteError } from './RouteError';

export const router = createBrowserRouter([
  {
    Component: Layout,
    children: [
      {
        // 레이아웃 안쪽에 두어 불러오는 중과 오류에서도 메뉴가 남는다.
        HydrateFallback: LoadingBar,
        ErrorBoundary: RouteError,
        children: [
          { index: true, loader: () => redirect('/stocks/journals') },
          ...stocksRoutes,
          { path: '*', Component: NotFound },
        ],
      },
    ],
  },
]);
