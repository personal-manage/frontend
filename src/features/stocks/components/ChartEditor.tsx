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
import { ChartLineList } from './ChartLineList';
import { ChartTools } from './ChartTools';
import { ErrorMessage } from './ErrorMessage';
import { StockChart } from './StockChart';
import { useFieldError } from './useFieldError';
import { handleLineKeys, useLineDrawing } from './useLineDrawing';
import type { Lines } from './useLines';
import { useReceivedStock } from './useReceivedStock';

interface ChartEditorProps {
  index: number;
  form: UseFormReturn<JournalFormValues>;
  stock: ChartStock;
  lines: Lines;
  saved: JournalStock[];
  /** 폼을 연 뒤에 받은 종목의 1년이 지났다. */
  onExpire: (stock: JournalStock) => void;
}

/** 작성·수정의 차트. 매수한 지 1년이 지난 종목은 상세처럼 보기만 한다. */
export function ChartEditor(props: ChartEditorProps) {
  const { index, form, stock, lines } = props;
  const { control } = form;
  const { ref, pick } = useIntervalField(props);
  const editable = useWatch({ control, name: `stocks.${index}.chart_editable` });
  const status = useSaveStatus(props);
  const drawing = useLineDrawing(props);
  const listRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const interval = chartInterval(stock);

  if (!editable) return <LockedChart stock={stock} />;
  return (
    <>
      <RestoreAlert {...props} />
      <StockChart
        stock={stock}
        height={HEIGHT}
        editor={{
          tools: (state) => (
            <>
              <ChartTools
                {...{ interval, state, lines, drawing, ref }}
                onPick={pick}
                // 목록이 화면 밖에 있을 때 누른 자리에서 벗어나지 않게 한다.
                onUndoneAll={() => toggleRef.current?.focus({ preventScroll: true })}
              />
              <ToolError {...{ index, form }} field="chart_interval" />
              <ToolError {...{ index, form }} field="chart_lines" />
            </>
          ),
          status,
          drawing,
          onKeyDown: (event) => handleLineKeys(event, drawing, lines.undo, listRef.current),
          lineList: (state) => (
            <div ref={listRef}>
              <ChartLineList {...{ index, control, lines, interval, state, toggleRef }} />
            </div>
          ),
          showDaily: () => pick('1d'),
        }}
      />
    </>
  );
}

// 노트북 높이에서도 차트와 거래 정보가 함께 보이게 한다.
const HEIGHT = { xs: 280, md: 'clamp(240px, 100vh - 480px, 320px)' };

/** 고른 봉. 다른 봉을 고르면 그 종목의 봉이 거부된 오류를 지운다. */
function useIntervalField({ index, form }: Pick<ChartEditorProps, 'index' | 'form'>) {
  const name = `stocks.${index}` as const;
  const { field } = useController({ control: form.control, name: `${name}.chart_interval` });
  const pick = (next: ChartInterval) => {
    form.clearErrors([`${name}.chart_interval`, `${name}.chart_editable`]);
    field.onChange(next);
  };
  return { ref: field.ref, pick };
}

interface ToolErrorProps extends Pick<ChartEditorProps, 'index' | 'form'> {
  field: 'chart_interval' | 'chart_lines';
}

/** 봉이나 선 전체의 오류. 선 하나의 오류는 선 목록에 있고 여기에는 문구가 없다. */
function ToolError({ index, form, field }: ToolErrorProps) {
  const message = useFieldError(form.control, `stocks.${index}.${field}`)?.message;
  if (message === undefined) return null;
  return (
    <FormHelperText error sx={{ px: 1.5, pb: 0.5 }}>
      <ErrorMessage text={message} />
    </FormHelperText>
  );
}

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
function useSaveStatus({ index, form, stock, lines: { lines } }: ChartEditorProps) {
  const received = useReceivedStock(form.control, index);
  const changed =
    stock.chart_interval !== (received?.chart_interval ?? null) ||
    JSON.stringify(lines) !== JSON.stringify(received?.chart_lines ?? []);
  if (!changed && lines.length === 0) return null;
  return { text: `선 ${lines.length}개 · ${changed ? '저장 전' : '저장됨'}`, changed };
}

/** 열어 둔 사이에 1년이 지나 저장이 거부됐을 때, 저장된 봉과 선으로 되돌리는 알림. */
function RestoreAlert({ index, form, lines, saved, onExpire }: ChartEditorProps) {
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
      lines.forget();
      clearErrors([`${name}.chart_interval`, `${name}.chart_lines`, `${name}.chart_editable`]);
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
