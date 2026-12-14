import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { summarySchema, type Summary } from "@/lib/schemas";
import { toQuery, type DashFilters } from "@/features/dashboard/filters";

export function useDashboardSummary(filters: DashFilters) {
  const query = toQuery(filters);
  return useQuery({
    queryKey: ["dashboard-summary", query],
    queryFn: () => api<Summary>("/dashboard/summary", { query, schema: summarySchema }),
    placeholderData: keepPreviousData, // no flicker while a filter is applied
  });
}
