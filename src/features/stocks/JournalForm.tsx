import AddIcon from '@mui/icons-material/Add';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import type { SubmitEvent } from 'react';
import type { Control } from 'react-hook-form';
import { Link, type To, useLocation } from 'react-router';
import { Page } from '@/shared/ui/Page';
import { ConfirmDialog } from './components/ConfirmDialog';
import { firstSection } from './components/columns';
import { ContentField } from './components/ContentField';
import { ErrorMessage } from './components/ErrorMessage';
import { ErrorCount, FailureAlert } from './components/SaveNotices';
import { Section } from './components/Section';
import { StockFields } from './components/StockFields';
import { TradePicker } from './components/TradePicker';
import { useFieldError } from './components/useFieldError';
import {
  invalidFields,
  type JournalFormOptions,
  useJournalForm,
} from './components/useJournalForm';
import { useStockList } from './components/useStockList';
import { useStockSections } from './components/useStockSections';
import { useTradeLoad } from './components/useTradeLoad';
import type { JournalFormValues } from './schema';

interface JournalFormProps extends JournalFormOptions {
  title: string;
  cancelTo: To;
}

export function JournalForm({ title, cancelTo, ...options }: JournalFormProps) {
  const { form, formRef, alertRef, saving, failure, guard, onSubmit } = useJournalForm(options);
  const { fields, add, addQuietly, askRemove, removeDialog } = useStockList(form);
  const { saved, expire, attach, leaveAll } = useStockSections(options.edit?.stocks);
  const { picker, loadDialog } = useTradeLoad({ form, append: addQuietly, leaveAll });
  const { control, formState } = form;
  const submit = (event: SubmitEvent) => (leaveAll() ? onSubmit(event) : event.preventDefault());

  return (
    <form noValidate ref={formRef} onSubmit={submit}>
      <Page
        title={title}
        actions={
          <>
            <ErrorCount count={invalidFields(formState, fields.length).length} />
            <FormButtons cancelTo={cancelTo} saving={saving} />
          </>
        }
      >
        {/* 저장하는 동안 종목이 늘거나 줄면 서버가 보낸 오류의 순서가 다른 종목을 가리킨다. */}
        <div inert={saving}>
          {failure && <FailureAlert failure={failure} edit={options.edit} ref={alertRef} />}
          <TradePicker control={control} received={options.edit?.stocks} {...picker} />
          <JournalFields control={control} />
          {fields.map(({ id }, index) => (
            <StockFields
              key={id}
              index={index}
              stockCount={fields.length}
              onRemove={() => askRemove(index)}
              {...{ form, saved }}
              onExpire={expire}
              ref={attach(id)}
            />
          ))}
          <Button variant="outlined" startIcon={<AddIcon />} onClick={add}>
            종목 추가
          </Button>
        </div>
      </Page>
      <ConfirmDialog {...removeDialog} />
      <ConfirmDialog {...loadDialog} />
      <ConfirmDialog {...guard.dialog(saving)} />
    </form>
  );
}

function FormButtons({ cancelTo, saving }: { cancelTo: To; saving: boolean }) {
  // 상세로 돌아가도 "목록"이 보던 조건으로 이어지게 넘긴다.
  const { state } = useLocation();
  return (
    <>
      <Button color="inherit" component={Link} to={cancelTo} state={state}>
        취소
      </Button>
      <Button type="submit" variant="contained" loading={saving} loadingPosition="start">
        {saving ? '저장 중' : '저장'}
      </Button>
    </>
  );
}

function JournalFields({ control }: { control: Control<JournalFormValues> }) {
  const error = useFieldError(control, 'title');
  return (
    <Section
      title="일지"
      sx={{
        borderColor: 'text.primary',
        '&:first-of-type': firstSection,
        '& > div': { maxWidth: 'calc(46em + 26px)' },
      }}
    >
      <TextField
        id="title"
        label="제목"
        required
        fullWidth
        autoComplete="off"
        {...control.register('title')}
        error={Boolean(error)}
        helperText={error && <ErrorMessage text={error.message} />}
        sx={{ mb: 2 }}
      />
      <ContentField name="content" label="전체 글" topHeading={3} control={control} />
    </Section>
  );
}
