import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";

const CACHE_KEY = "mects_email_alerts_sent";
const CACHE_TTL_MS = 4 * 60 * 60 * 1000; // 4 hours — don't re-send same alert within this window

function getCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) || "{}"); } catch { return {}; }
}
function setCache(cache) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch {}
}
function wasRecentlySent(key) {
  const cache = getCache();
  const ts = cache[key];
  return ts && (Date.now() - ts) < CACHE_TTL_MS;
}
function markSent(key) {
  const cache = getCache();
  cache[key] = Date.now();
  setCache(cache);
}

async function getGestors() {
  try {
    const users = await base44.entities.User.list();
    return users.filter(u => u.role === "gestor" || u.role === "admin");
  } catch { return []; }
}

async function sendAlert({ subject, body }) {
  const gestors = await getGestors();
  for (const g of gestors) {
    if (!g.email) continue;
    await base44.integrations.Core.SendEmail({
      to: g.email,
      from_name: 'SIGMA-MECTS, SA',
      subject,
      body,
    });
  }
}

/**
 * Sends email alerts to gestors when:
 * - A part's stock falls at or below min_stock
 * - Equipment has been in "sob-manutencao" or "entrada" (awaiting repair) for more than maxRepairDays
 */
export function useEmailAlerts({ parts = [], equipment = [], maxRepairDays = 7 }) {
  const sentRef = useRef(false);

  useEffect(() => {
    if (sentRef.current) return;
    if (!parts.length && !equipment.length) return;
    sentRef.current = true;

    // --- Low stock alerts ---
    const lowStock = parts.filter(p =>
      (p.min_stock ?? 0) > 0 && (p.current_stock ?? 0) <= (p.min_stock ?? 0)
    );

    for (const p of lowStock) {
      const key = `lowstock_${p.id}_${p.current_stock}`;
      if (!wasRecentlySent(key)) {
        const subject = `⚠️ SIGMA-MECTS — Stock Crítico: ${p.name}`;
        const body = [
          `Alerta de Stock Crítico — SIGMA-MECTS`,
          ``,
          `A peça "${p.name}" (código: ${p.code || "—"}) atingiu o nível mínimo de stock.`,
          ``,
          `  • Corredor: ${p.corridor || "—"}`,
          `  • Stock actual: ${p.current_stock ?? 0} unidade(s)`,
          `  • Stock mínimo configurado: ${p.min_stock ?? 0} unidade(s)`,
          `  • Fornecedor: ${p.supplier || "—"}`,
          ``,
          `Por favor, proceda ao reabastecimento com urgência para evitar paragens na manutenção.`,
          ``,
          `— SIGMA-MECTS, SA - Sistema Integrado de Gestão e Manutenção`,
        ].join("\n");
        sendAlert({ subject, body }).then(() => markSent(key)).catch(() => {});
      }
    }

    // --- Overdue repair alerts ---
    const now = Date.now();
    const overdueEquipment = equipment.filter(eq => {
      if (eq.status !== "sob-manutencao" && eq.status !== "entrada") return false;
      if (!eq.created_date) return false;
      const created = new Date(eq.created_date).getTime();
      const daysSince = Math.floor((now - created) / (1000 * 60 * 60 * 24));
      return daysSince > maxRepairDays;
    });

    for (const eq of overdueEquipment) {
      const daysSince = Math.floor((now - new Date(eq.created_date).getTime()) / (1000 * 60 * 60 * 24));
      const key = `overdue_${eq.id}_${Math.floor(daysSince / 1)}`;
      if (!wasRecentlySent(key)) {
        const subject = `🔧 SIGMA-MECTS — Reparação Atrasada: Selo ${eq.equipment_number}`;
        const body = [
          `Alerta de Reparação em Atraso — SIGMA-MECTS`,
          ``,
          `O selo "${eq.equipment_number}" (${eq.name || "—"}) excedeu o tempo limite de reparação.`,
          ``,
          `  • Corredor: ${eq.corridor || "—"}`,
          `  • Tipo: ${eq.seal_type || "—"}`,
          `  • Estado actual: ${eq.status}`,
          `  • Avaria: ${eq.damage_type || "—"}`,
          `  • Reparação necessária: ${eq.required_repair || "—"}`,
          `  • Dias em manutenção: ${daysSince} dias (limite: ${maxRepairDays} dias)`,
          ``,
          `Por favor, verifique o estado deste equipamento e tome as acções necessárias.`,
          ``,
          `— SIGMA-MECTS, SA - Sistema Integrado de Gestão e Manutenção`,
        ].join("\n");
        sendAlert({ subject, body }).then(() => markSent(key)).catch(() => {});
      }
    }
  }, [parts, equipment, maxRepairDays]);
}