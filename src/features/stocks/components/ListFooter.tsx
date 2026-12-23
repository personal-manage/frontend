import Box from '@mui/material/Box';
import Pagination from '@mui/material/Pagination';
import PaginationItem from '@mui/material/PaginationItem';
import type { Theme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import { Link } from 'react-router';
import { WriteButton } from './WriteButton';

interface ListFooterProps {
  page: number;
  pageCount: number;
  pageUrl: (page: number) => string;
}

/** 목록 아래에 고정하는 줄. 쪽 번호와 "일지 쓰기"를 한 줄에 둔다. */
export function ListFooter({ page, pageCount, pageUrl }: ListFooterProps) {
  const narrow = useMediaQuery<Theme>((theme) => theme.breakpoints.down('md'));
  // 버튼과 한 줄에 들어가지 않는 폭에서는 지금 쪽과 앞뒤 버튼만 남긴다.
  const tiny = useMediaQuery('(max-width: 359.95px)');

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: 'auto 1fr', md: '1fr auto 1fr' },
        columnGap: 1,
        alignItems: 'center',
        height: '100%',
      }}
    >
      {pageCount > 1 && (
        <Pagination
          count={pageCount}
          page={page}
          // 좁은 화면에서도 한 줄에 들어가게 지금 쪽 둘레만 보인다.
          {...(narrow && { siblingCount: 0, boundaryCount: 0 })}
          sx={{ gridColumn: { md: 2 }, ml: { xs: -1.25, md: 0 } }}
          renderItem={(item) => {
            const step = item.type === 'previous' || item.type === 'next';
            if (tiny && !step && !item.selected) return null;
            return <PaginationItem {...item} component={Link} to={pageUrl(item.page ?? 1)} />;
          }}
        />
      )}
      <Box sx={{ gridColumn: { xs: 2, md: 3 }, justifySelf: 'end' }}>
        <WriteButton />
      </Box>
    </Box>
  );
}
