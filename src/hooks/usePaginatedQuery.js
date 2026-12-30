import { useState, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

/**
 * Hook para paginação client-side com cache React Query.
 * Carrega um lote maior (batchSize) e pagina localmente, evitando
 * múltiplas chamadas à API por cada página.
 */
export function usePaginatedQuery(entityName, options = {}) {
  const { limit = 20, filter = {}, sort = "-updated_date", batchSize = 200, enabled = true } = options;
  const [page, setPage] = useState(1);
  const [localFilter, setLocalFilter] = useState(filter);
  const [search, setSearch] = useState("");

  const filterKey = JSON.stringify(localFilter);
  const { data, isLoading, error, refetch, isFetching } = useQuery({
    queryKey: [entityName, "paginated", filterKey, sort, batchSize],
    queryFn: async () => {
      const hasFilter = Object.keys(localFilter).length > 0;
      const records = hasFilter
        ? await base44.entities[entityName].filter(localFilter, sort, batchSize)
        : await base44.entities[entityName].list(sort, batchSize);
      return records;
    },
    enabled,
    staleTime: 30000,
    gcTime: 300000,
    refetchOnWindowFocus: false,
  });

  const filteredData = useMemo(() => {
    if (!data) return [];
    if (!search.trim()) return data;
    const q = search.toLowerCase();
    return data.filter(r => JSON.stringify(r).toLowerCase().includes(q));
  }, [data, search]);

  const total = filteredData.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const currentPage = Math.min(page, totalPages);
  const paginatedData = useMemo(() => {
    const start = (currentPage - 1) * limit;
    return filteredData.slice(start, start + limit);
  }, [filteredData, currentPage, limit]);

  const setFilter = useCallback((f) => { setLocalFilter(f); setPage(1); }, []);
  const goToPage = useCallback((p) => setPage(Math.max(1, Math.min(p, totalPages))), [totalPages]);

  return {
    data: paginatedData,
    allData: data,
    filteredData,
    total, totalPages, currentPage,
    setPage: goToPage, setPageRaw: setPage,
    isLoading, isFetching, error, refetch,
    filter: localFilter, setFilter,
    search, setSearch,
    limit,
  };
}