import AddIcon from '@mui/icons-material/Add';
import Button from '@mui/material/Button';
import { Link, useLocation } from 'react-router';

/** 목록에서 작성 화면을 연다. 취소하면 보던 조건으로 돌아오게 검색값을 넘긴다. */
export function WriteButton() {
  const { search } = useLocation();
  return (
    <Button
      variant="contained"
      startIcon={<AddIcon />}
      component={Link}
      to="/stocks/journals/new"
      state={{ listSearch: search }}
    >
      일지 쓰기
    </Button>
  );
}
