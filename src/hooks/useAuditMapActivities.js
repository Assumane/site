import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const listKey = ["audit-map", "activities"];
const summaryKey = ["audit-map", "summary"];

export function useAuditMapActivities() {
  const client = useQueryClient();
  const [now, setNow] = useState(Date.now);
  const list = useInfiniteQuery({
    queryKey: listKey,
    initialPageParam: undefined,
    queryFn: ({ pageParam }) => base44.entities.UserActivity.filter({}, { sort: "-last_seen", limit: 100, cursor: pageParam }),
    getNextPageParam: (page) => page.has_more ? page.next_cursor : undefined,
    staleTime: 30000,
    retry: false,
  });
  const summary = useQuery({
    queryKey: summaryKey,
    queryFn: async () => {
      const since = new Date(Date.now() - 120000).toISOString();
      const onlineQuery = { is_online: { $ne: false }, last_seen: { $gte: since } };
      const [online, moving, offline] = await Promise.all([
        base44.entities.UserActivity.count(onlineQuery),
        base44.entities.UserActivity.count({ ...onlineQuery, is_moving: true, gps_status: "captured", gps_captured_at: { $gte: since } }),
        base44.entities.UserActivity.count({ $or: [{ is_online: false }, { last_seen: { $lt: since } }, { last_seen: { $exists: false } }] }),
      ]);
      return { online, moving, stationary: Math.max(0, online - moving), offline };
    },
    staleTime: 30000,
    retry: false,
  });

  useEffect(() => {
    let timer;
    let live = true;
    const unsubscribe = base44.entities.UserActivity.subscribe((event) => {
      if (!live) return;
      const id = event.id || event.data?.id;
      if (!id) return;
      client.setQueryData(listKey, (previous) => {
        if (!previous) return previous;
        const exists = previous.pages.some((page) => page.items.some((item) => item.id === id));
        return { ...previous, pages: previous.pages.map((page, index) => ({
          ...page,
          items: event.type === "delete" ? page.items.filter((item) => item.id !== id)
            : !exists && index === 0 ? [{ ...event.data, id }, ...page.items]
            : page.items.map((item) => item.id === id ? { ...item, ...event.data, id } : item),
        })) };
      });
      if (!timer) timer = setTimeout(() => {
        timer = undefined;
        client.invalidateQueries({ queryKey: summaryKey });
      }, 5000);
    });
    const clock = setInterval(() => setNow(Date.now()), 10000);
    const refresh = () => {
      if (!document.hidden) client.invalidateQueries({ queryKey: ["audit-map"] });
    };
    window.addEventListener("online", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      live = false;
      unsubscribe();
      clearTimeout(timer);
      clearInterval(clock);
      window.removeEventListener("online", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [client]);

  return { ...list, activities: list.data?.pages.flatMap((page) => page.items) || [], summary: summary.data, summaryError: summary.isError, now };
}