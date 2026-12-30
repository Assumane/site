import { createContext, useContext, useMemo, useCallback } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const CustomizationContext = createContext(null);

export function CustomizationProvider({ children }) {
  const { data: customizations = [] } = useQuery({
    queryKey: ["customizations"],
    queryFn: () => base44.entities.Customization.list(),
    staleTime: 1000 * 60 * 5, // customizations change rarely; rely on invalidation on mutation
  });

  // Mapa de label overrides: { [key]: label }
  const labelMap = useMemo(() => {
    const map = {};
    customizations
      .filter(c => c.type === "label_override" && c.active)
      .forEach(c => { map[c.key] = c.label; });
    return map;
  }, [customizations]);

  // t(key, fallback) — retorna o label personalizado ou o fallback
  const t = useCallback((key, fallback = "") => {
    return labelMap[key] ?? fallback;
  }, [labelMap]);

  // Campos personalizados por módulo
  const customFields = useCallback((module) => {
    return customizations
      .filter(c => c.type === "custom_field" && c.active && (c.module === module || c.module === "global"))
      .map(c => {
        let config = {};
        try { config = JSON.parse(c.config || "{}"); } catch {}
        return { id: c.id, key: c.key, label: c.label, module: c.module, ...config };
      });
  }, [customizations]);

  // KPIs personalizados por módulo
  const customKpis = useCallback((module) => {
    return customizations
      .filter(c => c.type === "custom_kpi" && c.active && (c.module === module || c.module === "global"))
      .map(c => {
        let config = {};
        try { config = JSON.parse(c.config || "{}"); } catch {}
        return { id: c.id, key: c.key, label: c.label, module: c.module, ...config };
      });
  }, [customizations]);

  // Filtros personalizados por módulo
  const customFilters = useCallback((module) => {
    return customizations
      .filter(c => c.type === "custom_filter" && c.active && (c.module === module || c.module === "global"))
      .map(c => {
        let config = {};
        try { config = JSON.parse(c.config || "{}"); } catch {}
        return { id: c.id, key: c.key, label: c.label, module: c.module, ...config };
      });
  }, [customizations]);

  // Relatórios personalizados
  const customReports = useMemo(() => {
    return customizations
      .filter(c => c.type === "custom_report" && c.active)
      .map(c => {
        let config = {};
        try { config = JSON.parse(c.config || "{}"); } catch {}
        return { id: c.id, key: c.key, label: c.label, module: c.module, ...config };
      });
  }, [customizations]);

  // Dashboards personalizados
  const customDashboards = useMemo(() => {
    return customizations
      .filter(c => c.type === "custom_dashboard" && c.active)
      .map(c => {
        let config = {};
        try { config = JSON.parse(c.config || "{}"); } catch {}
        return { id: c.id, key: c.key, label: c.label, module: c.module, ...config };
      });
  }, [customizations]);

  const value = useMemo(() => ({
    t,
    customFields,
    customKpis,
    customFilters,
    customReports,
    customDashboards,
    allCustomizations: customizations,
  }), [t, customFields, customKpis, customFilters, customReports, customDashboards, customizations]);

  return (
    <CustomizationContext.Provider value={value}>
      {children}
    </CustomizationContext.Provider>
  );
}

export function useCustomizations() {
  const ctx = useContext(CustomizationContext);
  if (!ctx) {
    // Fallback se o provider não estiver montado
    return {
      t: (_key, fallback = "") => fallback,
      customFields: () => [],
      customKpis: () => [],
      customFilters: () => [],
      customReports: [],
      customDashboards: [],
      allCustomizations: [],
    };
  }
  return ctx;
}