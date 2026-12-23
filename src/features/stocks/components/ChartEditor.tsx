import InfoIcon from '@mui/icons-material/InfoOutlined';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import FormHelperText from '@mui/material/FormHelperText';
import Typography from '@mui/material/Typography';
import { useRef } from 'react';
import { flushSync } from 'react-dom';
import { useController, type UseFormReturn, useWatch } from 'react-hook-form';
import {
  type ChartInterval,
  type ChartStock,
  chartInterval,
  isSameCode,
  type JournalFormValues,
  type JournalStock,
} from '../schema';
import { ChartTools } from './ChartTools';
import { ErrorMessage } from './ErrorMessage';
import { StockChart } from './StockChart';
import { useFieldError } from './useFieldError';
import { useReceivedStock } from './useReceivedStock';
import { hasNoChart } from './useStockCandles';

interface ChartEditorProps {
  index: number;
  form: UseFormReturn<JournalFormValues>;
  stock: ChartStock;
  saved: JournalStock[];
  /** 폼을 연 뒤에 받은 종목의 1년이 지났다. */
  onExpire: (stock: JournalStock) => void;
}

/** 작성·수정의 차트. 매수한 지 1년이 지난 종목은 상세처럼 보기만 한다. */
export function ChartEditor({ index, form, stock, saved, onExpire }: ChartEditorProps) {
  const { control, clearErrors } = form;
  const name = `stocks.${index}` as const;
  const { field } = useController({ control, name: `${name}.chart_interval` });
  const editable = useWatch({ control, name: `${name}.chart_editable` });
  const error = useFieldError(control, `${name}.chart_interval`);
  const status = useSaveStatus({ index, form, stock });

  const pick = (interval: ChartInterval) => {
    clearErrors([`${name}.chart_interval`, `${name}.chart_editable`]);
    field.onChange(interval);
  };

  if (!editable) return <LockedChart stock={stock} />;
  return (
    <>
      <RestoreAlert {...{ index, form, saved, onExpire }} />
      <StockChart
        stock={stock}
        height={HEIGHT}
        editor={{
          tools: (state) => (
            <>
              <ChartTools
                interval={chartInterval(stock)}
                disabled={hasNoChart(state)}
                onPick={pick}
                ref={field.ref}
              />
              {error && (
                <FormHelperText error sx={{ px: 1.5, pb: 0.5 }}>
                  <ErrorMessage text={error.message} />
                </FormHelperText>
              )}
            </>
          ),
          status,
          showDaily: () => pick('1d'),
        }}
      />
    </>
  );
}

// 노트북 높이에서도 차트와 거래 정보가 함께 보이게 한다.
const HEIGHT = { xs: 280, md: 'clamp(240px, 100vh - 480px, 320px)' };

function LockedChart({ stock }: Pick<ChartEditorProps, 'stock'>) {
  return (
    <>
      <Typography
        variant="body2"
        sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 1, fontWeight: 400 }}
      >
        <InfoIcon sx={{ fontSize: 16, color: 'text.secondary' }} />
        매수한 지 1년이 지나 봉과 선을 바꿀 수 없습니다
      </Typography>
      <StockChart stock={stock} height={HEIGHT} />
    </>
  );
}

/** 선의 수와, 봉이나 선이 저장된 것과 다른지. */
function useSaveStatus({ index, form, stock }: Pick<ChartEditorProps, 'index' | 'form' | 'stock'>) {
  const received = useReceivedStock(form.control, index);
  const { chart_interval: interval, chart_lines: lines } = stock;
  const changed =
    interval !== (received?.chart_interval ?? null) ||
    JSON.stringify(lines) !== JSON.stringify(received?.chart_lines ?? []);
  if (!changed && lines.length === 0) return null;
  return { text: `선 ${lines.length}개 · ${changed ? '저장 전' : '저장됨'}`, changed };
}

/** 열어 둔 사이에 1년이 지나 저장이 거부됐을 때, 저장된 봉과 선으로 되돌리는 알림. */
function RestoreAlert({ index, form, saved, onExpire }: Omit<ChartEditorProps, 'stock'>) {
  const { control, getValues, setValue, clearErrors } = form;
  const name = `stocks.${index}` as const;
  const { field } = useController({ control, name: `${name}.chart_editable` });
  const error = useFieldError(control, `${name}.chart_editable`);
  const alertRef = useRef<HTMLDivElement>(null);
  if (!error) return null;

  const code = getValues(`${name}.stock_code`);
  const old = saved.find((one) => isSameCode(one.stock_code, code));
  const restore = (stock: JournalStock) => {
    // 누른 버튼이 사라지므로 초점을 종목 구역으로 옮긴다.
    const section = alertRef.current?.closest<HTMLElement>('section');
    flushSync(() => {
      setValue(`${name}.chart_interval`, stock.chart_interval, { shouldDirty: true });
      setValue(`${name}.chart_lines`, stock.chart_lines, { shouldDirty: true });
      field.onChange(false);
      onExpire(stock);
      clearErrors([`${name}.chart_interval`, `${name}.chart_editable`]);
    });
    section?.focus();
  };
  return (
    <Alert ref={alertRef} severity="error" sx={{ mb: 1.5 }}>
      {error.message}
      {old && (
        <Box sx={{ mt: 1 }}>
          <Button size="small" variant="outlined" ref={field.ref} onClick={() => restore(old)}>
            저장된 봉과 선으로 되돌리기
          </Button>
        </Box>
      )}
    </Alert>
  );
}
