import CalendarIcon from '@mui/icons-material/CalendarTodayOutlined';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { type Control, useController } from 'react-hook-form';
import { toDateTime, toDateTimeString } from '@/shared/lib/date';
import type { JournalFieldName, JournalFormValues } from '../schema';
import { ErrorMessage } from './ErrorMessage';

interface DateTimeFieldProps {
  name: `stocks.${number}.${'bought_at' | 'sold_at'}`;
  label: string;
  help: string;
  required?: boolean;
  /** 이 시각을 고치면 함께 다시 검사할 입력란 */
  recheck?: JournalFieldName;
  control: Control<JournalFormValues>;
}

export function DateTimeField({ name, label, help, required, recheck, control }: DateTimeFieldProps) {
  const {
    field: { ref, value, onChange, onBlur },
    fieldState: { error },
  } = useController({ name, control, rules: { deps: recheck } });
  // 다시 그릴 때 객체가 바뀌면 입력 중인 시각이 지워진다. 컴파일러가 value가 같을 때 재사용한다.
  const time = toDateTime(value);

  return (
    <DateTimePicker
      name={name}
      label={label}
      format="YYYY-MM-DD HH:mm"
      ampm={false}
      disableFuture
      value={time}
      onChange={(next) => onChange(toDateTimeString(next))}
      slots={{ openPickerIcon: CalendarIcon }}
      localeText={{ openDatePickerDialogue: () => `${label} 달력 열기` }}
      slotProps={{
        calendarHeader: { format: 'YYYY년 M월' },
        // 오류가 있을 때 초점이 숨은 input이 아니라 보이는 연도 칸으로 간다.
        field: { fieldRef: (field) => ref(field && { focus: () => field.focusField() }) },
        textField: {
          onBlur: () => {
            onBlur();
            // 덜 넣은 것을 모두 지우면 onChange가 불리지 않아, 나갈 때 다시 검사한다.
            if (error && error.type !== 'server') onChange(value);
          },
          required,
          error: Boolean(error),
          helperText: error ? <ErrorMessage text={error.message} /> : help,
        },
      }}
    />
  );
}
