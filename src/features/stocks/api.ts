import { queryOptions } from '@tanstack/react-query';
import { http } from '@/shared/api/http';
import { filledFilter, type JournalFilter, journalListSchema } from './schema';

export const PAGE_SIZE = 20;

const keys = {
  journalList: (filter: JournalFilter, page: number) =>
    ['stocks', 'journals', 'list', filter, page] as const,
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
