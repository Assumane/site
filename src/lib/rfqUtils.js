import { base44 } from "@/api/base44Client";

const COMPANY_NAME = "SIGMA-MECTS, SA";
const SYSTEM_NAME = "SIGMA - Sistema Integrado de Gestão e Manutenção";

/**
 * Gera número sequencial de RFQ: RFQ-YYYY-NNNN
 */
export async function generateRFQNumber() {
  const year = new Date().getFullYear();
  try {
    const existing = await base44.entities.RFQ.list("-created_date", 500);
    const yearCount = existing.filter(r => r.rfq_number?.startsWith(`RFQ-${year}-`)).length;
    return `RFQ-${year}-${String(yearCount + 1).padStart(4, "0")}`;
  } catch {
    return `RFQ-${year}-${Date.now().toString().slice(-4)}`;
  }
}

/**
 * Calcula o total de um item = quantidade × preço unitário
 */
export function computeItemTotal(item) {
  const qty = parseFloat(item.quantity) || 0;
  const price = parseFloat(item.unit_price) || 0;
  return qty * price;
}

/**
 * Calcula o total geral = soma dos totais de todos os itens
 */
export function computeGrandTotal(items) {
  if (!Array.isArray(items)) return 0;
  return items.reduce((sum, item) => sum + computeItemTotal(item), 0);
}

/**
 * Cria um novo item vazio
 */
export function createEmptyItem(itemNo = 1) {
  return {
    item_no: itemNo,
    part_id: "",
    code: "",
    description: "",
    category: "",
    tech_spec: "",
    manufacturer: "",
    model: "",
    quantity: 1,
    unit: "un",
    unit_price: "",   // vazio — preenchido pelo fornecedor ao responder
    total: "",        // vazio — preenchido pelo fornecedor ao responder
    notes: "",
  };
}

/**
 * Converte uma peça (Part) num item de cotação, preenchendo automaticamente
 * código, descrição, categoria, fabricante, modelo/referência, unidade e
 * especificação técnica disponível no cadastro. Mantém part_id (ligação ao registo original).
 */
export function partToItem(part, itemNo = 1) {
  return {
    item_no: itemNo,
    part_id: part.id || "",
    code: part.code || "",
    description: part.name || "",
    category: part.category || "",
    tech_spec: part.description || "",
    manufacturer: part.brand || "",
    model: part.model || part.manufacturer_code || "",
    quantity: 1,
    unit: part.unit || "un",
    unit_price: "",   // a preencher pelo fornecedor
    total: "",
    notes: "",
  };
}

/**
 * Verifica se o preço unitário ainda não foi preenchido (fase de criação).
 */
export function isPriceEmpty(item) {
  return item.unit_price === "" || item.unit_price === null || item.unit_price === undefined;
}

/**
 * Adiciona uma entrada de auditoria ao histórico
 */
export function addAuditEntry(history, action, userName, details = "") {
  const entry = {
    action,
    user: userName || "Sistema",
    timestamp: new Date().toISOString(),
    details,
  };
  const arr = Array.isArray(history) ? history : [];
  return [...arr, entry];
}

/**
 * Constrói o corpo do e-mail para cotação multi-item
 */
export function buildMultiItemEmail(rfq) {
  const items = Array.isArray(rfq.items) ? rfq.items : [];
  const date = rfq.sent_date
    ? new Date(rfq.sent_date).toLocaleDateString("pt-PT")
    : new Date().toLocaleDateString("pt-PT");

  const subject = `Solicitação de Cotação ${rfq.rfq_number} — ${COMPANY_NAME}`;

  let itemsText = "";
  items.forEach((item, i) => {
    itemsText += `\n  ${item.item_no || i + 1}. ${item.description || "—"}\n`;
    if (item.code) itemsText += `     Código: ${item.code}\n`;
    if (item.tech_spec) itemsText += `     Especificação: ${item.tech_spec}\n`;
    if (item.manufacturer) itemsText += `     Fabricante: ${item.manufacturer}\n`;
    if (item.model) itemsText += `     Modelo/Ref.: ${item.model}\n`;
    itemsText += `     Quantidade: ${item.quantity || 0} ${item.unit || "un"}\n`;
    itemsText += `     Preço unitário: A preencher pelo fornecedor\n`;
  });

  const body = `Prezado Fornecedor,

Solicitamos, por gentileza, o envio de uma cotação para os itens abaixo discriminados:

Cotação Nº: ${rfq.rfq_number}
Data: ${date}
Prazo de resposta: ${rfq.deadline ? new Date(rfq.deadline).toLocaleDateString("pt-PT") : "—"}

ITENS SOLICITADOS:
${itemsText}

Solicitamos que a proposta inclua, para cada item:
• Preço unitário e total
• Prazo de entrega
• Disponibilidade
• Marca/fabricante proposto
• Garantia
• Condições de pagamento
• Validade da proposta

${rfq.notes ? `Observações:\n${rfq.notes}\n\n` : ""}A proposta completa está anexa a este e-mail em formato PDF.

Atenciosamente,

${rfq.requested_by_name || ""}
${SYSTEM_NAME}
${COMPANY_NAME}`;

  return { subject, body };
}

