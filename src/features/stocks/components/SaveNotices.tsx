import ErrorIcon from '@mui/icons-material/ErrorOutlineOutlined';
import Alert from '@mui/material/Alert';
import AlertTitle from '@mui/material/AlertTitle';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import MuiLink from '@mui/material/Link';
import { type ReactNode, type Ref, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Link } from 'react-router';
import { ConfirmDialog } from './ConfirmDialog';
import type { JournalFormOptions, SaveFailure } from './useJournalForm';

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

const TITLES = {
  rejected: '저장하지 못했습니다',
  unsure: '저장되었는지 확인하지 못했습니다',
  changed: '이 일지가 그 사이 바뀌었습니다',
  missing: '일지를 찾을 수 없습니다',
};

type EditOptions = JournalFormOptions['edit'];

interface FailureAlertProps {
  failure: SaveFailure;
  edit: EditOptions;
  ref: Ref<HTMLDivElement>;
}

/** 폼 위에 보이는 저장 실패. 저장 버튼은 늘 보이므로, 아래로 내려가 있으면 초점을 옮겨 알린다. */
export function FailureAlert({ failure, edit, ref }: FailureAlertProps) {
  const { kind } = failure;
  return (
    <Alert
      ref={ref}
      tabIndex={-1}
      severity={kind === 'unsure' || kind === 'changed' ? 'warning' : 'error'}
      sx={{ mb: 2, scrollMarginTop: { xs: 68, md: 72 } }}
    >
      <AlertTitle>{TITLES[kind]}</AlertTitle>
      {kind === 'changed' && edit && <ChangedHelp edit={edit} />}
      {kind === 'missing' && '저장하지 않았습니다. 입력한 내용은 그대로 있습니다.'}
      {kind === 'unsure' && <UnsureHelp edit={edit} />}
      {kind === 'rejected' &&
        (failure.messages.length > 0
          ? failure.messages.map((message) => <div key={message}>{message}</div>)
          : '입력한 내용은 그대로 있습니다. 잠시 뒤 다시 저장해 주세요.')}
    </Alert>
  );
}

function UnsureHelp({ edit }: { edit: EditOptions }) {
  return edit ? (
    <>
      저장되었을 수 있으니 다시 저장하기 전에 저장된 내용을 확인해 주세요.{' '}
      <NewTabLink to={edit.detail}>새 탭에서 저장된 내용 열기</NewTabLink>
    </>
  ) : (
    <>
      저장되었을 수 있으니 다시 저장하기 전에 목록에서 확인해 주세요.{' '}
      <NewTabLink to="/stocks/journals">새 탭에서 목록 열기</NewTabLink>
    </>
  );
}

function ChangedHelp({ edit }: { edit: NonNullable<EditOptions> }) {
  const [asking, setAsking] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'failed'>('idle');
  const textRef = useRef<HTMLDivElement>(null);
  // 성공하면 폼이 새로 그려져 이 알림도 사라진다.
  const load = () => {
    flushSync(() => {
      setAsking(false);
      setStatus('loading');
    });
    // 불러오는 동안 버튼을 누를 수 없어 초점을 잃으므로 알림으로 옮긴다.
    textRef.current?.closest<HTMLElement>('[role="alert"]')?.focus();
    edit.loadLatest().catch(() => setStatus('failed'));
  };

  return (
    <>
      <div ref={textRef}>
        다른 곳에서 고쳤거나, 앞서 누른 저장이 늦게 반영되었을 수 있습니다. 저장하지 않았고 입력한
        내용은 그대로 있습니다.
      </div>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '4px 16px', mt: 1 }}>
        <NewTabLink to={edit.detail}>새 탭에서 최신 내용 열기</NewTabLink>
        <Button
          size="small"
          variant="outlined"
          loading={status === 'loading'}
          onClick={() => setAsking(true)}
        >
          최신 내용 불러오기
        </Button>
        <span role="status">
          {status === 'failed' && '최신 내용을 불러오지 못했습니다. 잠시 뒤 다시 시도해 주세요.'}
        </span>
      </Box>
      <ConfirmDialog
        open={asking}
        title="최신 내용을 불러올까요?"
        text="지금 입력한 내용이 모두 지워집니다."
        confirmText="불러오기"
        cancelText="취소"
        onConfirm={load}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

function NewTabLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <MuiLink component={Link} to={to} target="_blank" rel="noopener">
      {children}
    </MuiLink>
  );
}
