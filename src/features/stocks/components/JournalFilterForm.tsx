import { zodResolver } from '@hookform/resolvers/zod';
import CalendarIcon from '@mui/icons-material/CalendarTodayOutlined';
import ErrorIcon from '@mui/icons-material/ErrorOutlineOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { useRef, useState } from 'react';
import { type Control, useController, useForm } from 'react-hook-form';
import { useLocation } from 'react-router';
import { z } from 'zod';
import { toDate, toDateString } from '@/shared/lib/date';
import { EMPTY_FILTER, type JournalFilter, journalFilterSchema } from '../schema';

// 화면에는 보이지 않고 이름으로만 읽힌다.
const visuallyHidden = {
  position: 'absolute',
  width: '1px',
  height: '1px',
  overflow: 'hidden',
  clipPath: 'inset(50%)',
};

interface JournalFilterFormProps {
  /** 주소에 있는 조건. 뒤로 가기로 바뀌면 입력란도 따라 바뀐다. */
  filter: JournalFilter;
  onSearch: (filter: JournalFilter) => void;
}

/**
 * 입력란이 따를 조건. 조회하면 응답을 기다리지 않고 조회한 조건으로 바꾸어,
 * 기다리는 동안 입력한 글자를 응답이 지우지 않는다. 어디로든 이동이 끝나면 다시 주소를 따른다.
 */
function useFormValues(filter: JournalFilter) {
  const { key } = useLocation();
  const [searched, setSearched] = useState<{ filter: JournalFilter; key: string }>();
  // 뒤로 가면 key가 예전 값으로 돌아오므로, 이동했을 때 지워 두지 않으면 되살아난다.
  if (searched && searched.key !== key) setSearched(undefined);

  return {
    values: searched?.key === key ? searched.filter : filter,
    markSearched: (next: JournalFilter) => setSearched({ filter: next, key }),
  };
}

function useJournalFilterForm({ filter, onSearch }: JournalFilterFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const { values: formValues, markSearched } = useFormValues(filter);
  const { control, register, handleSubmit, reset } = useForm<JournalFilter>({
    values: formValues,
    // DatePicker는 덜 넣은 날짜를 onChange로 알리지 않는다. 값이 비어 있으면 입력란의 글자를 검사한다.
    resolver: (values, context, options) => {
      const typed = new FormData(formRef.current ?? undefined);
      const from = values.from || z.string().catch('').parse(typed.get('from'));
      const to = values.to || z.string().catch('').parse(typed.get('to'));
      return zodResolver(journalFilterSchema)({ ...values, from, to }, context, options);
    },
  });
  const [clearCount, setClearCount] = useState(0);

  const search = (next: JournalFilter) => {
    markSearched(next);
    onSearch(next);
  };
  const clear = () => {
    reset(EMPTY_FILTER, { keepFieldsRef: true });
    setClearCount(clearCount + 1);
    search(EMPTY_FILTER);
  };

  return { formRef, control, register, submit: handleSubmit(search), clear, clearCount };
}

export function JournalFilterForm(props: JournalFilterFormProps) {
  const { formRef, control, register, submit, clear, clearCount } = useJournalFilterForm(props);

  return (
    <Box
      component="form"
      role="search"
      noValidate
      ref={formRef}
      onSubmit={(event) => void submit(event)}
      sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 2, rowGap: 1.5, pt: { md: 0.75 }, pb: 2.75 }}
    >
      {/* 덜 넣은 날짜는 값이 없어 reset으로 지워지지 않으므로 key로 새로 그린다. */}
      <PeriodFields key={clearCount} control={control} />
      <TextField
        label="제목"
        id="journal-filter-title"
        autoComplete="off"
        {...register('title')}
        sx={{ flex: { xs: '1 0 100%', md: '1 1 200px' } }}
      />
      <TextField
        label="종목코드"
        id="journal-filter-code"
        autoComplete="off"
        {...register('stock_code')}
        sx={{ width: { xs: '100%', md: 150 } }}
      />
      {/* 입력란의 이름 높이(24px)만큼 내려 입력란과 줄을 맞춘다. */}
      <Box sx={{ display: 'flex', gap: 0.5, mt: { md: 3 } }}>
        <Button type="submit" variant="contained">
          조회
        </Button>
        <Button color="inherit" onClick={clear}>
          초기화
        </Button>
      </Box>
    </Box>
  );
}

function PeriodFields({ control }: Pick<DateFieldProps, 'control'>) {
  return (
    <Box role="group" aria-label="작성일" sx={{ width: { xs: '100%', md: 'auto' } }}>
      <Typography variant="body2" aria-hidden sx={{ mb: 0.5 }}>
        작성일
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}>
        <DateField name="from" label="작성일 시작" control={control} />
        <Box component="span" aria-hidden sx={{ lineHeight: { xs: '42px', md: '38px' } }}>
          ~
        </Box>
        <DateField name="to" label="작성일 끝" control={control} />
      </Box>
    </Box>
  );
}

interface DateFieldProps {
  name: 'from' | 'to';
  label: string;
  control: Control<JournalFilter>;
}

function DateField({ name, label, control }: DateFieldProps) {
  const {
    field: { ref, value, onChange, onBlur },
    fieldState: { error },
  } = useController({ name, control });
  // 다시 그릴 때 객체가 바뀌면 DatePicker가 입력 중인 날짜를 지운다. 컴파일러가 value가 같을 때 재사용한다.
  const date = toDate(value);

  return (
    <DatePicker
      name={name}
      label={label}
      format="YYYY-MM-DD"
      value={date}
      onChange={(next) => onChange(toDateString(next))}
      slots={{ openPickerIcon: CalendarIcon }}
      localeText={{ openDatePickerDialogue: () => `${label} 달력 열기` }}
      slotProps={{
        calendarHeader: { format: 'YYYY년 M월' },
        // 오류가 있을 때 초점이 숨은 input이 아니라 보이는 연도 칸으로 간다.
        field: { fieldRef: (field) => ref(field && { focus: () => field.focusField() }) },
        textField: {
          onBlur,
          error: Boolean(error),
          helperText: error && (
            <>
              <ErrorIcon fontSize="small" />
              {error.message}
            </>
          ),
          // 150px보다 좁으면 날짜의 끝이 잘리므로 끝일을 다음 줄로 내린다.
          sx: { width: { md: 159 }, flex: { xs: 1, md: 'none' }, minWidth: 150 },
          // 보이는 이름은 두 입력란 위의 "작성일" 하나다.
          slotProps: { inputLabel: { sx: visuallyHidden } },
        },
      }}
    />
  );
}
