// Motor de inteligência de peças: previsão de ruptura, detecção de anomalias, scoring de fornecedores, cálculo de custos

// === PREVISÃO DE RUPTURA ===
export function calculateStockStatus(part) {
  const stock = part.current_stock ?? 0;
  const min = part.min_stock ?? 0;
  const max = part.max_stock ?? 0;
  const reorder = part.reorder_point || min;
  const avgConsumption = part.avg_consumption ?? 0;

  // Previsão de ruptura em meses
  let ruptureForecastMonths = null;
  if (avgConsumption > 0 && stock > 0) {
    ruptureForecastMonths = stock / avgConsumption;
  } else if (avgConsumption > 0 && stock <= 0) {
    ruptureForecastMonths = 0;
  }

  let status = "normal";
  let statusColor = "green";
  let statusLabel = "Normal";

  if (stock <= 0) {
    status = "rupture";
    statusColor = "red";
    statusLabel = "Ruptura iminente";
  } else if (stock <= min) {
    status = "critical";
    statusColor = "orange";
    statusLabel = "Crítico";
  } else if (stock <= reorder) {
    status = "warning";
    statusColor = "yellow";
    statusLabel = "Atenção";
  }

  return { status, statusColor, statusLabel, ruptureForecastMonths, stock, min, max, reorder, avgConsumption };
}

// === QUANTIDADE RECOMENDADA DE COMPRA ===
export function calculateRecommendedPurchase(part) {
  const stock = part.current_stock ?? 0;
  const reserved = part.stock_reserved ?? 0;
  const inTransit = part.stock_in_transit ?? 0;
  const max = part.max_stock ?? 0;
  const min = part.min_stock ?? 0;
  const avgConsumption = part.avg_consumption ?? 0;
  const leadTime = part.lead_time_days ?? 0;
  const available = stock - reserved;

  // Demanda durante o lead time
  const leadTimeDemand = (avgConsumption / 30) * leadTime;
  // Buffer de segurança (50% do consumo mensal ou min_stock)
  const safetyStock = Math.max(min, avgConsumption * 0.5);
  // Quantidade alvo = max_stock
  const targetStock = max || (safetyStock + avgConsumption * 2);
  // Quantidade recomendada = target - (available + inTransit)
  const recommended = Math.max(0, Math.ceil(targetStock - available - inTransit + leadTimeDemand));

  // Data recomendada para comprar
  let recommendedDate = null;
  if (avgConsumption > 0 && available > 0) {
    const daysUntilReorder = Math.floor((available - safetyStock) / (avgConsumption / 30));
    if (daysUntilReorder <= leadTime) {
      recommendedDate = "Comprar imediatamente";
    } else if (daysUntilReorder > 0) {
      recommendedDate = `Comprar em ~${daysUntilReorder} dias`;
    }
  } else if (available <= 0) {
    recommendedDate = "Comprar imediatamente";
  }

  return { recommended, recommendedDate, available, safetyStock, leadTimeDemand, targetStock };
}

