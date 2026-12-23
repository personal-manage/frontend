import type { z } from 'zod';

/** 계약의 오류 형식. */
export const fail = (status: number, message: string, fields?: Record<string, string>) =>
  Response.json({ code: `MOCK_${status}`, message, fields }, { status });

export const refuse = (fields: Record<string, string>) =>
  fail(400, '입력값을 확인해 주세요.', fields);

/** 검사에서 걸린 값을 계약의 위치(`stocks.1.sold_at`)로 적는다. 같은 위치는 첫 문구만 보낸다. */
export const reject = ({ issues }: z.ZodError) =>
  refuse(
    Object.fromEntries(
      issues.map(({ path, message }) => [path.join('.'), message] as const).toReversed(),
    ),
  );
