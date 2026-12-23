import RemoveIcon from '@mui/icons-material/DeleteOutlined';
import Box from '@mui/material/Box';
import FormHelperText from '@mui/material/FormHelperText';
import IconButton from '@mui/material/IconButton';
import InputAdornment from '@mui/material/InputAdornment';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type RefCallback, useState } from 'react';
import { toNumberInput } from '@/shared/lib/money';
import type { LineField, LineFormValues } from '../schema';
import { DateTimeInput } from './DateTimeField';
import { ErrorMessage } from './ErrorMessage';

export type FocusTarget = { focus: () => void } | null;

interface ChartLineRowProps {
  /** 1부터 세는 순서 */
  order: number;
  line: LineFormValues;
  /** 입력란마다의 오류 문구 */
  errorOf: (field: LineField) => string | undefined;
  onEdit: (field: LineField, line: LineFormValues) => void;
  /** 입력란을 벗어났다. */
  onLeave: () => void;
  onRemove: () => void;
  /** 초점을 옮길 수 있는 곳을 알린다. */
  attach: (field: LineField | 'remove') => RefCallback<FocusTarget>;
}

/** 선 하나의 값. 수평선은 가격, 추세선은 두 점의 일시와 가격이다. */
export function ChartLineRow(props: ChartLineRowProps) {
  const name = `${props.line.type === 'horizontal' ? '수평선' : '추세선'} ${props.order}`;
  return (
    <Box
      role="group"
      aria-label={name}
      sx={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) auto',
        gridTemplateAreas: '"name remove" "fields fields"',
        alignItems: 'center',
        gap: '4px 12px',
        py: 1.5,
        borderTop: 1,
        borderColor: 'divider',
        [WIDE]: {
          gridTemplateColumns: '72px minmax(0, 1fr) auto',
          gridTemplateAreas: '"name fields remove"',
          alignItems: 'start',
          // 이름과 삭제 버튼을 입력란의 높이에 맞춘다.
          '& > p': { mt: '35px' },
          '& > div:last-child': { mt: '30px' },
        },
      }}
    >
      <Typography variant="body2" sx={{ gridArea: 'name', fontWeight: 600 }}>
        {name}
      </Typography>
      <Box
        sx={{
          gridArea: 'fields',
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)',
          gap: 1.5,
          '@media (max-width: 359.95px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
          [WIDE]: { gridTemplateColumns: 'repeat(2, minmax(190px, 1.4fr) minmax(0, 1fr))' },
        }}
      >
        <LineInputs {...props} />
      </Box>
      <RemoveLine {...props} name={name} />
    </Box>
  );
}

// 추세선의 두 점이 한 줄에 들어가는 폭이다.
const WIDE = '@media (min-width: 1200px)';

function RemoveLine(props: ChartLineRowProps & { name: string }) {
  const { name, line, errorOf, onRemove, attach } = props;
  // 고칠 입력란이 없는 오류는 여기에 보인다.
  const error =
    errorOf('type') ?? errorOf('points') ?? (line.type === 'trend' ? errorOf('price') : undefined);
  return (
    <Box sx={{ gridArea: 'remove', display: 'flex', alignItems: 'center', gap: 1 }}>
      {error !== undefined && (
        <FormHelperText error sx={{ m: 0 }}>
          <ErrorMessage text={error} />
        </FormHelperText>
      )}
      <IconButton
        aria-label={`${name} 삭제`}
        title="삭제"
        onClick={onRemove}
        ref={attach('remove')}
      >
        <RemoveIcon />
      </IconButton>
    </Box>
  );
}

function LineInputs({ line, errorOf, onEdit, onLeave, attach }: ChartLineRowProps) {
  const common = (field: LineField) => ({
    error: errorOf(field),
    onBlur: onLeave,
    ref: attach(field),
  });
  if (line.type === 'horizontal') {
    return (
      <PriceInput
        {...common('price')}
        label="가격"
        value={line.price}
        onChange={(price) => onEdit('price', { ...line, price })}
      />
    );
  }
  return ([0, 1] as const).map((at) => {
    const point = line.points[at];
    const change = (field: LineField, over: Partial<typeof point>) => {
      const [start, end] = line.points;
      const next = { ...point, ...over };
      onEdit(field, { ...line, points: at === 0 ? [next, end] : [start, next] });
    };
    const side = at === 0 ? '시작' : '끝';
    return [
      <DateTimeInput
        key={`${at}.time`}
        {...common(`points.${at}.time`)}
        label={`${side} 일시`}
        required
        value={point.time}
        onChange={(time) => time !== point.time && change(`points.${at}.time`, { time })}
      />,
      <PriceInput
        key={`${at}.price`}
        {...common(`points.${at}.price`)}
        label={`${side} 가격`}
        value={point.price}
        onChange={(price) => change(`points.${at}.price`, { price })}
      />,
    ];
  });
}

interface PriceInputProps {
  label: string;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
  onBlur: () => void;
  ref: RefCallback<FocusTarget>;
}

/** 선의 가격. 받은 값은 소수 끝의 0을 빼고 보이고, 넣는 중인 글자는 그대로 보인다. */
function PriceInput({ label, value, error, onChange, onBlur, ref }: PriceInputProps) {
  const [typed, setTyped] = useState<string>();
  return (
    <TextField
      label={label}
      required
      autoComplete="off"
      value={typed === value ? value : toNumberInput(value)}
      onChange={({ target }) => {
        setTyped(target.value);
        onChange(target.value);
      }}
      onBlur={onBlur}
      inputRef={ref}
      error={error !== undefined}
      helperText={error !== undefined && <ErrorMessage text={error} />}
      slotProps={{
        htmlInput: {
          inputMode: 'decimal',
          sx: { textAlign: 'right', fontVariantNumeric: 'tabular-nums' },
        },
        input: { endAdornment: <InputAdornment position="end">원</InputAdornment> },
      }}
    />
  );
}
