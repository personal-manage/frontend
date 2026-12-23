import { useLocation, useNavigate } from 'react-router';
import { useCreateJournal } from './api';
import { JournalForm } from './JournalForm';
import { EMPTY_JOURNAL, listAddress } from './schema';

export function JournalNewPage() {
  const navigate = useNavigate();
  const { state } = useLocation();
  const { mutate } = useCreateJournal();

  return (
    <JournalForm
      title="일지 쓰기"
      defaultValues={EMPTY_JOURNAL}
      cancelTo={listAddress(state)}
      save={mutate}
      onSaved={(journal) => {
        // 뒤로 가도 다 쓴 폼이 다시 나오지 않게 한다.
        void navigate(`/stocks/journals/${journal.journal_id}`, { replace: true, state });
      }}
    />
  );
}
