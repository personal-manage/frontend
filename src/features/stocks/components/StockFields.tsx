import RemoveIcon from '@mui/icons-material/DeleteOutlined';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { type FocusEvent, type ReactNode, type Ref, useImperativeHandle } from 'react';
import { type Control, type UseFormReturn, useWatch } from 'react-hook-form';
import type { JournalFormValues, JournalStock } from '../schema';
import { ChartEditor } from './ChartEditor';
import { MistakeTypesField, PlanField } from './ChoiceFields';
import { railColumns, sevenColumns } from './columns';
import { ConfirmDialog } from './ConfirmDialog';
import { ContentField } from './ContentField';
import { DateTimeField } from './DateTimeField';
import { ErrorMessage } from './ErrorMessage';
import { NumberField } from './NumberField';
import { useChartStock } from './useChartStock';
import { useFieldError } from './useFieldError';
import { useLines } from './useLines';
import type { StockHandle } from './useStockSections';

interface StockFieldsProps {
  index: number;
  stockCount: number;
  onRemove: () => void;
  form: UseFormReturn<JournalFormValues>;
  /** 수정할 때 받은 종목 */
  saved: JournalStock[];
  /** 폼을 연 뒤에 받은 종목의 1년이 지났다. */
  onExpire: (stock: JournalStock) => void;
  ref: Ref<StockHandle>;
}

/** 종목 하나의 입력란. 제목 줄, 차트, 거래 정보, 내 기록 순서다. */
export function StockFields(props: StockFieldsProps) {
  const { index, stockCount, onRemove, form, saved, onExpire, ref } = props;
  const { control } = form;
  const lines = useLines(index, form);
  const shown = useChartStock({ index, form, saved, onReplace: lines.forget });
  const { stock, stockName, leave, leaveTimes, codeDialog } = shown;
  useImperativeHandle(ref, () => ({ leave }));
  return (
    <>
      <Box
        component="section"
        aria-label={`종목 ${index + 1}`}
        tabIndex={-1}
        sx={{ pt: 2.5, pb: 3.5, borderTop: 1, borderColor: 'text.primary' }}
      >
        <StockHeader {...{ index, stockCount, onRemove, control, stockName }} onLeave={leave} />
        <ChartEditor {...{ index, form, stock, lines, saved, onExpire }} />
        <Part title="거래 정보" onBlur={leaveTimes}>
          <TradeFields index={index} control={control} />
        </Part>
        <Part title="내 기록">
          <NoteFields index={index} control={control} />
        </Part>
      </Box>
      <ConfirmDialog {...codeDialog} />
    </>
  );
}

interface StockHeaderProps extends Pick<StockFieldsProps, 'index' | 'stockCount' | 'onRemove'> {
  control: Control<JournalFormValues>;
  /** 찾은 이름. 찾지 못했으면 null, 아직 모르면 undefined다. */
  stockName: string | null | undefined;
  /** 종목코드를 다 넣었다. */
  onLeave: () => void;
}

function StockHeader(props: StockHeaderProps) {
  const { index, stockCount, onRemove, control } = props;
  const code = useWatch({ control, name: `stocks.${index}.stock_code` }).trim();
  const only = stockCount === 1;

  return (
    <Box
      sx={{
        display: 'flex',
        flexWrap: { xs: 'wrap', md: 'nowrap' },
        alignItems: 'center',
        columnGap: 2,
        minHeight: { xs: 42, md: 38 },
        mb: 1.5,
      }}
    >
      <Typography variant="h2" sx={{ flex: 'none' }}>
        종목 {index + 1}
      </Typography>
      <CodeField {...props} />
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
        {only && (
          <Typography variant="caption" sx={{ color: 'text.secondary' }}>
            종목은 1개 이상 필요합니다
          </Typography>
        )}
        <Button
          size="small"
          color="inherit"
          startIcon={<RemoveIcon />}
          disabled={only}
          aria-label={`종목 ${index + 1}${code && ` · ${code}`} 제거`}
          onClick={onRemove}
        >
          종목 제거
        </Button>
      </Box>
    </Box>
  );
}

