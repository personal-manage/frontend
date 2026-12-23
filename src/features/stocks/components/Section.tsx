import Box from '@mui/material/Box';
import type { SxProps, Theme } from '@mui/material/styles';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';
import { railColumns } from './columns';

/** 이름이 붙은 구역. */
export function Section({
  title,
  children,
  sx,
}: {
  title: string;
  children: ReactNode;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      component="section"
      aria-label={title}
      sx={[
        railColumns,
        { py: 3, borderTop: 1, borderColor: 'divider' },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Typography variant="h2" sx={{ mb: { xs: 1, md: 0 } }}>
        {title}
      </Typography>
      <div>{children}</div>
    </Box>
  );
}

/** 이름과 값의 묶음. 좁은 화면에서는 한 줄에 하나씩 놓는다. */
export function Facts({ items, sx }: { items: [string, ReactNode][]; sx: SxProps<Theme> }) {
  return (
    <Box
      component="dl"
      sx={[
        { display: { xs: 'block', md: 'grid' }, gap: 1.5, alignContent: 'start', m: 0 },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {items.map(([name, value]) => (
        <Box
          key={name}
          sx={{
            display: { xs: 'grid', md: 'block' },
            gridTemplateColumns: '108px minmax(0, 1fr)',
            py: { xs: '7px', md: 0 },
            borderTopStyle: 'solid',
            borderTopWidth: { xs: 1, md: 0 },
            borderColor: 'divider',
          }}
        >
          <Typography
            component="dt"
            variant="body2"
            sx={{ fontWeight: 400, color: 'text.secondary' }}
          >
            {name}
          </Typography>
          <Box component="dd" sx={{ m: 0, fontVariantNumeric: 'tabular-nums' }}>
            {value}
          </Box>
        </Box>
      ))}
    </Box>
  );
}
