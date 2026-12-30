import { base44 } from "@/api/base44Client";

// --- Fuzzy matching (Levenshtein) ---
function levenshtein(a, b) {
  const m = [];
  for (let i = 0; i <= b.length; i++) m[i] = [i];
  for (let j = 0; j <= a.length; j++) m[0][j] = j;
  for (let i = 1; i <= b.length; i++)
    for (let j = 1; j <= a.length; j++)
      m[i][j] = b[i - 1] === a[j - 1] ? m[i - 1][j - 1] : Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
  return m[b.length][a.length];
}

function fuzzyMatch(term, value) {
  if (!value) return false;
  const v = value.toLowerCase();
  const t = term.toLowerCase();
  if (v.includes(t)) return true;
  if (t.length < 3) return false;
  for (const word of v.split(/\s+/)) {
    if (word.startsWith(t)) return true;
    if (word.length >= 3 && levenshtein(t, word) <= 2) return true;
  }
  return false;
}

// --- Synonyms for intelligent interpretation ---
const SYNONYMS = {
  avariado: ["danificados-totalidade", "por-reparar", "sob-manutencao", "danificado", "backlog", "entrada"],
  avariada: ["danificados-totalidade", "por-reparar", "sob-manutencao", "danificado", "backlog", "entrada"],
  bom: ["normal", "reparado", "saida"],
  operacional: ["normal", "saida", "reparado"],
  reparado: ["reparado", "saida"],
  pendente: ["pendente", "aberto", "rascunho"],
  nuctech: ["NUCTECH"],
  jointech: ["JOINTECH"],
  granel: ["Granel"],
  contentor: ["Contentor"],
  combustivel: ["Combustivel", "Combustível"],
  norte: ["Norte"],
  centro: ["Centro"],
  sul: ["Sul"],
};

function normalizeDate(str) {
  const dmy = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (dmy) return `${dmy[3]}-${dmy[2].padStart(2, "0")}-${dmy[1].padStart(2, "0")}`;
  return str;
}

function scoreRecord(record, fields, terms) {
  let score = 0;
  for (const field of fields) {
    const value = record[field];
    if (!value) continue;
    const strValue = String(value).toLowerCase();
    const dateValue = normalizeDate(String(value));
    for (const term of terms) {
      const t = term.toLowerCase();
      const td = normalizeDate(term).toLowerCase();
      if (strValue === t) score += 10;
      else if (strValue.startsWith(t)) score += 5;
      else if (strValue.includes(t)) score += 3;
      else if (fuzzyMatch(t, strValue)) score += 1;
      if (td !== t && dateValue.includes(td)) score += 3;
      const syns = SYNONYMS[t];
      if (syns) for (const syn of syns) {
        const s = syn.toLowerCase();
        if (strValue === s) score += 8;
        else if (strValue.includes(s)) score += 2;
      }
    }
  }
  return score;
}

