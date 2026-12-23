import ArticleOutlined from '@mui/icons-material/ArticleOutlined';
import MenuIcon from '@mui/icons-material/Menu';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import type { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useState } from 'react';
import { NavLink, Outlet, ScrollRestoration, useNavigation } from 'react-router';
import { usesMock } from '@/shared/api/http';
import { LoadingBar } from './LoadingBar';

const APP_NAME = '통합 관리 프로그램';

export function Layout() {
  const narrow = useMediaQuery<Theme>((theme) => theme.breakpoints.down('md'));
  const loading = useNavigation().state !== 'idle';

  return (
    <Box
      sx={{
        display: { md: 'grid' },
        gridTemplateColumns: '216px minmax(0, 1fr)',
        minHeight: { md: '100vh' },
      }}
    >
      {narrow ? (
        <TopBar />
      ) : (
        <Box sx={{ borderRight: 1, borderColor: 'lineNav' }}>
          <Box sx={{ position: 'sticky', top: 0 }}>
            <Menu />
          </Box>
        </Box>
      )}
      <Box component="main">
        {usesMock && (
          <Alert severity="info" role="note" sx={{ m: 1 }}>
            예시 데이터입니다. 저장한 내용은 새로고침하면 사라집니다.
          </Alert>
        )}
        {loading && <LoadingBar />}
        <Outlet />
        <ScrollRestoration />
      </Box>
    </Box>
  );
}

function TopBar() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.75,
        height: 48,
        px: 0.75,
        borderBottom: 1,
        borderColor: 'lineNav',
        fontWeight: 600,
      }}
    >
      <IconButton aria-label="메뉴 열기" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <MenuIcon />
      </IconButton>
      {APP_NAME}
      <Drawer
        open={open}
        onClose={close}
        elevation={0}
        slotProps={{
          paper: {
            'aria-label': '메뉴',
            sx: { width: 256, borderRight: 1, borderColor: 'lineNav' },
          },
        }}
      >
        <Menu onNavigate={close} />
      </Drawer>
    </Box>
  );
}

function Menu({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <>
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          height: { xs: 52, md: 60 },
          px: 2.5,
          fontWeight: 600,
        }}
      >
        {APP_NAME}
      </Box>
      <Box component="nav" aria-label="메뉴">
        <List sx={{ p: 1 }}>
          <ListItem disablePadding>
            <ListItemButton component={NavLink} to="/stocks/journals" onClick={onNavigate}>
              <ArticleOutlined />
              매매일지
            </ListItemButton>
          </ListItem>
        </List>
      </Box>
    </>
  );
}