/**
 * Constrói o assunto e corpo do e-mail de cotação (legacy single-item)
 */
export function buildRFQEmail(rfq) {
  const subject = `Solicitação de Cotação – ${rfq.part_name}`;
  const date = rfq.sent_date
    ? new Date(rfq.sent_date).toLocaleDateString("pt-PT")
    : new Date().toLocaleDateString("pt-PT");
  const body = `Prezado Fornecedor,

Solicitamos, por gentileza, o envio de uma cotação para o seguinte item:

• Nome da peça: ${rfq.part_name}
• Código da peça: ${rfq.part_code || "—"}
• Quantidade solicitada: ${rfq.quantity_requested}
• Estoque actual: ${rfq.current_stock ?? "—"}
• Estoque mínimo: ${rfq.min_stock ?? "—"}
• Data da solicitação: ${date}

Caso existam especificações técnicas anexadas, favor considerá-las na elaboração da proposta.

Solicitamos que a resposta desta cotação seja enviada para o destinatário copiado neste e-mail.

Atenciosamente,

${SYSTEM_NAME}
${COMPANY_NAME}`;
  return { subject, body };
}

/**
 * Constrói URL mailto: (legacy fallback)
 */
export function buildMailtoURL(rfq, ccEmail) {
  const { subject, body } = buildRFQEmail(rfq);
  const to = rfq.supplier_email;
  const params = new URLSearchParams();
  if (ccEmail) params.set("cc", ccEmail);
  params.set("subject", subject);
  params.set("body", body);
  return `mailto:${to}?${params.toString()}`;
}

/**
 * Procura o gestor responsável para um corredor
 */
export async function getGestorForCorridor(corridor) {
  try {
    const supervisors = await base44.entities.Supervisor.filter({
      corridor, cargo: "Gestor", status: "active"
    });
    if (supervisors.length > 0) return supervisors[0];
    const anyGestor = await base44.entities.Supervisor.filter({ cargo: "Gestor", status: "active" });
    return anyGestor[0] || null;
  } catch {
    return null;
  }
}

/**
 * Verifica uma peça e gera RFQ automática se stock ≤ mínimo.
 */
export async function checkAutoRFQForPart(part, currentUser) {
  if (!currentUser || !part) return null;

  const stock = part.current_stock ?? 0;
  const min = part.min_stock ?? 0;
  const autoEnabled = part.auto_rfq_enabled === true || part.auto_rfq_enabled === undefined || part.auto_rfq_enabled === "true";

  if (stock > min || min <= 0 || !autoEnabled) {
    if (part.auto_rfq_sent === true) {
      try { await base44.entities.Part.update(part.id, { auto_rfq_sent: false }); } catch {}
    }
    return null;
  }

  if (part.auto_rfq_sent === true) return null;
  if (!part.supplier_email) return null;

  const gestor = await getGestorForCorridor(part.corridor);
  const rfqNumber = await generateRFQNumber();
  const now = new Date().toISOString();
  const qty = Math.max(1, min * 2);

  const rfqData = {
    rfq_number: rfqNumber,
    part_id: part.id,
    part_name: part.name,
    part_code: part.code || "",
    supplier: part.supplier || "",
    supplier_email: part.supplier_email,
    quantity_requested: qty,
    current_stock: stock,
    min_stock: min,
    type: "automatic",
    requested_by_id: currentUser.id,
    requested_by_name: currentUser.full_name || "",
    requested_by_email: currentUser.email || "",
    manager_name: gestor?.name || "",
    manager_email: gestor?.corporate_email || "",
    recipients: `TO: ${part.supplier_email}; CC: ${gestor?.corporate_email || currentUser.email || ""}`,
    status: "rascunho",
    sent_date: now,
    notes: "Solicitação gerada automaticamente — stock abaixo do mínimo.",
    corridor: part.corridor || "",
    attachments: "[]",
  };

  try {
    const created = await base44.entities.RFQ.create(rfqData);
    await base44.entities.Part.update(part.id, { auto_rfq_sent: true });

    if (gestor?.corporate_email) {
      try {
        await base44.integrations.Core.SendEmail({
          to: gestor.corporate_email,
          from_name: 'SIGMA-MECTS, SA',
          subject: `Solicitação de Cotação Automática Gerada – ${part.name}`,
          body: `Foi gerada automaticamente uma solicitação de cotação porque o estoque da peça "${part.name}" (${part.code || "—"}) atingiu o nível mínimo.\n\nStock actual: ${stock}\nStock mínimo: ${min}\n\nA solicitação nº ${rfqNumber} está disponível no sistema para envio ao fornecedor ${part.supplier || "—"} (${part.supplier_email}).\n\n${SYSTEM_NAME}`,
        });
      } catch {}
    }
    return { rfq: created, part };
  } catch (e) {
    console.error("Erro ao gerar RFQ automática:", e);
    return null;
  }
}

