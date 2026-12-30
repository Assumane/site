import { createClientFromRequest } from 'npm:@base44/sdk@0.8.52';
import { waitUntil } from 'base44:runtime';
import { isOtpSessionValid } from '../../shared/otpGuard.ts';

const COMPANY_NAME = 'SIGMA-MECTS, SA';
const SYSTEM_NAME = 'SIGMA - Sistema Integrado de Gestão e Manutenção';
const DEPT_NAME = 'Departamento de Gestão de Materiais e Manutenção';

// Builds the quotation email subject + body SERVER-SIDE from the RFQ record.
// The client never supplies email content — this prevents spoofing/phishing
// under the company brand via caller-controlled subject/body.
function buildEmailFromRfq(rfq) {
  let items = [];
  try { items = JSON.parse(rfq.items || '[]'); } catch { items = []; }
  const date = rfq.sent_date
    ? new Date(rfq.sent_date).toLocaleDateString('pt-PT')
    : new Date().toLocaleDateString('pt-PT');
  const deadline = rfq.deadline
    ? new Date(rfq.deadline).toLocaleDateString('pt-PT')
    : '';
  const subject = `Pedido de Cotação de Materiais — Referência ${rfq.rfq_number}`;

  // Materiais solicitados — tabela em texto simples (compatível com qualquer cliente de email)
  let itemsRows = '';
  items.forEach((item, i) => {
    const no = item.item_no || i + 1;
    const code = item.code || '—';
    const desc = item.description || '—';
    const qty = item.quantity || 0;
    const unit = item.unit || 'un';
    itemsRows += `  ${no}  |  ${code}  |  ${desc}  |  ${qty}  |  ${unit}\n`;
    if (item.tech_spec) itemsRows += `       Especificação: ${item.tech_spec}\n`;
    if (item.manufacturer) itemsRows += `       Fabricante: ${item.manufacturer}\n`;
    if (item.model) itemsRows += `       Modelo/Ref.: ${item.model}\n`;
    if (item.notes) itemsRows += `       Obs.: ${item.notes}\n`;
  });

  const itemsBlock =
    `Nº | Código | Descrição do Material | Quantidade | Unidade\n` +
    `------------------------------------------------------------\n` +
    (itemsRows || `  — | — | Nenhum material | — | —\n`);

  const deadlineLine = deadline
    ? `- Prazo para resposta: ${deadline}\n`
    : '';

  const body = `Exmo.(a) Senhor(a),

A ${COMPANY_NAME} vem, por este meio, solicitar a apresentação de uma proposta comercial para o fornecimento dos materiais abaixo discriminados, no âmbito das suas actividades de manutenção e gestão operacional.

IDENTIFICAÇÃO DO PEDIDO
- Referência: ${rfq.rfq_number}
- Data de emissão: ${date}
${deadlineLine}
MATERIAIS SOLICITADOS

${itemsBlock}
Solicitamos que a proposta comercial, quando aplicável, inclua os preços unitários, o valor total, os impostos, o prazo de entrega, as condições de pagamento e a validade da proposta.

Agradecemos que a resposta seja enviada para o endereço institucional de contacto indicado neste pedido, respeitando o prazo estabelecido, quando aplicável.

Com os melhores cumprimentos,

${DEPT_NAME}
${COMPANY_NAME}
${SYSTEM_NAME}`;

  return { subject, body };
}

