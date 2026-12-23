import Box from '@mui/material/Box';
import LinearProgress from '@mui/material/LinearProgress';

/** 본문 맨 위에 겹쳐 보이는 진행 표시. 자리를 차지하지 않아 내용이 밀리지 않는다. */
export function LoadingBar() {
  return (
    <Box sx={{ position: 'sticky', top: 0, zIndex: 4, height: 0 }}>
      <LinearProgress aria-label="불러오는 중" />
    </Box>
  );
}
