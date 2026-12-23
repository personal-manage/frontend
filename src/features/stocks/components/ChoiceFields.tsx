import Button from '@mui/material/Button';
import Checkbox from '@mui/material/Checkbox';
import FormControl from '@mui/material/FormControl';
import FormControlLabel from '@mui/material/FormControlLabel';
import FormGroup from '@mui/material/FormGroup';
import FormHelperText from '@mui/material/FormHelperText';
import FormLabel from '@mui/material/FormLabel';
import Radio from '@mui/material/Radio';
import RadioGroup from '@mui/material/RadioGroup';
import Typography from '@mui/material/Typography';
import { useQuery } from '@tanstack/react-query';
import { useId, useRef } from 'react';
import { type Control, useController } from 'react-hook-form';
import { mistakeTypesQuery } from '../api';
import type { JournalFormValues } from '../schema';
import { ErrorMessage } from './ErrorMessage';

interface ChoiceFieldProps {
  /** 종목의 순서 */
  index: number;
  control: Control<JournalFormValues>;
}

const PLANS = [
  ['지킴', true],
  ['지키지 않음', false],
  ['미평가', null],
] as const;

export function PlanField({ index, control }: ChoiceFieldProps) {
  const labelId = useId();
  const {
    field: { ref, value, onChange, onBlur },
    fieldState: { error },
  } = useController({ name: `stocks.${index}.plan_followed`, control });

  return (
    <FormControl component="fieldset" error={Boolean(error)}>
      <FormLabel component="legend" id={labelId}>
        계획 준수
      </FormLabel>
      <RadioGroup
        row
        aria-labelledby={labelId}
        value={String(value)}
        onChange={(_, next) => onChange(PLANS.find(([, plan]) => String(plan) === next)?.[1])}
        onBlur={onBlur}
      >
        {PLANS.map(([label, plan]) => (
          <FormControlLabel
            key={label}
            label={label}
            value={String(plan)}
            control={<Radio slotProps={{ input: { ref: plan === value ? ref : undefined } }} />}
          />
        ))}
      </RadioGroup>
      {error && (
        <FormHelperText>
          <ErrorMessage text={error.message} />
        </FormHelperText>
      )}
    </FormControl>
  );
}

export function MistakeTypesField({ index, control }: ChoiceFieldProps) {
  const {
    field: { ref, value, onChange, onBlur },
    fieldState: { error },
  } = useController({ name: `stocks.${index}.mistake_type_codes`, control });
  // 못 불러와도 나머지를 쓰고 저장할 수 있어야 하므로 loader가 기다리지 않고 여기서 조회한다.
  const { data } = useQuery(mistakeTypesQuery);
  const groupRef = useRef<HTMLElement>(null);
  const toggle = (code: string, checked: boolean) =>
    onChange(checked ? [...value, code] : value.filter((picked) => picked !== code));

  return (
    <FormControl
      component="fieldset"
      error={Boolean(error)}
      onBlur={onBlur}
      tabIndex={-1}
      ref={(element: HTMLElement | null) => {
        groupRef.current = element;
        ref(element);
      }}
    >
      <FormLabel component="legend">실수유형</FormLabel>
      <FormGroup row>
        {data
          ?.filter((type) => type.enabled)
          .map(({ code, code_name: name }) => (
            <FormControlLabel
              key={code}
              label={name}
              checked={value.includes(code)}
              onChange={(_, checked) => toggle(code, checked)}
              control={<Checkbox />}
            />
          ))}
      </FormGroup>
      <MistakeTypesStatus onLoaded={() => groupRef.current?.focus()} />
      {error && (
        <FormHelperText>
          <ErrorMessage text={error.message} />
        </FormHelperText>
      )}
    </FormControl>
  );
}

/** 고를 것이 없는 이유. 다시 시도하는 동안에도 누른 버튼이 사라지지 않는다. */
function MistakeTypesStatus({ onLoaded }: { onLoaded: () => void }) {
  const { data, isError, isFetching, errorUpdateCount, refetch } = useQuery(mistakeTypesQuery);
  if (data?.some((type) => type.enabled)) return null;
  if (data) return <Typography color="textSecondary">등록된 실수유형이 없습니다</Typography>;

  const failed = isError || errorUpdateCount > 0;
  const retry = async () => {
    if ((await refetch()).data) onLoaded();
  };
  return (
    <div>
      <Typography color="textSecondary" role="status">
        {isFetching || !failed ? '불러오는 중입니다' : '실수유형을 불러오지 못했습니다'}
      </Typography>
      {failed && (
        <Button size="small" variant="outlined" sx={{ mt: 0.5 }} onClick={() => void retry()}>
          다시 시도
        </Button>
      )}
    </div>
  );
}
