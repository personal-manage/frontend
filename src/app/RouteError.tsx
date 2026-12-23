import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { Link, useLocation, useNavigate } from 'react-router';
import { Page } from '@/shared/ui/Page';

const focusOnMount = (button: HTMLButtonElement | null) => button?.focus();

/** 화면을 여는 중에 난 오류. 오류 원문은 보이지 않는다. */
export function RouteError() {
  const navigate = useNavigate();
  const { pathname, search, state: locationState } = useLocation();
  const state = locationState as { retried?: boolean } | null;

  // 같은 주소를 다시 연다. revalidate()는 화면을 그리다 난 오류를 지우지 못할 때가 있다.
  // #이 있으면 화면 안의 이동으로 보아 loader를 실행하지 않으므로 뺀다.
  const retry = () =>
    void navigate({ pathname, search }, { replace: true, state: { ...state, retried: true } });

  return (
    <Page title="화면을 불러오지 못했습니다">
      <Typography color="textSecondary">
        잠시 뒤 다시 시도해 주세요. 계속되면 서버가 켜져 있는지 확인해 주세요.
      </Typography>
      {/* 다시 시도해도 실패하면 버튼이 새로 만들어져 초점이 사라지므로 돌려준다. */}
      <Button
        ref={state?.retried ? focusOnMount : undefined}
        variant="outlined"
        sx={{ mt: 2 }}
        onClick={retry}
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
