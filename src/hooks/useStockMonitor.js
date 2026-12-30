import { useEffect } from "react";
import { base44 } from "@/api/base44Client";

const OPEN_STATUSES = ["pendente_analise", "aprovado", "em_cotacao", "fornecedor_selecionado", "pedido_compra"];

/**
 * Monitora os níveis de stock e abre automaticamente processos de compra
 * quando um item atinge ou fica abaixo do nível mínimo.
 * Previne duplicação: se já existe um processo aberto para o item, não cria novo.
 */
export function useStockMonitor(user) {
  useEffect(() => {
    if (!user || !["admin", "super_admin", "gestor"].includes(user.role)) return;

    const checkStock = async () => {
      try {
        const parts = await base44.entities.Part.list("-updated_date", 200);
        const lowStock = parts.filter(p =>
          p.current_stock <= p.min_stock &&
          p.min_stock > 0 &&
          p.auto_purchase_enabled !== false
        );
        if (lowStock.length === 0) return;

        const existingRequests = await base44.entities.PurchaseRequest.list("-created_date", 200);

        for (const part of lowStock) {
          const hasOpen = existingRequests.some(r =>
            r.part_id === part.id && OPEN_STATUSES.includes(r.status)
          );
          if (hasOpen) continue;

          const recommended = part.recommended_replenishment > 0
            ? part.recommended_replenishment
            : Math.max(1, (part.max_stock || part.min_stock * 2) - part.current_stock);

          const priority = part.replenishment_priority ||
            (part.current_stock <= (part.min_stock * 0.5) ? "critica" : "alta");

          await base44.entities.PurchaseRequest.create({
            request_number: `PC-2026-${String(Date.now()).slice(-6)}`,
            part_id: part.id,
            part_name: part.name,
            part_code: part.code,
            current_stock: part.current_stock,
            min_stock: part.min_stock,
            max_stock: part.max_stock || 0,
            recommended_quantity: recommended,
            requested_quantity: recommended,
            corridor: part.corridor,
            priority,
            preferred_supplier: part.preferred_supplier || part.supplier || "",
            buyer_name: part.buyer_name || "",
            reason: "Stock atingiu nível mínimo — reposição automática",
            alert_date: new Date().toISOString(),
            status: "pendente_analise",
            type: "automatico",
          });
        }
      } catch {}
    };

    checkStock();
    const timer = setInterval(checkStock, 60000);
    return () => clearInterval(timer);
  }, [user]);
}