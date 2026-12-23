import ErrorIcon from '@mui/icons-material/ErrorOutlineOutlined';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import MuiLink from '@mui/material/Link';
import type { Ref } from 'react';
import { Link } from 'react-router';
import type { SaveFailure } from './useJournalForm';

/** 위 줄에 보이는, 고쳐야 할 입력란의 수. */
export function ErrorCount({ count }: { count: number }) {
  return (
    <Box
      role="status"
      sx={{
        display: 'flex',
        alignItems: 'center',
        gap: 0.5,
        // 비어 있으면 앞의 간격을 없애 저장 버튼을 오른쪽 끝에 맞춘다.
        ml: { xs: count > 0 ? 0 : -1, sm: 0 },
        mr: { sm: 1 },
        typography: 'body2',
        fontWeight: 400,
        color: 'error.main',
        // 제목과 버튼 사이에 들어가지 않는 폭에서는 아래 줄로 내린다.
        order: { xs: 1, sm: 0 },
        flexBasis: { xs: count > 0 ? '100%' : 0, sm: 'auto' },
      }}
    >
      {count > 0 && (
        <>
          <ErrorIcon />
          확인할 입력란 {count}개
        </>
      )}
    </Box>
  );
}

/** 폼 위에 보이는 저장 실패. 저장 버튼은 늘 보이므로, 아래로 내려가 있으면 초점을 옮겨 알린다. */
export function FailureAlert({
  failure,
  ref,
}: {
  failure: SaveFailure;
  ref: Ref<HTMLDivElement>;
}) {
  const unsure = failure.kind === 'unsure';
  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      severity={unsure ? 'warning' : 'error'}
      sx={{ mb: 2, scrollMarginTop: { xs: 68, md: 72 } }}
    >
      <AlertTitle>
        {unsure ? '저장되었는지 확인하지 못했습니다' : '저장하지 못했습니다'}
      </AlertTitle>
      {unsure ? (
        <>
          저장되었을 수 있으니 다시 저장하기 전에 목록에서 확인해 주세요.{' '}
          <MuiLink component={Link} to="/stocks/journals" target="_blank" rel="noopener">
            새 탭에서 목록 열기
          </MuiLink>
        </>
      ) : failure.messages.length > 0 ? (
        failure.messages.map((message) => <div key={message}>{message}</div>)
      ) : (
        '입력한 내용은 그대로 있습니다. 잠시 뒤 다시 저장해 주세요.'
      )}
    </Alert>
  );
}