// Upsert (by rfq_id + supplier_email) do registo de tentativa de envio.
// Preserva o histórico de tentativas no campo `attempts` (JSON).
async function recordSendAttempt(base44, rfq, supplierName, supplierEmail, result) {
  const now = new Date().toISOString();
  const status = result.success ? 'enviada' : 'falhou_envio';
  const attempt = {
    date: now,
    result: result.success ? 'enviado' : 'falha',
    error: result.success ? '' : (result.message || ''),
  };

  // Procura registo existente para este fornecedor nesta cotação
  let existing = null;
  try {
    const page = await base44.asServiceRole.entities.RFQSupplierResponse.filter(
      { rfq_id: rfq.id, supplier_email: supplierEmail },
      { limit: 10 }
    );
    const items = page?.items || page || [];
    existing = Array.isArray(items) ? items[0] : items;
  } catch { existing = null; }

  let attemptsArr = [];
  if (existing?.attempts) {
    try { attemptsArr = JSON.parse(existing.attempts); } catch { attemptsArr = []; }
  }
  attemptsArr.push(attempt);

  const payload = {
    rfq_id: rfq.id,
    rfq_number: rfq.rfq_number,
    supplier_name: supplierName || existing?.supplier_name || '',
    supplier_email: supplierEmail,
    status,
    last_attempt_date: now,
    last_error: result.success ? '' : (result.message || ''),
    attempts: JSON.stringify(attemptsArr),
    corridor: rfq.corridor || existing?.corridor || '',
  };
  if (result.success) {
    payload.sent_date = now;
    // Limpa erro de tentativas anteriores bem-sucedidas agora
    payload.last_error = '';
  }

  try {
    if (existing?.id) {
      await base44.asServiceRole.entities.RFQSupplierResponse.update(existing.id, payload);
      return { id: existing.id };
    }
    const created = await base44.asServiceRole.entities.RFQSupplierResponse.create(payload);
    return { id: created?.id };
  } catch {
    return { id: null };
  }
}

