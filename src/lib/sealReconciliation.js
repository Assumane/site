// Utilitários do Módulo de Reconciliação e Controlo de Selos

export const SEAL_STATES = [
  { key: "disponivel", label: "Disponível", color: "bg-emerald-100 text-emerald-700" },
  { key: "em_uso", label: "Em Uso", color: "bg-blue-100 text-blue-700" },
  { key: "em_transito", label: "Em Trânsito", color: "bg-amber-100 text-amber-700" },
  { key: "em_manutencao", label: "Em Manutenção", color: "bg-orange-100 text-orange-700" },
  { key: "danificado", label: "Danificado", color: "bg-red-100 text-red-700" },
  { key: "perdido", label: "Perdido", color: "bg-slate-200 text-slate-500" },
  { key: "furtado", label: "Furtado", color: "bg-purple-100 text-purple-700" },
  { key: "inutilizado", label: "Inutilizado", color: "bg-slate-300 text-slate-600" },
  { key: "destruido", label: "Destruído", color: "bg-red-200 text-red-800" },
  { key: "transferido", label: "Transferido", color: "bg-cyan-100 text-cyan-700" },
  { key: "sem_confirmacao", label: "Sem Confirmação Física", color: "bg-yellow-100 text-yellow-700" },
  { key: "bloqueado", label: "Bloqueado", color: "bg-red-100 text-red-700" },
  { key: "reservado", label: "Reservado", color: "bg-indigo-100 text-indigo-700" },
];

export const DIVERGENCE_TYPES = [
  { key: "nao_encontrado", label: "Selo não encontrado" },
  { key: "perdido", label: "Selo perdido" },
  { key: "furtado", label: "Selo furtado" },
  { key: "danificado_nao_registado", label: "Danificado não registado" },
  { key: "em_transito", label: "Selo em trânsito" },
  { key: "transferido_sem_registro", label: "Transferido sem registro" },
  { key: "localizacao_diferente", label: "Localização diferente" },
  { key: "duplicado", label: "Selo duplicado" },
  { key: "fisico_nao_cadastrado", label: "Físico não cadastrado" },
  { key: "numero_ilegivel", label: "Número ilegível" },
  { key: "qr_ilegivel", label: "QR Code ilegível" },
  { key: "outro", label: "Outro" },
];

// Estados que retiram o selo do saldo teórico
export const EXIT_STATES = ["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"];

export const calculateTheoreticalBalance = (equipment) =>
  equipment.filter(e => !EXIT_STATES.includes(e.status)).length;

export const calculatePhysicalBalance = (equipment) =>
  equipment.filter(e => e.physical_status === "confirmado").length;

export const calculateDivergence = (physical, theoretical) => physical - theoretical;

export const calculateReliability = (physical, theoretical) => {
  if (theoretical === 0) return 100;
  return Math.round((physical / theoretical) * 100);
};

export const getDivergenceColor = (divergence) => {
  const abs = Math.abs(divergence);
  if (abs === 0) return "text-emerald-600";
  if (abs <= 5) return "text-amber-600";
  return "text-red-600";
};

export const getReliabilityColor = (reliability) => {
  if (reliability >= 95) return "text-emerald-600";
  if (reliability >= 80) return "text-amber-600";
  return "text-red-600";
};

export const getStateLabel = (status) => {
  const state = SEAL_STATES.find(s => s.key === status);
  return state ? state.label : status;
};

export const getStateColor = (status) => {
  const state = SEAL_STATES.find(s => s.key === status);
  return state ? state.color : "bg-slate-100 text-slate-600";
};

export const countByState = (equipment, state) =>
  equipment.filter(e => e.status === state).length;

export const generateSessionNumber = (existing) => {
  const year = new Date().getFullYear();
  const prefix = `INV-${year}-`;
  const nums = existing.map(s => {
    const m = (s.session_number || "").match(/INV-\d{4}-(\d+)/);
    return m ? parseInt(m[1]) : 0;
  });
  const max = nums.length > 0 ? Math.max(...nums) : 0;
  return `${prefix}${String(max + 1).padStart(4, "0")}`;
};