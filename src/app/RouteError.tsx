import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link, useRevalidator } from 'react-router';
import { Page } from '@/shared/ui/Page';

/** 화면을 여는 중에 난 오류. 오류 원문은 보이지 않는다. */
export function RouteError() {
  const { revalidate, state } = useRevalidator();

  return (
    <Page title="화면을 불러오지 못했습니다">
      <Typography color="textSecondary">
        잠시 뒤 다시 시도해 주세요. 계속되면 서버가 켜져 있는지 확인해 주세요.
      </Typography>
      <Button
        variant="outlined"
        sx={{ mt: 2 }}
        loading={state === 'loading'}
        onClick={() => void revalidate()}
      >
        다시 시도
      </Button>
    </Page>
  );
}

export function NotFound() {
  return (
    <Page title="페이지를 찾을 수 없습니다">
      <Typography color="textSecondary">주소가 바뀌었거나 잘못 입력되었습니다.</Typography>
      <Button variant="outlined" sx={{ mt: 2 }} component={Link} to="/stocks/journals">
        매매일지로 이동
      </Button>
    </Page>
  );
}