// === DETECÇÃO DE ANOMALIAS ===
export function detectAnomalies(parts, movements, priceHistory, purchaseRequests) {
  const anomalies = [];

  parts.forEach(part => {
    const stock = part.current_stock ?? 0;
    const min = part.min_stock ?? 0;

    // Stock negativo
    if (stock < 0) {
      anomalies.push({ type: "stock_negativo", severity: "critica", part, message: `Stock negativo: ${part.name} (${stock} un.)` });
    }

    // Stock abaixo do mínimo
    if (min > 0 && stock <= min && stock > 0) {
      anomalies.push({ type: "stock_baixo", severity: "alta", part, message: `Stock abaixo do mínimo: ${part.name} (${stock}/${min})` });
    }

    // Peças sem movimento por longos períodos
    const partMovements = movements.filter(m => m.part_id === part.id);
    if (partMovements.length > 0 && stock > 0) {
      const lastMovement = partMovements.sort((a, b) => new Date(b.date) - new Date(a.date))[0];
      const daysSinceLast = Math.floor((Date.now() - new Date(lastMovement.date)) / 86400000);
      if (daysSinceLast > 180) {
        anomalies.push({ type: "sem_movimento", severity: "media", part, message: `Sem movimento há ${daysSinceLast} dias: ${part.name}` });
      }
    }

    // Peças com stock mas sem movimento registado
    if (stock > 0 && partMovements.length === 0) {
      anomalies.push({ type: "sem_movimento", severity: "baixa", part, message: `Stock sem movimentações registadas: ${part.name}` });
    }
  });

  // Preços acima da média histórica
  priceHistory.forEach(ph => {
    const partPrices = priceHistory.filter(p => p.part_id === ph.part_id).sort((a, b) => new Date(a.date) - new Date(b.date));
    if (partPrices.length < 2) return;
    const avg = partPrices.reduce((a, p) => a + p.price, 0) / partPrices.length;
    const lastPrice = partPrices[partPrices.length - 1].price;
    if (avg > 0 && lastPrice > avg * 1.15) {
      const pct = ((lastPrice - avg) / avg * 100).toFixed(0);
      const part = parts.find(p => p.id === ph.part_id);
      anomalies.push({
        type: "preco_acima_media",
        severity: "alta",
        part,
        message: `Preço ${pct}% acima da média histórica: ${part?.name || ph.part_name} (último: ${lastPrice} MZN, média: ${avg.toFixed(0)} MZN)`
      });
    }
  });

  // Compras duplicadas (mesma peça, mesmo fornecedor, período curto)
  const recentRequests = (purchaseRequests || []).filter(pr => {
    const d = new Date(pr.alert_date || pr.created_date);
    return d >= new Date(Date.now() - 7 * 86400000);
  });
  const grouped = {};
  recentRequests.forEach(pr => {
    const key = `${pr.part_id}`;
    if (!grouped[key]) grouped[key] = [];
    grouped[key].push(pr);
  });
  Object.entries(grouped).forEach(([key, reqs]) => {
    if (reqs.length >= 2) {
      const part = parts.find(p => p.id === key);
      anomalies.push({
        type: "compras_duplicadas",
        severity: "media",
        part,
        message: `${reqs.length} requisições para "${part?.name || key}" nos últimos 7 dias — considere consolidar`
      });
    }
  });

  return anomalies;
}

// === SCORING DE FORNECEDOR ===
export function calculateSupplierScore(supplier, orders = []) {
  let score = 50; // base

  // On-time delivery (até 30 pontos)
  score += Math.min(30, (supplier.on_time_rate || 0) * 0.3);

  // Quality (até 20 pontos)
  score += Math.min(20, (supplier.quality_score || 0) * 0.2);

  // Volume de negócio (até 10 pontos)
  if ((supplier.total_orders || 0) > 10) score += 10;
  else if ((supplier.total_orders || 0) > 0) score += (supplier.total_orders / 10) * 10;

  // Penalizações por atrasos e devoluções
  score -= (supplier.delay_rate || 0) * 0.2;
  score -= (supplier.return_rate || 0) * 0.2;

  return Math.max(0, Math.min(100, Math.round(score)));
}

export function getSupplierScoreLabel(score) {
  if (score >= 80) return { label: "Excelente", color: "green" };
  if (score >= 60) return { label: "Bom", color: "blue" };
  if (score >= 40) return { label: "Razoável", color: "yellow" };
  return { label: "Fraco", color: "red" };
}

// === CÁLCULO DE CUSTO REAL ===
export function calculateRealCost({ unit_price, quantity, transport_cost = 0, tax_cost = 0, fees_cost = 0, other_cost = 0, discount = 0 }) {
  const subtotal = unit_price * quantity;
  const total_real_cost = subtotal + transport_cost + tax_cost + fees_cost + other_cost - discount;
  const unit_real_cost = total_real_cost / quantity;
  return { subtotal, total_real_cost, unit_real_cost };
}

// === CUSTO MÉDIO PONDERADO ===
export function calculateWeightedAvgCost(existingQty, existingAvgCost, newQty, newUnitCost) {
  const totalQty = existingQty + newQty;
  if (totalQty === 0) return 0;
  return ((existingQty * existingAvgCost) + (newQty * newUnitCost)) / totalQty;
}

// === VALOR TOTAL DO STOCK ===
export function calculateStockValue(parts) {
  return parts.reduce((total, p) => total + ((p.avg_price || p.cost || p.last_purchase_price || 0) * (p.current_stock || 0)), 0);
}

