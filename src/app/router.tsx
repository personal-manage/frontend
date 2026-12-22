import Typography from '@mui/material/Typography';
import { createBrowserRouter } from 'react-router';

// 화면은 디자인 방향을 정한 뒤 추가한다. 지금은 실행 확인용 자리만 둔다.
export const router = createBrowserRouter([
  { path: '/', element: <Typography component="h1">통합 관리 프로그램</Typography> },
]);
