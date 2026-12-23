import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

const column = { width: '100%', maxWidth: 1160, mx: 'auto', px: { xs: 2, md: 4, lg: 5 } };
const bar = { position: 'sticky', zIndex: 3, height: { xs: 52, md: 60 }, bgcolor: 'background.paper' };

type PageProps = {
  /** 화면 아래에 고정하는 줄. 본문이 그 위에서 끝나 값을 가리지 않는다. */
  footer?: ReactNode;
  children?: ReactNode;
} & (
  | { title: string; back?: never }
  /** 위 줄에 제목 대신 두는, 뒤로 가는 링크. 제목은 본문에 `h1`으로 쓴다. */
  | { title?: never; back: ReactNode }
);

/** 화면 제목이 있는 위 줄과 본문. 모든 화면이 같은 폭과 여백을 쓴다. */
export function Page({ title, back, footer, children }: PageProps) {
  return (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        // 좁은 화면에서는 레이아웃의 위 줄(48px)을 뺀다.
        minHeight: { xs: 'calc(100vh - 48px)', md: '100vh' },
      }}
    >
      <Box
        sx={{
          ...column,
          ...bar,
          top: 0,
          display: 'flex',
          alignItems: 'center',
          borderBottomStyle: 'solid',
          borderBottomWidth: { xs: 1, md: 0 },
          borderColor: 'divider',
        }}
      >
        {back ?? <Typography variant="h1">{title}</Typography>}
      </Box>
      <Box sx={{ ...column, pt: { xs: 2, md: 0.5 }, pb: footer ? 3 : 9 }}>{children}</Box>
      {footer && (
        <Box sx={{ ...column, ...bar, bottom: 0, mt: 'auto' }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: { md: 'center' },
              height: '100%',
              borderTop: 1,
              borderColor: 'lineStrong',
            }}
          >
            {footer}
          </Box>
        </Box>
      )}
    </Box>
  );
}
