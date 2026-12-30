import { base44 } from "@/api/base44Client";

/**
 * Extrai o identificador do selo a partir do valor bruto lido do QR Code.
 * Suporta: JSON ({num|equipment_number|id}), URL com ?q=, ou valor simples/path.
 */
export function parseSealId(raw) {
  if (!raw) return "";
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      return parsed.num || parsed.equipment_number || parsed.id || "";
    }
  } catch {}
  const urlMatch = raw.match(/[?&]q=([^&]+)/);
  if (urlMatch) return decodeURIComponent(urlMatch[1]);
  const seg = raw.trim().split("/").pop().split("?")[0];
  return seg || raw.trim();
}

const norm = (v) => String(v ?? "").trim();

/**
 * Gera todos os candidatos de identificação a partir do valor bruto lido.
 * Suporta: JSON ({num|equipment_number|id|qr_code|qr}), URL com ?q=,
 * texto simples com prefixos (SGM-SL-, SGM-, etc.) e valor simples/path.
 * Devolve uma lista de strings para comparar contra qr_code e equipment_number.
 */
function extractCandidates(raw) {
  const normalized = norm(raw);
  const candidates = new Set();
  if (!normalized) return [];
  candidates.add(normalized);

  // 1) JSON: {id, num, equipment_number, qr_code, qr, ...}
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (parsed.id) candidates.add(norm(parsed.id));
      if (parsed.num) candidates.add(norm(parsed.num));
      if (parsed.equipment_number) candidates.add(norm(parsed.equipment_number));
      if (parsed.qr_code) candidates.add(norm(parsed.qr_code));
      if (parsed.qr) candidates.add(norm(parsed.qr));
    }
  } catch {}

  // 2) URL com ?q=...
  const urlMatch = raw.match(/[?&]q=([^&]+)/);
  if (urlMatch) candidates.add(norm(decodeURIComponent(urlMatch[1])));

  // 3) Último segmento de path
  const seg = parseSealId(raw);
  if (seg) candidates.add(norm(seg));

  // 4) Remover prefixos comuns (SGM-SL-, SGM-, SIGMA-SL-, etc.) de cada candidato
  const prefixPattern = /^(SGM-SL-|SGM-SEAL-|SIGMA-SL-|SIGMA-SEAL-|SL-)/i;
  for (const c of [...candidates]) {
    if (prefixPattern.test(c)) {
      candidates.add(norm(c.replace(prefixPattern, "")));
    }
  }

  return [...candidates];
}

/**
 * Procura o selo na base de dados (lista de equipamentos já carregada).
 * Compara os candidatos extraídos do QR lido contra qr_code, equipment_number e id
 * (comparação exata, ignorando apenas espaços acidentais no início/fim).
 * Devolve o registo encontrado ou null.
 */
export function findSealByQR(raw, equipment) {
  if (!raw || !Array.isArray(equipment)) return null;
  const candidates = extractCandidates(raw);
  if (candidates.length === 0) return null;
  for (const c of candidates) {
    const found = equipment.find(e =>
      norm(e.id) === c ||
      norm(e.equipment_number) === c ||
      norm(e.qr_code) === c
    );
    if (found) return found;
  }
  return null;
}

/**
 * Consulta em tempo real a Base de Dados de Selos (Equipment) pelo QR Code.
 * Garante que cada leitura consulta a base actualizada, sem depender apenas
 * da lista previamente carregada em memória.
 */
export async function findSealByQRAsync(raw) {
  const normalized = norm(raw);
  if (!normalized) return null;
  const candidates = extractCandidates(raw);

  // Tentar pesquisa exacta por qr_code e equipment_number para cada candidato
  for (const c of candidates) {
    try {
      const results = await base44.entities.Equipment.filter({ qr_code: c });
      if (results && results.length > 0) return results[0];
    } catch {}
    try {
      const results = await base44.entities.Equipment.filter({ equipment_number: c });
      if (results && results.length > 0) return results[0];
    } catch {}
  }

  // Fallback: carregar lista completa e fazer correspondência em memória
  // (garante que selos cujo qr_code não está preenchido mas equipment_number
  // corresponde a um candidato derivado do QR sejam encontrados)
  try {
    const all = await base44.entities.Equipment.list();
    return findSealByQR(raw, all);
  } catch {}
  return null;
}

/**
 * Regista no log de auditoria um evento de QR não reconhecido.
 * A data/hora e o utilizador (created_date, created_by_id) são automáticos;
 * guardamos também user_name/user_id e o código QR lido.
 */
export async function logUnrecognizedQR(raw, user) {
  try {
    await base44.entities.AuditLog.create({
      event_type: "qr_nao_reconhecido",
      qr_code: String(raw ?? "").slice(0, 1000),
      user_id: user?.id || "",
      user_name: user?.full_name || user?.email || "",
      details: "Código QR não corresponde a nenhum selo registado na base de dados.",
    });
  } catch {
    // o log nunca deve interromper a operação do utilizador
  }
}