// === CUSTO POR CATEGORIA/SITE/EQUIPAMENTO ===
export function calculateCostBreakdown(costs, groupBy = "category") {
  const breakdown = {};
  costs.forEach(c => {
    const key = c[groupBy] || "Sem categoria";
    if (!breakdown[key]) breakdown[key] = { total: 0, count: 0 };
    breakdown[key].total += c.total_real_cost || 0;
    breakdown[key].count += 1;
  });
  return Object.entries(breakdown).map(([key, val]) => ({ label: key, total: val.total, count: val.count }))
    .sort((a, b) => b.total - a.total);
}

// === OPORTUNIDADES DE ECONOMIA ===
export function detectSavingsOpportunities(parts, priceHistory, suppliers) {
  const opportunities = [];

  parts.forEach(part => {
    const partPrices = priceHistory.filter(ph => ph.part_id === part.id);
    if (partPrices.length < 2) return;

    // Encontrar o fornecedor mais barato vs o actual
    const bySupplier = {};
    partPrices.forEach(ph => {
      if (!bySupplier[ph.supplier_name]) bySupplier[ph.supplier_name] = [];
      bySupplier[ph.supplier_name].push(ph.price);
    });

    const avgBySupplier = Object.entries(bySupplier).map(([name, prices]) => ({
      supplier: name,
      avgPrice: prices.reduce((a, p) => a + p, 0) / prices.length
    })).sort((a, b) => a.avgPrice - b.avgPrice);

    if (avgBySupplier.length >= 2) {
      const cheapest = avgBySupplier[0];
      const current = avgBySupplier.find(s => s.supplier === part.supplier) || avgBySupplier[avgBySupplier.length - 1];
      if (current.supplier !== cheapest.supplier && current.avgPrice > cheapest.avgPrice) {
        const savings = (current.avgPrice - cheapest.avgPrice) * (part.avg_consumption || 1) * 12;
        if (savings > 1000) {
          opportunities.push({
            type: "fornecedor_alternativo",
            part,
            currentSupplier: current.supplier,
            currentPrice: current.avgPrice,
            cheaperSupplier: cheapest.supplier,
            cheaperPrice: cheapest.avgPrice,
            potentialSavings: savings,
            message: `Mudar fornecedor de "${current.supplier}" para "${cheapest.supplier}" em "${part.name}" pode poupar ~${savings.toFixed(0)} MZN/ano`
          });
        }
      }
    }

    // Excesso de stock (stock > 2x max_stock)
    if (part.max_stock > 0 && part.current_stock > part.max_stock * 2) {
      const excess = part.current_stock - part.max_stock;
      const excessValue = excess * (part.avg_price || part.cost || 0);
      opportunities.push({
        type: "excesso_stock",
        part,
        excess,
        excessValue,
        message: `Excesso de stock: ${part.name} tem ${excess} un. acima do máximo (valor retido: ~${excessValue.toFixed(0)} MZN)`
      });
    }

    // Peças obsoletas
    if (part.part_status === "obsoleto" && part.current_stock > 0) {
      const value = part.current_stock * (part.avg_price || part.cost || 0);
      opportunities.push({
        type: "peca_obsoleta",
        part,
        value,
        message: `Peça obsoleta com stock: ${part.name} (${part.current_stock} un., valor: ~${value.toFixed(0)} MZN)`
      });
    }
  });

  return opportunities.sort((a, b) => (b.potentialSavings || b.excessValue || b.value || 0) - (a.potentialSavings || a.excessValue || a.value || 0));
}

// === FORMATAR MOEDA ===
export function formatMZN(value) {
  if (value == null || isNaN(value)) return "0 MZN";
  return new Intl.NumberFormat("pt-MZ", { maximumFractionDigits: 0 }).format(value) + " MZN";
}

// === NÍVEIS DE APROVAÇÃO ===
export const DEFAULT_APPROVAL_LEVELS = [
  { level: "Supervisor", min: 0, max: 20000, role: "gestor" },
  { level: "Gestor", min: 20001, max: 100000, role: "gestor" },
  { level: "Director", min: 100001, max: 500000, role: "admin" },
  { level: "Administração", min: 500001, max: Infinity, role: "admin" },
];

export function getApprovalLevel(amount, levels = DEFAULT_APPROVAL_LEVELS) {
  return levels.find(l => amount >= l.min && amount <= l.max) || levels[levels.length - 1];
}