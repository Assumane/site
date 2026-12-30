import { base44 } from "@/api/base44Client";

// Normaliza um endereço de e-mail para correspondência estável:
// remove espaços e converte para minúsculas.
export function normalizeEmail(email) {
  return (email || "").trim().toLowerCase();
}

// Resolve o registo de Técnico associado à conta de utilizador autenticada.
//
// Prioridade de correspondência:
//   1) user_id persistente (referência estável, sobrevive a re-login e mudança de e-mail)
//   2) corporate_email normalizado === user.email normalizado
//
// Devolve:
//   { technician, ambiguous, matchedBy, candidates }
//   - ambiguous = true quando há vários técnicos com o mesmo e-mail e nenhum user_id
//     exclusivo que desempate — situação a bloquear (aviso administrativo).
export function resolveTechnicianForUser(user, technicians = []) {
  if (!user) return { technician: null, ambiguous: false, matchedBy: null, candidates: [] };

  const userId = user.id;
  const email = normalizeEmail(user.email);

  // 1) Ligação persistente por user_id
  const byId = technicians.filter((t) => t.user_id && t.user_id === userId);
  if (byId.length === 1) {
    return { technician: byId[0], ambiguous: false, matchedBy: "user_id", candidates: byId };
  }

  // 2) Correspondência por e-mail normalizado
  const byEmail = email
    ? technicians.filter((t) => normalizeEmail(t.corporate_email) === email)
    : [];

  if (byId.length === 1) {
    return { technician: byId[0], ambiguous: false, matchedBy: "user_id", candidates: byId };
  }

  if (byEmail.length === 1) {
    return { technician: byEmail[0], ambiguous: false, matchedBy: "email", candidates: byEmail };
  }

  if (byEmail.length > 1) {
    // Correspondência ambígua — múltiplos técnicos com o mesmo e-mail e sem user_id exclusivo
    return { technician: null, ambiguous: true, matchedBy: null, candidates: byEmail };
  }

  // Sem correspondência
  return { technician: null, ambiguous: false, matchedBy: null, candidates: [] };
}

// Persiste o user_id no registo do técnico quando a correspondência por e-mail é única.
// Só escreve quando user_id está vazio (não sobrescreve uma associação existente),
// garantindo que a associação é estável e não é clobbered por re-logins.
//
// Devolve { technician, ambiguous, linked, conflict, error }.
export async function ensureTechnicianUserLink(user, technicians = []) {
  const { technician, ambiguous, matchedBy } = resolveTechnicianForUser(user, technicians);

  if (!technician || ambiguous) {
    return { technician, ambiguous, linked: false };
  }

  // Já associado a esta conta
  if (technician.user_id === user.id) {
    return { technician, ambiguous, linked: true };
  }

  // Associado a outra conta — não sobrescrever (conflito)
  if (technician.user_id && technician.user_id !== user.id) {
    return { technician, ambiguous, linked: false, conflict: true };
  }

  // user_id vazio e correspondência por e-mail: persistir a ligação
  if (matchedBy === "email" && !technician.user_id) {
    try {
      const updated = await base44.entities.Technician.update(technician.id, { user_id: user.id });
      return { technician: updated, ambiguous, linked: true };
    } catch (error) {
      return { technician, ambiguous, linked: false, error };
    }
  }

  return { technician, ambiguous, linked: !!technician.user_id };
}

// Detecta e-mails corporativos duplicados entre técnicos (para avisos administrativos).
// Devolve [{ email, technicians: [...] }] para cada e-mail com mais de um técnico.
export function findAmbiguousEmails(technicians = []) {
  const map = {};
  technicians.forEach((t) => {
    const e = normalizeEmail(t.corporate_email);
    if (!e) return;
    (map[e] = map[e] || []).push(t);
  });
  return Object.entries(map)
    .filter(([, arr]) => arr.length > 1)
    .map(([email, arr]) => ({ email, technicians: arr }));
}

// Determina o estado de associação de um técnico para apresentação administrativa.
export function getAssociationStatus(technician, ambiguousEmails = []) {
  const email = normalizeEmail(technician.corporate_email);
  const isAmbiguous = ambiguousEmails.some((a) => a.email === email);
  if (isAmbiguous) return { key: "ambiguous", label: "E-mail duplicado", tone: "red" };
  if (technician.user_id) return { key: "linked", label: "Associado", tone: "green" };
  if (email) return { key: "pending", label: "Aguarda conta", tone: "amber" };
  return { key: "noemail", label: "Sem e-mail", tone: "slate" };
}