/**
 * Abre o cliente de e-mail com a cotação pré-preenchida (mailto — legacy fallback).
 */
export function openRFQEmail(rfq, ccEmail) {
  const url = buildMailtoURL(rfq, ccEmail);
  const a = document.createElement("a");
  a.href = url;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Envia cotação multi-item ao fornecedor por e-mail com PDF anexado.
 * Cria registo de RFQSupplierResponse.
 * Retorna { success, error }.
 */
export async function sendQuotationToSupplier(rfq, supplier, pdfFileUrl) {
  try {
    // Email sending moved to a backend function that validates the recipient
    // against registered, active suppliers — prevents relay/phishing with the
    // company brand via a free-text external address. Subject/body are built
    // server-side and never supplied by the client.
    const res = await base44.functions.invoke("sendRFQToSupplier", {
      rfq_id: rfq.id,
      supplier_name: supplier.name,
      supplier_email: supplier.email,
      pdf_file_url: pdfFileUrl,
    });
    if (res.data?.success) return { success: true };
    const errMap = {
      supplier_not_registered: "Fornecedor não registado ou inactivo. Cadastre o fornecedor em Peças → Fornecedores antes de enviar.",
      supplier_not_authorized: "Este destinatário não está autorizado na cotação. Adicione o e-mail do fornecedor na cotação ou registe o fornecedor em Peças → Fornecedores.",
      otp_required: "Sessão MFA expirada. Reinicie a verificação em dois passos e tente novamente.",
      email_failed: "Falha no envio do e-mail ao fornecedor. Verifique o domínio de e-mail personalizado e o estado do destinatário.",
      email_blocked: "O e-mail não foi entregue. Verifique o domínio personalizado e o estado do destinatário.",
      email_service_unavailable: "O serviço de envio de e-mails não está disponível ou não possui as permissões necessárias (domínio personalizado não verificado). Contacte o administrador do sistema.",
      forbidden: "Sem permissão para enviar cotações.",
      rfq_not_found: "Cotação não encontrada.",
      invalid_attachment: "Anexo inválido.",
      missing_fields: "Dados incompletos para o envio.",
      invalid_email: "Endereço de e-mail do fornecedor inválido.",
    };
    return {
      success: false,
      error: res.data?.message || errMap[res.data?.error] || res.data?.error || "Erro desconhecido",
      code: res.data?.error,
    };
  } catch (e) {
    return { success: false, error: e.message || "Erro desconhecido" };
  }
}

export const RFQ_STATUS_CONFIG = {
  "rascunho":         { label: "Rascunho",          color: "bg-slate-100 text-slate-700",   dot: "bg-slate-400" },
  "enviada":          { label: "Enviada",            color: "bg-blue-100 text-blue-700",     dot: "bg-blue-500" },
  "cotacao-recebida": { label: "Cotação Recebida",   color: "bg-emerald-100 text-emerald-700", dot: "bg-emerald-500" },
  "aprovada":         { label: "Aprovada",            color: "bg-green-100 text-green-700",  dot: "bg-green-500" },
  "cancelada":        { label: "Cancelada",          color: "bg-red-100 text-red-700",       dot: "bg-red-500" },
  "encerrada":        { label: "Encerrada",          color: "bg-purple-100 text-purple-700", dot: "bg-purple-500" },
};

export const RFQ_TYPE_CONFIG = {
  "automatic": { label: "Automática", color: "bg-amber-100 text-amber-700" },
  "manual":    { label: "Manual",     color: "bg-cyan-100 text-cyan-700" },
};

export const UNITS = ["un", "kg", "g", "L", "mL", "m", "cm", "mm", "m²", "m³", "par", "cx", "rl", "cj", "pç", "hr", "srv"];