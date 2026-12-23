import Box from '@mui/material/Box';
import { type Decimal, formatPnl } from '@/shared/lib/money';

const colors = { '+': 'gain', '-': 'loss' } as Record<string, string>;

export function Missing() {
  return (
    <Box component="span" sx={{ color: 'text.secondary' }}>
      미입력
    </Box>
  );
}

/** 손익. 색과 부호로 이익과 손실을, 글자로 0과 미입력을 구분한다. */
export function Pnl({ value, currency }: { value: Decimal | null; currency: string }) {
  if (value === null) return <Missing />;

  const text = formatPnl(value, currency);
  const color = colors[text.charAt(0)];
  return (
    <Box
      component="span"
      sx={{ color: color ?? 'flat', fontWeight: color && 500, fontVariantNumeric: 'tabular-nums' }}
    >
      {text}
    </Box>
  );
}
