// Valoriza cada consumo exclusivamente pelo custo unitário actual do cadastro.
// O histórico mantém-se intacto, mas não determina o valor deste relatório.
const positive = (value) => Number.isFinite(Number(value)) && Number(value) > 0 ? Number(value) : 0;
const money = (value) => Math.round((value + Number.EPSILON) * 100) / 100;

export function priceMovement(movement, part = {}) {
  const quantity = positive(movement.quantity);
  const unit = positive(part.cost);
  return {
    quantity,
    unit_cost: unit,
    total_cost: money(unit * quantity),
    price_source: unit ? 'cadastro_actual' : 'sem_preco',
  };
}