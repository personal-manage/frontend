import Box from '@mui/material/Box';
import InputLabel from '@mui/material/InputLabel';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useId, useState } from 'react';
import { type Control, useWatch } from 'react-hook-form';
import type { JournalFormValues } from '../schema';
import { ErrorMessage } from './ErrorMessage';
import { MarkdownView } from './MarkdownView';
import { useFieldError } from './useFieldError';

interface ContentFieldProps {
  name: 'content' | `stocks.${number}.content`;
  label: string;
  topHeading: 3 | 4;
  control: Control<JournalFormValues>;
}

type View = 'write' | 'preview';

// 예시 사이의 간격이 하나로 줄지 않게 줄바꿈 없는 공백을 함께 쓴다.
const SYNTAX = '## 제목 \u00a0**굵게** \u00a0- 목록 \u00a0[글자](주소)';

/** 마크다운으로 쓰는 글. "작성"과 "미리보기" 탭은 입력란마다 따로 움직인다. */
export function ContentField({ name, label, topHeading, control }: ContentFieldProps) {
  const id = useId();
  const error = useFieldError(control, name);
  const [view, setView] = useState<View>('write');
  const [seenError, setSeenError] = useState(error);
  if (error !== seenError) {
    setSeenError(error);
    // 서버가 이 글을 거부하면 고칠 수 있게 입력란을 보인다.
    if (error) setView('write');
  }
  const panelProps = (panel: View) => ({
    role: 'tabpanel',
    id: `${id}-${panel}`,
    'aria-labelledby': `${id}-${panel}-tab`,
    hidden: view !== panel,
  });

  return (
    <div>
      <ContentHead id={id} label={label} view={view} onChange={setView} error={Boolean(error)} />
      <div {...panelProps('write')}>
        <TextField
          id={id}
          multiline
          fullWidth
          minRows={8}
          maxRows={30}
          {...control.register(name)}
          error={Boolean(error)}
          helperText={error ? <ErrorMessage text={error.message} /> : SYNTAX}
        />
      </div>
      <div {...panelProps('preview')}>
        {view === 'preview' && <Preview name={name} topHeading={topHeading} control={control} />}
      </div>
    </div>
  );
}

interface ContentHeadProps {
  id: string;
  label: string;
  view: View;
  onChange: (view: View) => void;
  error: boolean;
}

function ContentHead({ id, label, view, onChange, error }: ContentHeadProps) {
  const tabProps = (value: View) => ({
    value,
    id: `${id}-${value}-tab`,
    'aria-controls': `${id}-${value}`,
  });
  return (
    <Box
      sx={{
        display: 'flex',
        alignItems: 'end',
        gap: 1.5,
        mb: 1,
        borderBottom: 1,
        borderColor: 'divider',
      }}
    >
      <InputLabel htmlFor={id} error={error} sx={{ mb: 0.75, flex: 'none' }}>
        {label}
      </InputLabel>
      <Tabs
        value={view}
        onChange={(_, next: View) => onChange(next)}
        aria-label={`${label} 보기 방식`}
      >
        <Tab label="작성" {...tabProps('write')} />
        <Tab label="미리보기" {...tabProps('preview')} />
      </Tabs>
    </Box>
  );
}

function Preview({ name, topHeading, control }: Omit<ContentFieldProps, 'label'>) {
  const text = useWatch({ control, name });
  return (
    <Box
      sx={{ minHeight: '13em', px: 1.5, py: 1.25, border: 1, borderColor: 'divider', borderRadius: 1 }}
    >
      {text.trim() ? (
        <MarkdownView text={text} topHeading={topHeading} />
      ) : (
        <Typography color="textSecondary">미리 볼 내용이 없습니다</Typography>
      )}
    </Box>
  );
}
