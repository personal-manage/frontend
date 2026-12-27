import { useQuery } from '@tanstack/react-query';
import { useRef } from 'react';
import { tradesQuery } from '../api';

/** 일지를 쓰지 않은 매매. 못 불러와도 나머지 화면을 쓸 수 있게 여기서 실패를 다룬다. */
export function useTrades() {
  const query = useQuery(tradesQuery);
  const { data, isError, isFetching, errorUpdateCount, refetch } = query;
  const ref = useRef<HTMLDivElement>(null);
  return {
    /** 다시 시도해 성공하면 누른 버튼이 사라지므로 초점을 옮길 곳 */
    ref,
    data,
    isFetching,
    /** 아직 한 번도 받지 못했다. 다시 시도하는 동안에도 버튼이 남도록 그대로 참이다. */
    failed: !data && (isError || errorUpdateCount > 0),
    retry: async () => {
      if (!(await refetch()).data) return;
      // 기다리는 동안 다른 입력란으로 갔으면 초점을 빼앗지 않는다.
      const { activeElement: active, body } = document;
      if (!active || active === body || ref.current?.contains(active)) ref.current?.focus();
    },
  };
}
