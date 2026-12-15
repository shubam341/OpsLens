import { useCallback, useMemo, useState } from 'react';
import useDebounce from './useDebounce';

/** Filter + pagination state with a debounced free-text search; page resets on filter change. */
export default function useListQuery(initial = {}, { limit = 10 } = {}) {
  const [filters, setFilters] = useState(initial);
  const [page, setPage] = useState(1);
  const debouncedQ = useDebounce(filters.q ?? '', 350);

  const setFilter = useCallback((key, value) => {
    setFilters((f) => ({ ...f, [key]: value }));
    setPage(1);
  }, []);

  const params = useMemo(() => ({ ...filters, q: debouncedQ, page, limit }), [filters, debouncedQ, page, limit]);
  return { filters, setFilter, page, setPage, params };
}
