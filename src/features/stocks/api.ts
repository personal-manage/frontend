import { queryOptions } from '@tanstack/react-query';
import { http } from '@/shared/api/http';
import {
  filledFilter,
  type JournalFilter,
  journalListSchema,
  journalSchema,
  mistakeTypesSchema,
} from './schema';

export const PAGE_SIZE = 20;

const keys = {
  journalList: (filter: JournalFilter, page: number) =>
    ['stocks', 'journals', 'list', filter, page] as const,
  journal: (journalId: string) => ['stocks', 'journals', 'detail', journalId] as const,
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

export const mistakeTypesQuery = queryOptions({
  queryKey: keys.mistakeTypes,
  queryFn: async ({ signal }) => {
    const { data } = await http.get<unknown>('/common-codes/MISTAKE_TYPE', { signal });
    return mistakeTypesSchema.parse(data);
  },
});
