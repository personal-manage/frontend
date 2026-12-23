import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link, useLocation } from 'react-router';
import { Page } from '@/shared/ui/Page';
import { listAddress } from '../schema';

/** 상세와 수정에서 없는 일지를 열었을 때의 화면. */
export function JournalNotFound() {
  const { state } = useLocation();
  return (
    <Page title="일지를 찾을 수 없습니다">
      <Typography color="textSecondary">주소가 잘못되었거나 없는 일지입니다.</Typography>
      <Button variant="outlined" sx={{ mt: 2 }} component={Link} to={listAddress(state)}>
        목록으로 이동
      </Button>
    </Page>
  );
}
