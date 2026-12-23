import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

const column = { width: '100%', maxWidth: 1160, mx: 'auto', px: { xs: 2, md: 4, lg: 5 } };
const bar = { position: 'sticky', zIndex: 3, bgcolor: 'background.paper' };
const barHeight = { xs: 52, md: 60 };

type PageProps = {
  /** 위 줄 오른쪽에 두는 그 화면의 버튼. 좁아서 넘치면 다음 줄로 내려간다. */
  actions?: ReactNode;
  /** 화면 아래에 고정하는 줄. 본문이 그 위에서 끝나 값을 가리지 않는다. */
  footer?: ReactNode;
  children?: ReactNode;
} & (
  | { title: string; back?: never }
  /** 위 줄에 제목 대신 두는, 뒤로 가는 링크. 제목은 본문에 `h1`으로 쓴다. */
  | { title?: never; back: ReactNode }
);

/** 화면 제목이 있는 위 줄과 본문. 모든 화면이 같은 폭과 여백을 쓴다. */
export function Page({ title, back, actions, footer, children }: PageProps) {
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
          flexWrap: 'wrap',
          alignItems: 'center',
          alignContent: 'center',
          columnGap: 1,
          rowGap: 0.5,
          py: '5px',
          minHeight: barHeight,
          borderBottomStyle: 'solid',
          borderBottomWidth: { xs: 1, md: 0 },
          borderColor: 'divider',
          '& .MuiButton-root': { height: 38 },
        }}
      >
        <Box sx={{ mr: 'auto' }}>{back ?? <Typography variant="h1">{title}</Typography>}</Box>
        {actions}
      </Box>
      <Box sx={{ ...column, pt: { xs: 2, md: 0.5 }, pb: footer ? 3 : 9 }}>{children}</Box>
      {footer && (
        <Box sx={{ ...column, ...bar, height: barHeight, bottom: 0, mt: 'auto' }}>
          <Box sx={{ height: '100%', borderTop: 1, borderColor: 'lineStrong' }}>{footer}</Box>
        </Box>
      )}
    </Box>
  );
}
