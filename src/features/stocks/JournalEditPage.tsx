import Button from '@mui/material/Button';
import Typography from '@mui/material/Typography';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { queryClient } from '@/shared/api/queryClient';
import { Page } from '@/shared/ui/Page';
import { journalQuery, useUpdateJournal } from './api';
import { JournalNotFound } from './components/JournalNotFound';
import { JournalForm } from './JournalForm';
import { editBlock, type Journal, toJournalForm } from './schema';

export function JournalEditPage() {
  const { journalId = '' } = useParams();
  const { state } = useLocation();
  // 입력하는 동안 뒤에서 다시 조회하지 않는다. 그 사이 없어진 일지면 폼이 사라진다.
  const { data: journal } = useSuspenseQuery({ ...journalQuery(journalId), staleTime: 'static' });
  const [version, setVersion] = useState(0);

  if (!journal) return <JournalNotFound />;

  const blocked = editBlock(journal);
  if (blocked) {
    return (
      <Page title="일지 수정">
        <Typography color="textSecondary">{blocked}.</Typography>
        <Button
          variant="outlined"
          sx={{ mt: 2 }}
          component={Link}
          to={`/stocks/journals/${journalId}`}
          state={state}
        >
          상세로 이동
        </Button>
      </Page>
    );
  }

  const loadLatest = async () => {
    await queryClient.query({ ...journalQuery(journalId), staleTime: 0 });
    // 폼을 새로 그려 받은 값으로 시작한다. 누른 버튼이 사라지므로 첫 입력란으로 초점을 옮긴다.
    flushSync(() => setVersion((count) => count + 1));
    document.getElementById('title')?.focus();
  };
  return <EditForm key={`${journalId}-${version}`} journal={journal} loadLatest={loadLatest} />;
}

function EditForm({ journal, loadLatest }: { journal: Journal; loadLatest: () => Promise<void> }) {
  // 앞서 누른 저장이 뒤늦게 끝나면 받아 둔 일지가 바뀐다. 폼을 연 때의 것을 보내야 서버가 알아챈다.
  const [received] = useState(journal);
  const { mutate } = useUpdateJournal(received);
  const navigate = useNavigate();
  const { state } = useLocation();
  const detail = `/stocks/journals/${received.journal_id}`;
  // 뒤로 가도 다 쓴 폼이 다시 나오지 않게 한다.
  const showDetail = () => void navigate(detail, { replace: true, state });

  return (
    <JournalForm
      title="일지 수정"
      defaultValues={toJournalForm(received)}
      cancelTo={detail}
      save={mutate}
      onSaved={showDetail}
      edit={{ detail, stocks: received.stocks, loadLatest, onUnchanged: showDetail }}
    />
  );
}
