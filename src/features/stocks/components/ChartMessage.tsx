import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import LinearProgress from '@mui/material/LinearProgress';
import Typography from '@mui/material/Typography';
import type { ChartInterval } from '../schema';
import { INTERVAL_NAMES } from './candles';
import type { ChartState } from './useStockCandles';

interface ChartMessageProps {
  state: Exclude<ChartState, 'ready'>;
  interval: ChartInterval;
  hasLines: boolean;
  onRetry: () => void;
  /** 작성·수정에만 있다. */
  onShowDaily?: () => void;
}

/** 차트를 보이지 못하는 이유. 차트와 같은 자리에 보여 아래 내용이 밀리지 않는다. */
export function ChartMessage(props: ChartMessageProps) {
  const { state, interval, onRetry, onShowDaily } = props;
  const { action } = MESSAGES[state];
  return (
    <Box
      sx={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 1.5,
        p: 2,
        textAlign: 'center',
      }}
    >
      {state === 'loading' && (
        <LinearProgress
          aria-label="봉 데이터를 불러오는 중"
          sx={{ position: 'absolute', top: 0, left: 0, right: 0 }}
        />
      )}
      <Reason {...props} />
      {action && (
        <Box sx={{ display: 'flex', gap: 0.5 }}>
          <Button size="small" variant="outlined" onClick={onRetry}>
            {action}
          </Button>
          {state === 'empty' && onShowDaily && interval !== '1d' && (
            <Button size="small" onClick={onShowDaily}>
              일봉으로 보기
            </Button>
          )}
        </Box>
      )}
    </Box>
  );
}

function Reason({ state, interval, hasLines, onShowDaily }: ChartMessageProps) {
  const { title, text, editText } = MESSAGES[state];
  const isBroken = state === 'failed' || state === 'undrawable';
  return (
    <Typography
      component="div"
      variant="body2"
      role="status"
      sx={{ fontWeight: 400, color: 'text.secondary' }}
    >
      {title && (
        <Typography variant="button" component="div" sx={{ fontWeight: 600, color: 'text.primary' }}>
          {title(INTERVAL_NAMES[interval])}
        </Typography>
      )}
      {(onShowDaily && editText) ?? text}{' '}
      {isBroken && hasLines && `${onShowDaily ? '그린' : '저장된'} 선은 그대로 있습니다.`}
    </Typography>
  );
}

const MESSAGES: Record<
  ChartMessageProps['state'],
  {
    title?: (interval: string) => string;
    text?: string;
    /** 작성·수정에서 `text` 대신 보일 문구 */
    editText?: string;
    action?: string;
  }
> = {
  none: {
    title: () => '종목코드를 입력하면 차트가 나타납니다',
    text: '매수일시와 매도일시를 넣으면 그 시점에 화살표가 표시됩니다.',
  },
  loading: { text: '봉 데이터를 불러오는 중입니다' },
  unknown: {
    title: () => '차트를 볼 수 없는 종목코드입니다',
    text: '일지의 다른 내용은 아래에서 볼 수 있습니다.',
    editText: '코드를 확인해 주세요. 차트 없이도 일지는 저장할 수 있습니다.',
  },
  empty: {
    title: (interval) => `이 시기의 ${interval}이 없습니다`,
    text: '잠시 뒤 다시 조회해 주세요.',
    action: '다시 조회',
  },
  failed: { title: () => '가격 데이터를 불러오지 못했습니다', action: '다시 시도' },
  undrawable: {
    title: () => '차트를 표시하지 못했습니다',
    text: '계속되면 화면을 새로고침해 주세요.',
    action: '다시 시도',
  },
};