export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ success: false, error: 'unauthorized' }, { status: 401 });

    // Role check: only gestor/admin may send quotations to external suppliers.
    const role = user.role || 'user';
    if (role !== 'admin' && role !== 'gestor') {
      return Response.json({ success: false, error: 'forbidden' }, { status: 403 });
    }

    // MFA enforcement at the trust boundary: the sender must have a verified
    // OTP session (server-authoritative, not just the client UI gate).
    if (!await isOtpSessionValid(base44, user.id)) {
      return Response.json({ success: false, error: 'otp_required' }, { status: 403 });
    }

    let body;
    try { body = await req.json(); } catch {
      return Response.json({ success: false, error: 'invalid_request' }, { status: 400 });
    }

    const rfqId = (body?.rfq_id || '').toString().trim();
    const supplierName = (body?.supplier_name || '').toString().trim();
    const supplierEmail = (body?.supplier_email || '').toString().trim().toLowerCase();
    const pdfFileUrl = (body?.pdf_file_url || '').toString().trim();
    // subject/body are intentionally NOT read from the request — built server-side.

    if (!rfqId || !supplierEmail) {
      return Response.json({ success: false, error: 'missing_fields' }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supplierEmail)) {
      return Response.json({ success: false, error: 'invalid_email' }, { status: 400 });
    }

    // Validate the RFQ exists and the caller has access (user-scoped = RLS).
    const rfq = await base44.entities.RFQ.get(rfqId)
      .catch(e => e.status === 404 ? null : Promise.reject(e));
    if (!rfq) {
      return Response.json({ success: false, error: 'rfq_not_found' }, { status: 404 });
    }

    // Validate recipient: the email must be pre-authorized by an authorized
    // gestor/admin when the RFQ was created — i.e. it must appear in the RFQ's
    // supplier_email (comma-separated) or supplier_list (JSON). This prevents
    // relay/phishing with the company brand via a free-text external address
    // typed at send time, while not requiring every supplier to be pre-registered
    // in the Supplier entity.
    const rfqEmails = (rfq.supplier_email || '')
      .split(',')
      .map(e => e.trim().toLowerCase())
      .filter(Boolean);
    let rfqListEmails = [];
    try {
      const parsed = JSON.parse(rfq.supplier_list || '[]');
      if (Array.isArray(parsed)) {
        rfqListEmails = parsed
          .map(s => (s?.email || '').trim().toLowerCase())
          .filter(Boolean);
      }
    } catch { rfqListEmails = []; }
    const preAuthorized = new Set([...rfqEmails, ...rfqListEmails]);

    let authorized = preAuthorized.has(supplierEmail);
    if (!authorized) {
      // Fall back: check registered, active suppliers (case-insensitive).
      try {
        const supplierPage = await base44.asServiceRole.entities.Supplier.list(
          { limit: 500 }
        );
        const supplierItems = supplierPage?.items || supplierPage || [];
        const matched = (Array.isArray(supplierItems) ? supplierItems : [supplierItems])
          .find((s) => s && (s.status || 'activo') === 'activo' &&
            ((s.email || '').trim().toLowerCase() === supplierEmail));
        if (matched) authorized = true;
      } catch { /* ignore lookup failure */ }
    }

    if (!authorized) {
      const failResult = {
        success: false,
        message: 'Destinatário não autorizado na cotação. Adicione o e-mail do fornecedor na cotação ou registe o fornecedor em Peças → Fornecedores.',
      };
      await recordSendAttempt(base44, rfq, supplierName, supplierEmail, failResult);
      return Response.json({
        success: false,
        error: 'supplier_not_authorized',
        message: failResult.message,
      }, { status: 403 });
    }

    // Build email content server-side from the RFQ record.
    const { subject, body: emailBody } = buildEmailFromRfq(rfq);

    // Validate the attachment is an app-uploaded file on the platform storage
    // (rejects arbitrary external URLs and non-https schemas).
    let attachments = [];
    if (pdfFileUrl) {
      try {
        const u = new URL(pdfFileUrl);
        if (u.protocol !== 'https:' || u.hostname !== 'media.base44.com') {
          const failResult = { success: false, message: 'Anexo inválido (deve ser ficheiro da plataforma).' };
          await recordSendAttempt(base44, rfq, supplierName, supplierEmail, failResult);
          return Response.json({ success: false, error: 'invalid_attachment', message: failResult.message }, { status: 400 });
        }
        attachments = [{ filename: `Cotacao_${rfq.rfq_number || rfqId}.pdf`, file_url: pdfFileUrl }];
      } catch {
        const failResult = { success: false, message: 'Anexo inválido.' };
        await recordSendAttempt(base44, rfq, supplierName, supplierEmail, failResult);
        return Response.json({ success: false, error: 'invalid_attachment', message: failResult.message }, { status: 400 });
      }
    }

    let emailResult;
    let emailFailed = false;
    let failMessage = '';
    try {
      emailResult = await base44.asServiceRole.integrations.Core.SendEmail({
        to: supplierEmail,
        from_name: COMPANY_NAME,
        subject,
        body: emailBody,
        attachments,
      });
      if (emailResult && emailResult.success === false) {
        emailFailed = true;
        failMessage = `O e-mail não foi entregue (${emailResult.reason || 'motivo desconhecido'}). Verifique o domínio personalizado e o estado do destinatário.`;
      }
    } catch (emailError) {
      emailFailed = true;
      failMessage = `Falha no envio do e-mail ao fornecedor: ${emailError?.message || String(emailError)}`;
      emailResult = null;
    }

    if (emailFailed) {
      const failResult = { success: false, message: failMessage };
      await recordSendAttempt(base44, rfq, supplierName, supplierEmail, failResult);
      waitUntil(base44.asServiceRole.entities.AuditLog.create({
        action: 'create',
        user_id: user.id,
        user_name: user.full_name || user.email,
        user_email: user.email,
        user_role: user.role || 'user',
        timestamp: new Date().toISOString(),
        module: 'RFQ',
        entity_type: 'RFQ',
        record_id: rfq.id,
        record_name: rfq.rfq_number,
        details: `Falha no envio de e-mail da cotação ${rfq.rfq_number} ao fornecedor ${supplierName} <${supplierEmail}> — erro: ${failMessage}`,
      }));
      // Classifica erro de configuração do serviço de email
      const cfgError = /domain|verified|verified domain|custom domain|plan/i.test(failMessage);
      return Response.json({
        success: false,
        error: cfgError ? 'email_service_unavailable' : 'email_failed',
        message: failMessage,
      }, { status: 502 });
    }

    // Sucesso — regista tentativa bem-sucedida
    await recordSendAttempt(base44, rfq, supplierName, supplierEmail, { success: true });

    waitUntil(base44.asServiceRole.entities.AuditLog.create({
      action: 'create',
      user_id: user.id,
      user_name: user.full_name || user.email,
      user_email: user.email,
      user_role: user.role || 'user',
      timestamp: new Date().toISOString(),
      module: 'RFQ',
      entity_type: 'RFQ',
      record_id: rfq.id,
      record_name: rfq.rfq_number,
      details: `Cotação ${rfq.rfq_number} enviada ao fornecedor ${supplierName} <${supplierEmail}> — assunto: ${subject}`,
    }));

    return Response.json({ success: true });
  } catch (error) {
    return Response.json({ success: false, error: error.message }, { status: 500 });
  }
}