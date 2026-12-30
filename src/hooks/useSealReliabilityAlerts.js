import { useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { computeReliability, assessSeal } from "@/lib/sealReliability";

// Alertas inteligentes de fiabilidade dos selos.
// Verifica periodicamente selos com histórico de manutenção e cria notificações
// deduplicadas para reincidências, custos elevados, indisponibilidade prolongada,
// regresso rápido à manutenção e desempenho crítico.
export function useSealReliabilityAlerts(user) {
  const lastRunRef = useRef(0);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    const check = async () => {
      if (cancelled) return;
      const now = Date.now();
      // No mínimo 30 min entre verificações para evitar sobrecarga.
      if (now - lastRunRef.current < 30 * 60 * 1000) return;
      lastRunRef.current = now;

      try {
        // Apenas administradores/gestores recebem alertas globais de fiabilidade.
        if (!["admin", "super_admin", "gestor", "auditor"].includes(user.role)) return;

        const [equipmentRes, entriesRes, notifRes] = await Promise.all([
          base44.entities.Equipment.list("-created_date", { limit: 500 }),
          base44.entities.SealMaintenanceEntry.list("-entry_date", { limit: 500 }),
          base44.entities.Notification.filter({ user_id: user.id, type: "system" }, { limit: 100 }),
        ]);

        const equipment = equipmentRes.items || equipmentRes || [];
        const allEntries = entriesRes.items || entriesRes || [];
        const existing = notifRes.items || notifRes || [];
        const existingTitles = new Set(existing.map((n) => n.title));

        const bySeal = {};
        allEntries.forEach((e) => {
          if (!bySeal[e.equipment_id]) bySeal[e.equipment_id] = [];
          bySeal[e.equipment_id].push(e);
        });

        const alerts = [];
        equipment.forEach((eq) => {
          const entries = bySeal[eq.id] || [];
          if (entries.length === 0) return;
          const stats = computeReliability(entries, eq);
          const assessment = assessSeal(stats, eq);
          const num = eq.equipment_number || eq.name;

          // Reincidência
          if (stats.recurrentFaults >= 2) {
            alerts.push({
              title: `Reincidência de avarias: ${num}`,
              message: `${stats.recurrentFaults} avarias reincidentes registadas no selo ${num} (${eq.seal_type}/${eq.supplier}).`,
              priority: "high",
            });
          }
          // Custos elevados
          if (stats.accumulatedCost > 50000) {
            alerts.push({
              title: `Custo acumulado elevado: ${num}`,
              message: `O selo ${num} acumula ${stats.accumulatedCost.toFixed(0)} MZN em manutenção.`,
              priority: "high",
            });
          }
          // Indisponibilidade prolongada
          if (stats.totalDowntimeDays > 60) {
            alerts.push({
              title: `Indisponibilidade elevada: ${num}`,
              message: `O selo ${num} soma ${stats.totalDowntimeDays} dias de indisponibilidade.`,
              priority: "normal",
            });
          }
          // Regresso rápido à manutenção (última entrada < 15 dias após saída anterior)
          if (stats.lastIntervention && stats.lastEntry && entries.length >= 2) {
            const lastExit = new Date(stats.lastIntervention.exit_date).getTime();
            const lastEntry = new Date(stats.lastEntry.entry_date).getTime();
            if (!Number.isNaN(lastExit) && !Number.isNaN(lastEntry)) {
              const gapDays = (lastEntry - lastExit) / 86400000;
              if (gapDays > 0 && gapDays < 15) {
                alerts.push({
                  title: `Regresso rápido à manutenção: ${num}`,
                  message: `O selo ${num} regressou à manutenção ${Math.round(gapDays)} dias após a última reparação.`,
                  priority: "high",
                });
              }
            }
          }
          // Desempenho crítico
          if (assessment.recommendation.key === "CRITICO" || assessment.recommendation.key === "RETIRADA") {
            alerts.push({
              title: `Desempenho crítico: ${num}`,
              message: `Avaliação: ${assessment.recommendation.label}. ${assessment.reasons.slice(0, 2).join(" ")}`,
              priority: "high",
            });
          }
        });

        // Cria apenas alertas novos (deduplica por título).
        for (const a of alerts) {
          if (existingTitles.has(a.title)) continue;
          try {
            await base44.entities.Notification.create({
              user_id: user.id,
              user_name: user.full_name || "",
              type: "system",
              title: a.title,
              message: a.message,
              priority: a.priority,
              entity_type: "Equipment",
              read: false,
            });
          } catch {}
        }
      } catch {
        // Silencioso: não bloqueia a UI.
      }
    };

    // Primeira verificação após 60s, depois a cada 2h.
    const t1 = setTimeout(check, 60000);
    const interval = setInterval(check, 2 * 60 * 60 * 1000);
    return () => { cancelled = true; clearTimeout(t1); clearInterval(interval); };
  }, [user]);
}