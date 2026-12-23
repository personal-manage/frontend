import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import type { Control } from 'react-hook-form';
import type { JournalFormValues } from '../schema';
import { ErrorMessage } from './ErrorMessage';
import { useFieldError } from './useFieldError';

interface NumberFieldProps {
  name: `stocks.${number}.${'buy_quantity' | 'buy_price' | 'sell_price' | 'realized_pnl'}`;
  label: string;
  unit: string;
  help: string;
  /** 휴대폰 자판. 숫자 자판에 `-`가 없는 기기가 있어, 음수를 받는 입력란은 넣지 않는다. */
  inputMode?: 'numeric' | 'decimal';
  required?: boolean;
  control: Control<JournalFormValues>;
}

/** 단위가 있는 숫자. 자릿수를 잃지 않게 입력한 글자 그대로 다룬다. */
export function NumberField({ name, label, unit, help, inputMode, required, control }: NumberFieldProps) {
  const error = useFieldError(control, name);
  return (
    <TextField
      id={name}
      label={label}
      required={required}
      autoComplete="off"
      {...control.register(name)}
      error={Boolean(error)}
      helperText={error ? <ErrorMessage text={error.message} /> : help}
      slotProps={{
        htmlInput: { inputMode, sx: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' } },
        input: { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> },
      }}
    />
  );
}
