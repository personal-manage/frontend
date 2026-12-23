import {
  type QueryClient,
  type QueryKey,
  queryOptions,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { http } from '@/shared/api/http';
import {
  filledFilter,
  type Journal,
  type JournalFilter,
  type JournalFormValues,
  journalListSchema,
  journalSchema,
  mistakeTypesSchema,
  toJournalBody,
} from './schema';

export const PAGE_SIZE = 20;

const journals = ['stocks', 'journals'] as const;
const journalLists = [...journals, 'list'] as const;
const keys = {
  journals,
  journalLists,
  journalList: (filter: JournalFilter, page: number) => [...journalLists, filter, page] as const,
  journal: (journalId: string) => [...journals, 'detail', journalId] as const,
  mistakeTypes: ['stocks', 'mistake-types'] as const,
};

export const journalListQuery = ({ filter, page }: { filter: JournalFilter; page: number }) =>
  queryOptions({
    queryKey: keys.journalList(filter, page),
    queryFn: async ({ signal }) => {
      const params = { ...filledFilter(filter), page, size: PAGE_SIZE };
      const { data } = await http.get<unknown>('/stocks/journals', { params, signal });
      return journalListSchema.parse(data);
    },
  });

/** 일지 하나. 없는 일지는 오류 화면과 다르게 알리므로 오류로 던지지 않고 null로 돌려준다. */
export const journalQuery = (journalId: string) =>
  queryOptions({
    queryKey: keys.journal(journalId),
    queryFn: async ({ signal }) => {
      if (!/^\d+$/.test(journalId)) return null;
      const { status, data } = await http.get<unknown>(`/stocks/journals/${journalId}`, {
        signal,
        validateStatus: (code) => (code >= 200 && code < 300) || code === 404,
      });
      return status === 404 ? null : journalSchema.parse(data);
    },
  });

export const useCreateJournal = () =>
  useSaveJournal((values) => http.post('/stocks/journals', toJournalBody(values)));

/** 일지를 고친다. `received`는 폼을 열 때 받은 일지이고, 그 뒤에 바뀌었으면 서버가 409로 거부한다. */
export const useUpdateJournal = (received: Journal) =>
  useSaveJournal((values) =>
    http.put(`/stocks/journals/${received.journal_id}`, {
      ...toJournalBody(values, received),
      updated_at: received.updated_at,
    }),
  );

/** 일지를 저장한다. 저장 중에 화면을 떠나도 목록과 상세는 새 값이 된다. */
function useSaveJournal(send: (values: JournalFormValues) => Promise<{ data: unknown }>) {
  const queryClient = useQueryClient();
  return useMutation({
    // 연결이 끊겼을 때 기다렸다 보내지 않고 바로 실패를 알린다.
    networkMode: 'always',
    mutationFn: async (values: JournalFormValues) => journalSchema.parse((await send(values)).data),
    onSuccess: (journal) => {
      const { queryKey } = journalQuery(journal.journal_id);
      queryClient.setQueryData(queryKey, journal);
      // 저장하기 전에 보낸 조회가 뒤늦게 예전 값으로 덮지 않게 한다.
      if (queryClient.isFetching({ queryKey }) > 0) refresh(queryClient, queryKey);
    },
    // 실패로 보여도 저장됐을 수 있으므로 그때는 상세까지 새로 조회하게 한다.
    onSettled: (_, error) => refresh(queryClient, error ? keys.journals : keys.journalLists),
  });
}

/** 받아 둔 것을 예전 것으로 표시한다. 보이는 것은 바로, 나머지는 다음에 열 때 loader가 조회한다. */
function refresh(queryClient: QueryClient, queryKey: QueryKey) {
  const loading = queryClient
    .getQueryCache()
    .findAll({ queryKey, type: 'inactive', fetchStatus: 'fetching' });
  void queryClient.invalidateQueries({ queryKey });
  for (const query of loading) {
    // 저장이 끝나기 전에 보낸 조회라 예전 값이 올 수 있다. 끊으면 이동이 실패하므로 끝난 뒤 표시한다.
    void Promise.allSettled([query.promise]).then(() =>
      queryClient.invalidateQueries({ queryKey: query.queryKey, exact: true }),
    );
  }
}

export const mistakeTypesQuery = queryOptions({
  queryKey: keys.mistakeTypes,
  queryFn: async ({ signal }) => {
    const { data } = await http.get<unknown>('/common-codes/MISTAKE_TYPE', { signal });
    return mistakeTypesSchema.parse(data);
  },
});