// --- Entity configuration ---
export const ENTITY_CONFIG = [
  {
    key: "Equipment", label: "Equipamentos", icon: "Wrench", path: "/Equipment",
    fields: ["name", "equipment_number", "serial_number", "rr", "location", "status", "corridor", "seal_type", "supplier"],
    title: "name", subtitle: "equipment_number", badge: "status", locationField: "corridor",
  },
  {
    key: "Part", label: "Peças e Componentes", icon: "Package", path: "/Parts",
    fields: ["name", "code", "supplier", "corridor"],
    title: "name", subtitle: "code", badge: "current_stock", locationField: "corridor",
  },
  {
    key: "Technician", label: "Técnicos", icon: "Users", path: "/Technicians",
    fields: ["name", "training_area", "corporate_email", "corridor", "status"],
    title: "name", subtitle: "training_area", badge: "status", locationField: "corridor",
  },
  {
    key: "Logistics", label: "Logística", icon: "Truck", path: "/Logistics",
    fields: ["equipment_numbers", "corridor", "site", "status", "seal_type", "maintenance_responsible"],
    title: "equipment_numbers", subtitle: "site", badge: "status", locationField: "corridor",
  },
  {
    key: "Supervisor", label: "Supervisores", icon: "UserCheck", path: "/Supervisors",
    fields: ["name", "cargo", "corridor", "site", "corporate_email"],
    title: "name", subtitle: "cargo", badge: "corridor", locationField: "corridor",
  },
  {
    key: "SupportTicket", label: "Tickets de Suporte", icon: "LifeBuoy", path: "/SupportCenter",
    fields: ["ticket_number", "subject", "status", "user_name", "category"],
    title: "subject", subtitle: "ticket_number", badge: "status", locationField: "department",
  },
  {
    key: "RFQ", label: "Cotações", icon: "Mail", path: "/RFQList",
    fields: ["rfq_number", "part_name", "part_code", "supplier", "status", "corridor"],
    title: "part_name", subtitle: "rfq_number", badge: "status", locationField: "corridor",
  },
  {
    key: "DailyReport", label: "Relatórios Diários", icon: "FileText", path: "/DailyReports",
    fields: ["date", "location"],
    title: "date", subtitle: "location", badge: "location", locationField: "location",
  },
  {
    key: "PreventiveMaintenance", label: "Manutenção Preventiva", icon: "CalendarClock", path: "/PreventiveMaintenance",
    fields: ["equipment_name", "technician_name", "status", "type", "notes"],
    title: "equipment_name", subtitle: "technician_name", badge: "status", locationField: "corridor",
  },
  {
    key: "Meeting", label: "Reuniões", icon: "Video", path: "/Dashboard",
    fields: ["title", "host_name", "type", "status"],
    title: "title", subtitle: "host_name", badge: "status", locationField: "room",
  },
];

export async function globalSearch(query, filters = {}) {
  if (!query || query.trim().length < 1) return [];
  const terms = query.toLowerCase().trim().split(/\s+/);

  const entities = filters.modules?.length
    ? ENTITY_CONFIG.filter(e => filters.modules.includes(e.key))
    : ENTITY_CONFIG;

  const settled = await Promise.allSettled(
    entities.map(async (config) => {
      try {
        const records = await base44.entities[config.key].list("-updated_date", 200);
        let scored = records
          .map(r => ({ record: r, score: scoreRecord(r, config.fields, terms), config }))
          .filter(r => r.score > 0);

        if (filters.location) {
          const loc = filters.location.toLowerCase();
          scored = scored.filter(r => {
            const lf = r.config.locationField;
            const val = lf ? String(r.record[lf] || "").toLowerCase() : "";
            return val.includes(loc);
          });
        }
        if (filters.status) {
          const st = filters.status.toLowerCase();
          scored = scored.filter(r => {
            const sf = r.config.badge;
            const val = sf ? String(r.record[sf] || "").toLowerCase() : "";
            return val.includes(st);
          });
        }
        if (filters.technician) {
          const t = filters.technician.toLowerCase();
          scored = scored.filter(r => JSON.stringify(r.record).toLowerCase().includes(t));
        }
        if (filters.dateFrom) {
          scored = scored.filter(r => {
            const d = r.record.date || r.record.created_date || r.record.start_time;
            return d && d >= filters.dateFrom;
          });
        }
        if (filters.dateTo) {
          scored = scored.filter(r => {
            const d = r.record.date || r.record.created_date || r.record.start_time;
            return d && d <= filters.dateTo;
          });
        }

        return scored.sort((a, b) => b.score - a.score).slice(0, 8);
      } catch { return []; }
    })
  );

  const all = settled.flatMap((s, i) => s.status === "fulfilled" ? s.value : []);
  return all.sort((a, b) => b.score - a.score);
}

export function getSuggestions(query) {
  if (!query || query.trim().length < 2) return [];
  const q = query.toLowerCase().trim();
  const suggestions = [];
  for (const [key, syns] of Object.entries(SYNONYMS)) {
    if (levenshtein(q, key) <= 2 && q !== key) suggestions.push(key);
    for (const syn of syns) {
      const s = syn.toLowerCase();
      if (levenshtein(q, s) <= 2 && !suggestions.includes(syn)) suggestions.push(syn);
    }
  }
  return suggestions.slice(0, 3);
}