import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { notifySynced } from "@/lib/realtimeSyncContext";

/**
 * Subscribes to an entity and applies granular cache updates on any
 * create/update/delete event — updating only the changed record in-place
 * instead of refetching the entire list.
 *
 * This preserves: scroll position, filters, search, selection, page,
 * and any in-progress form/modal state (React Query never remounts components).
 *
 * @param {string} entityName - Entity name, e.g. "Equipment"
 * @param {Array|string} queryKey - Query key to update on change
 */
export function useRealtimeSync(entityName, queryKey) {
  const queryClient = useQueryClient();
  const keyStr = JSON.stringify(queryKey);

  useEffect(() => {
    let createDebounce;
    const unsubscribe = base44.entities[entityName].subscribe((event) => {
      notifySynced();
      const { type, data, id } = event;

      // Granular cache update — update only the changed record
      queryClient.setQueriesData({ queryKey }, (oldData) => {
        if (!oldData) return oldData;

        // Handle both array and { data: [...] } structures
        const isWrapped = !Array.isArray(oldData) && oldData.data && Array.isArray(oldData.data);
        const records = isWrapped ? oldData.data : oldData;
        if (!Array.isArray(records)) return oldData;

        if (type === "create" && data) {
          if (!records.some((r) => r.id === data.id)) {
            const updated = [data, ...records];
            return isWrapped ? { ...oldData, data: updated } : updated;
          }
          return oldData;
        }

        if (type === "update" && data) {
          const updated = records.map((r) => (r.id === id ? { ...r, ...data } : r));
          return isWrapped ? { ...oldData, data: updated } : updated;
        }

        if (type === "delete") {
          const filtered = records.filter((r) => r.id !== id);
          return isWrapped ? { ...oldData, data: filtered } : filtered;
        }

        return oldData;
      });

      // For create events, also trigger a background refetch (debounced)
      // to ensure correct sort order and filter inclusion.
      // refetchType: 'active' ensures it only refetches if the query is active.
      if (type === "create") {
        clearTimeout(createDebounce);
        createDebounce = setTimeout(() => {
          queryClient.invalidateQueries({ queryKey, refetchType: "active" });
        }, 800);
      }
    });

    return () => {
      clearTimeout(createDebounce);
      unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityName, keyStr, queryClient]);
}