function CodeField({ index, stockCount, control, stockName, onLeave }: StockHeaderProps) {
  const name = `stocks.${index}.stock_code` as const;
  const error = useFieldError(control, name);
  // 같은 코드인지는 다른 종목의 코드에도 달려 있어 함께 다시 검사한다.
  const others = Array.from({ length: stockCount }, (_, i) => `stocks.${i}.stock_code` as const);
  const { onBlur, ...input } = control.register(name, {
    deps: others.filter((other) => other !== name),
  });

  return (
    <TextField
      id={name}
      label="종목코드"
      required
      autoComplete="off"
      {...input}
      onBlur={(event) => {
        void onBlur(event);
        onLeave();
      }}
      error={Boolean(error)}
      helperText={error ? <ErrorMessage text={error.message} /> : nameHelp(stockName)}
      sx={{
        order: { xs: 1, md: 0 },
        flex: { xs: '1 0 100%', md: 1 },
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: '4px 12px',
        '& .MuiInputLabel-root': { mb: 0 },
        '& .MuiInputBase-root': { width: 140 },
        '& .MuiFormHelperText-root': { m: 0, fontSize: 13 },
      }}
    />
  );
}

function nameHelp(stockName: StockHeaderProps['stockName']) {
  if (stockName === null) return '종목명을 찾지 못했습니다';
  if (!stockName) return undefined;
  return (
    <Box component="span" sx={{ typography: 'body1', fontWeight: 500, color: 'text.primary' }}>
      {stockName}
    </Box>
  );
}

type PartProps = Pick<StockHeaderProps, 'index' | 'control'>;

const price = { unit: '원', inputMode: 'decimal' } as const;

function TradeFields({ index, control }: PartProps) {
  const at = <Field extends string>(field: Field) =>
    ({ name: `stocks.${index}.${field}`, control }) as const;

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          md: 'repeat(2, minmax(190px, 1.8fr) minmax(0, 1fr))',
          lg: 'repeat(2, minmax(190px, 1.4fr) minmax(0, 1fr))',
        },
        gap: { xs: 1.5, md: '12px 16px' },
        // 네 칸, 두 칸으로는 일시의 끝이 잘리는 폭에서 칸을 줄인다.
        '@media (max-width: 899.95px)': {
          gridTemplateColumns: 'minmax(0, 1.75fr) minmax(0, 1fr)',
        },
        '@media (max-width: 359.95px)': { gridTemplateColumns: 'minmax(0, 1fr)' },
      }}
    >
      <DateTimeField
        {...at('bought_at')}
        label="매수일시"
        help="나눠 샀으면 첫 매수 시각"
        required
        recheck={at('sold_at').name}
      />
      <NumberField {...at('buy_price')} {...price} label="매수가" help="나눠 샀으면 평균 단가" />
      <DateTimeField {...at('sold_at')} label="매도일시" help="나눠 팔았으면 마지막 매도 시각" />
      <NumberField {...at('sell_price')} {...price} label="매도가" help="나눠 팔았으면 평균 단가" />
      <NumberField
        {...at('buy_quantity')}
        label="매수 수량"
        unit="주"
        help="나눠 샀으면 합계"
        inputMode="numeric"
        required
      />
      <NumberField
        {...at('realized_pnl')}
        label="실현손익"
        unit="원"
        help="수수료와 세금을 뺀 금액"
      />
    </Box>
  );
}

function NoteFields({ index, control }: PartProps) {
  return (
    <Box sx={{ display: { lg: 'grid' }, gridTemplateColumns: sevenColumns, gap: 1.5 }}>
      <Box sx={{ gridColumn: 'span 4', mt: { lg: -0.75 } }}>
        <ContentField
          name={`stocks.${index}.content`}
          label="내용"
          topHeading={4}
          control={control}
        />
      </Box>
      <Box
        sx={{
          gridColumn: '5 / -1',
          display: 'flex',
          flexDirection: { lg: 'column' },
          flexWrap: { xs: 'wrap', lg: 'nowrap' },
          gap: '12px 40px',
          mt: { xs: 2, lg: 0 },
        }}
      >
        <PlanField index={index} control={control} />
        <MistakeTypesField index={index} control={control} />
      </Box>
    </Box>
  );
}

interface PartFrameProps {
  title: string;
  children: ReactNode;
  onBlur?: (event: FocusEvent) => void;
}

function Part({ title, children, onBlur }: PartFrameProps) {
  return (
    <Box
      onBlur={onBlur}
      sx={{
        // 입력란은 넓은 자리가 필요해, 상세보다 넓은 폭에서부터 이름을 위로 올린다.
        ...railColumns,
        display: { lg: 'grid' },
        pt: 2,
        '& + &': { mt: 2, borderTop: 1, borderColor: 'divider' },
      }}
    >
      <Typography variant="h3" sx={{ mb: { xs: 1, lg: 0 } }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}
