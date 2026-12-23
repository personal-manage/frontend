import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

const column = { maxWidth: 1160, mx: 'auto', px: { xs: 2, md: 4, lg: 5 } };

/** 화면 제목이 있는 위 줄과 본문. 모든 화면이 같은 폭과 여백을 쓴다. */
export function Page({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <Box
        sx={{
          ...column,
          position: 'sticky',
          top: 0,
          zIndex: 3,
          display: 'flex',
          alignItems: 'center',
          height: { xs: 52, md: 60 },
          bgcolor: 'background.paper',
          borderBottomStyle: 'solid',
          borderBottomWidth: { xs: 1, md: 0 },
          borderColor: 'divider',
        }}
      >
        <Typography variant="h1">{title}</Typography>
      </Box>
      <Box sx={{ ...column, pt: { xs: 2, md: 0.5 }, pb: 9 }}>{children}</Box>
    </>
  );
}
