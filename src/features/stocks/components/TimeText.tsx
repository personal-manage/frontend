import Box from '@mui/material/Box';
import { formatDateTime } from '@/shared/lib/date';

/** 표에 보이는 일시. 좁은 화면에서는 날짜와 시각 사이에서만 줄을 바꾼다. */
export function TimeText({ time }: { time: string }) {
  const [date, clock] = formatDateTime(time).split(' ');
  return (
    <time dateTime={time}>
      <Box component="span" sx={{ whiteSpace: 'nowrap' }}>
        {date}
      </Box>{' '}
      {clock}
    </time>
  );
}
