import { useState, useEffect, useMemo, useCallback } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Loader2, Send, Paperclip, X, Mail, Plus, Copy, Trash2,
  ArrowUp, ArrowDown, FileDown, Save, Eye, AlertCircle, Package,
  CheckCircle, XCircle, RotateCw
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import {
  generateRFQNumber, computeItemTotal, computeGrandTotal,
  createEmptyItem, partToItem, isPriceEmpty, addAuditEntry, UNITS, sendQuotationToSupplier,
} from "@/lib/rfqUtils";
import { downloadQuotationPDF, uploadQuotationPDF } from "@/lib/rfqPdf";
import PartSearchSelect from "@/components/rfq/PartSearchSelect";
import { cn } from "@/lib/utils";

export default function RFQMultiItemDialog({ open, onClose, rfq, currentUser, onSaved }) {
  const [rfqNumber, setRfqNumber] = useState("");
  const [title, setTitle] = useState("");
  const [suppliers, setSuppliers] = useState([{ name: "", email: "" }]);
  const [department, setDepartment] = useState("");
  const [deadline, setDeadline] = useState("");
  const [responsible, setResponsible] = useState("");
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [items, setItems] = useState([createEmptyItem(1)]);
  const [auditHistory, setAuditHistory] = useState([]);
  const [existingId, setExistingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [previewMode, setPreviewMode] = useState(false);
  // Resultado do envio por fornecedor: [{ email, name, status: 'ok'|'falhou', error, sending }]
  const [sendResults, setSendResults] = useState(null);
  const [pdfCacheUrl, setPdfCacheUrl] = useState(null);

  const userName = currentUser?.full_name || responsible || "Utilizador";

  // Initialize from existing rfq or defaults
  useEffect(() => {
    if (!open) return;
    if (rfq) {
      setExistingId(rfq.id);
      setRfqNumber(rfq.rfq_number || "");
      setTitle(rfq.title || "");
      try {
        const parsed = JSON.parse(rfq.items || "[]");
        setItems(parsed.length > 0 ? parsed : [createEmptyItem(1)]);
      } catch { setItems([createEmptyItem(1)]); }
      try {
        const parsed = JSON.parse(rfq.supplier_list || "[]");
        setSuppliers(parsed.length > 0 ? parsed : [{ name: rfq.supplier || "", email: rfq.supplier_email || "" }]);
      } catch { setSuppliers([{ name: rfq.supplier || "", email: rfq.supplier_email || "" }]); }
      setDepartment(rfq.department || "");
      setDeadline(rfq.deadline || "");
      setResponsible(rfq.requested_by_name || "");
      setNotes(rfq.notes || "");
      try { setAttachments(JSON.parse(rfq.attachments || "[]")); } catch { setAttachments([]); }
      try { setAuditHistory(JSON.parse(rfq.audit_history || "[]")); } catch { setAuditHistory([]); }
    } else {
      setExistingId(null);
      generateRFQNumber().then(setRfqNumber);
      setTitle("");
      setSuppliers([{ name: "", email: "" }]);
      setDepartment("");
      setDeadline("");
      setResponsible(currentUser?.full_name || "");
      setNotes("");
      setAttachments([]);
      setItems([createEmptyItem(1)]);
      setAuditHistory([]);
    }
    setPreviewMode(false);
    setSendResults(null);
    setPdfCacheUrl(null);
  }, [open, rfq, currentUser]);

  // ── Item operations ──
  const addItem = useCallback(() => {
    setItems(prev => [...prev, createEmptyItem(prev.length + 1)]);
  }, []);

  const updateItem = useCallback((idx, field, value) => {
    setItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  }, []);

  const removeItem = useCallback((idx) => {
    setItems(prev => prev.filter((_, i) => i !== idx).map((it, i) => ({ ...it, item_no: i + 1 })));
  }, []);

  const duplicateItem = useCallback((idx) => {
    setItems(prev => {
      const copy = { ...prev[idx], item_no: 0 };
      const newArr = [...prev.slice(0, idx + 1), copy, ...prev.slice(idx + 1)];
      return newArr.map((it, i) => ({ ...it, item_no: i + 1 }));
    });
  }, []);

  const moveItem = useCallback((idx, dir) => {
    setItems(prev => {
      const newIdx = idx + dir;
      if (newIdx < 0 || newIdx >= prev.length) return prev;
      const arr = [...prev];
      [arr[idx], arr[newIdx]] = [arr[newIdx], arr[idx]];
      return arr.map((it, i) => ({ ...it, item_no: i + 1 }));
    });
  }, []);

  // ── Supplier operations ──
  const addSupplier = () => setSuppliers(prev => [...prev, { name: "", email: "" }]);
  const updateSupplier = (idx, field, value) => setSuppliers(prev => prev.map((s, i) => i === idx ? { ...s, [field]: value } : s));
  const removeSupplier = (idx) => setSuppliers(prev => prev.filter((_, i) => i !== idx));

  // ── File upload ──
  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadPublicFile({ file });
        uploaded.push({ name: file.name, file_url });
      }
      setAttachments(prev => [...prev, ...uploaded]);
    } catch {
      toast.error("Erro ao carregar ficheiro.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const removeAttachment = (idx) => setAttachments(prev => prev.filter((_, i) => i !== idx));

  // ── Calculations ──
  const grandTotal = useMemo(() => computeGrandTotal(items), [items]);

  // ── Validation ──
  const validate = () => {
    const validItems = items.filter(it => it.part_id && (parseFloat(it.quantity) || 0) > 0);
    if (validItems.length === 0) {
      toast.error("Adicione pelo menos um item (selecione uma peça cadastrada) com quantidade válida.");
      return false;
    }
    const missingPart = items.some(it => (it.description && it.description.trim()) && !it.part_id);
    if (missingPart) {
      toast.error("Todos os itens devem corresponder a uma peça cadastrada. Use a pesquisa para selecionar.");
      return false;
    }
    const validSuppliers = suppliers.filter(s => s.email && s.email.trim());
    if (validSuppliers.length === 0) {
      toast.error("Adicione pelo menos um fornecedor com e-mail válido.");
      return false;
    }
    return true;
  };

  // ── Build RFQ data object ──
  const buildRfqData = (status) => ({
    rfq_number: rfqNumber,
    title: title || `Cotação ${rfqNumber}`,
    items: JSON.stringify(items),
    total_value: grandTotal,
    supplier: suppliers.map(s => s.name).filter(Boolean).join(", "),
    supplier_email: suppliers.map(s => s.email).filter(Boolean).join(", "),
    supplier_list: JSON.stringify(suppliers.filter(s => s.name || s.email)),
    department,
    deadline,
    requested_by_name: userName,
    requested_by_id: currentUser?.id || "",
    requested_by_email: currentUser?.email || "",
    notes,
    attachments: JSON.stringify(attachments),
    type: "manual",
    status,
    corridor: department,
    audit_history: JSON.stringify(auditHistory),
  });

  // ── Save draft ──
  const handleSaveDraft = async () => {
    setSaving(true);
    try {
      const data = buildRfqData("rascunho");
      data.audit_history = JSON.stringify(addAuditEntry(auditHistory, "saved_draft", userName, "Cotação guardada como rascunho"));
      if (existingId) {
        await base44.entities.RFQ.update(existingId, data);
      } else {
        const created = await base44.entities.RFQ.create(data);
        setExistingId(created.id);
      }
      toast.success("Rascunho guardado com sucesso.");
      onSaved?.();
      onClose();
    } catch (e) {
      toast.error("Erro ao guardar: " + (e.message || "erro"));
    } finally {
      setSaving(false);
    }
  };

  // ── Generate PDF (download) ──
  const handleDownloadPDF = () => {
    if (!validate()) return;
    downloadQuotationPDF({ ...buildRfqData("rascunho"), items, sent_date: new Date().toISOString() });
  };

  // ── Send to a single supplier (used by handleSend and retry) ──
  const sendToSupplier = async (supplier, rfqForEmail, pdfFileUrl) => {
    setSendResults(prev => prev.map(r =>
      r.email === supplier.email ? { ...r, sending: true } : r
    ));
    const result = await sendQuotationToSupplier(rfqForEmail, supplier, pdfFileUrl);
    setSendResults(prev => prev.map(r =>
      r.email === supplier.email
        ? { ...r, sending: false, status: result.success ? "ok" : "falhou", error: result.success ? "" : (result.error || "Erro desconhecido") }
        : r
    ));
    return result;
  };

  // ── Send to supplier(s) ──
  const handleSend = async () => {
    if (!validate()) return;
    setSending(true);
    const validSuppliers = suppliers.filter(s => s.email && s.email.trim());
    // Inicializa o painel de resultados por fornecedor
    setSendResults(validSuppliers.map(s => ({
      name: s.name || "", email: s.email, status: "pendente", error: "", sending: false,
    })));
    try {
      // 1. Guarda a cotação como RASCUNHO (não marca "enviada" antes do envio real)
      const draftData = buildRfqData("rascunho");
      draftData.email_error = "";
      draftData.audit_history = JSON.stringify(addAuditEntry(auditHistory, "sent", userName, "Início do envio ao(s) fornecedor(es)"));
      let savedRfq;
      if (existingId) {
        savedRfq = await base44.entities.RFQ.update(existingId, draftData);
        savedRfq = { ...savedRfq, id: existingId };
      } else {
        savedRfq = await base44.entities.RFQ.create(draftData);
        setExistingId(savedRfq.id);
      }
      const rfqForEmail = { ...savedRfq, items, rfq_number: rfqNumber };

      // 2. Gera e carrega o PDF (uma vez, reutilizado para todos os fornecedores)
      let pdfFileUrl = pdfCacheUrl;
      if (!pdfFileUrl) {
        pdfFileUrl = await uploadQuotationPDF(rfqForEmail);
        setPdfCacheUrl(pdfFileUrl);
      }

      // 3. Envia a cada fornecedor (sequencial para registar estado individual)
      let successCount = 0;
      let failCount = 0;
      let firstError = "";
      for (const supplier of validSuppliers) {
        const result = await sendToSupplier(supplier, rfqForEmail, pdfFileUrl);
        if (result.success) successCount++;
        else { failCount++; if (!firstError) firstError = result.error; }
      }

      // 4. Actualiza o estado da RFQ conforme o resultado real do envio
      const audit = addAuditEntry(auditHistory, "sent", userName,
        successCount > 0
          ? `Cotação enviada: ${successCount} fornecedor(es) com sucesso, ${failCount} falha(s).`
          : `Falhou o envio a todos os ${failCount} fornecedor(es).`
      );
      if (successCount > 0) {
        await base44.entities.RFQ.update(savedRfq.id, {
          status: "enviada",
          sent_date: new Date().toISOString(),
          email_error: failCount > 0 ? `${failCount} envio(s) falharam. Verifique o separador de detalhe.` : "",
          audit_history: JSON.stringify(audit),
        });
        if (failCount > 0) {
          toast.warning(`Cotação registada e enviada para ${successCount} fornecedor(es). ${failCount} envio(s) falharam — consulte os detalhes abaixo.`);
        } else {
          toast.success(`Cotação registada e enviada com sucesso para ${successCount} fornecedor(es).`);
        }
      } else {
        // Nenhum email saiu — mantém RASCUNHO, regista o erro
        await base44.entities.RFQ.update(savedRfq.id, {
          status: "rascunho",
          email_error: firstError || "Falha no envio a todos os fornecedores.",
          audit_history: JSON.stringify(audit),
        });
        toast.error("A cotação foi registada, mas não foi possível enviar o e-mail aos fornecedores. Consulte os detalhes do erro e tente novamente.");
      }

      onSaved?.();
      // Só fecha automaticamente se TODOS os envios tiverem sucesso
      if (successCount > 0 && failCount === 0) {
        onClose();
      }
    } catch (e) {
      toast.error("Falha no envio: " + (e.message || "erro"));
      setSendResults(prev => prev.map(r => ({ ...r, sending: false, status: r.status === "pendente" ? "falhou" : r.status, error: e.message || "erro" })));
    } finally {
      setSending(false);
    }
  };

  // ── Reenviar a um único fornecedor falhado (sem criar nova cotação) ──
  const handleRetrySupplier = async (supplierEmail) => {
    if (!existingId) { toast.error("Guarde a cotação antes de reenviar."); return; }
    setSending(true);
    try {
      const rfqForEmail = { id: existingId, rfq_number: rfqNumber, items, corridor: department,
        supplier_email: suppliers.map(s => s.email).filter(Boolean).join(", "),
        supplier_list: JSON.stringify(suppliers.filter(s => s.name || s.email)),
        deadline, notes, requested_by_name: userName, sent_date: new Date().toISOString() };
      let pdfFileUrl = pdfCacheUrl;
      if (!pdfFileUrl) {
        pdfFileUrl = await uploadQuotationPDF(rfqForEmail);
        setPdfCacheUrl(pdfFileUrl);
      }
      const supplier = suppliers.find(s => s.email === supplierEmail);
      setSendResults(prev => prev.map(r => r.email === supplierEmail ? { ...r, sending: true } : r));
      const result = await sendQuotationToSupplier(rfqForEmail, supplier, pdfFileUrl);
      setSendResults(prev => prev.map(r =>
        r.email === supplierEmail
          ? { ...r, sending: false, status: result.success ? "ok" : "falhou", error: result.success ? "" : (result.error || "Erro") }
          : r
      ));
      if (result.success) {
        // Se todos OK agora, actualiza RFQ para enviada
        const allOk = sendResults?.every(r => r.email === supplierEmail || r.status === "ok");
        if (allOk) {
          await base44.entities.RFQ.update(existingId, {
            status: "enviada", sent_date: new Date().toISOString(), email_error: "",
          });
          toast.success(`Reenvio concluído. Cotação agora enviada a todos os fornecedores.`);
          onSaved?.();
          onClose();
        } else {
          toast.success(`Cotação reenviada com sucesso para ${supplierEmail}.`);
          onSaved?.();
        }
      } else {
        toast.error(`Reenvio falhou para ${supplierEmail}: ${result.error}`);
      }
    } catch (e) {
      toast.error("Erro no reenvio: " + (e.message || "erro"));
      setSendResults(prev => prev.map(r => r.email === supplierEmail ? { ...r, sending: false, status: "falhou", error: e.message } : r));
    } finally {
      setSending(false);
    }
  };

  // ── Preview ──
  const validItems = items.filter(it => it.description);
  const validSuppliers = suppliers.filter(s => s.name || s.email);

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-5xl max-h-[94vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Mail className="w-5 h-5 text-blue-600" />
            {existingId ? "Editar Cotação" : "Nova Cotação Multi-Item"}
            <span className="font-mono text-sm text-slate-500">{rfqNumber}</span>
          </DialogTitle>
        </DialogHeader>

        {previewMode ? (
          <PreviewPanel
            rfqNumber={rfqNumber} title={title} suppliers={validSuppliers}
            department={department} deadline={deadline} responsible={userName}
            notes={notes} items={validItems} grandTotal={grandTotal}
            onBack={() => setPreviewMode(false)}
          />
        ) : (
          <div className="space-y-5">
            {/* ── Metadata ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1 sm:col-span-2">
                <Label>Título da Cotação</Label>
                <Input value={title} onChange={e => setTitle(e.target.value)} placeholder="Ex: Aquisição de materiais de manutenção" />
              </div>
              <div className="space-y-1">
                <Label>Departamento / Site</Label>
                <Input value={department} onChange={e => setDepartment(e.target.value)} placeholder="Ex: Manutenção — Maputo" />
              </div>
              <div className="space-y-1">
                <Label>Prazo de Resposta</Label>
                <Input type="date" value={deadline} onChange={e => setDeadline(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Responsável</Label>
                <Input value={responsible} onChange={e => setResponsible(e.target.value)} placeholder="Nome do responsável" />
              </div>
            </div>

            {/* ── Suppliers ── */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Fornecedores (destinatários)</Label>
                <Button type="button" variant="outline" size="sm" onClick={addSupplier}>
                  <Plus className="w-3.5 h-3.5 mr-1" />Adicionar Fornecedor
                </Button>
              </div>
              {suppliers.map((s, idx) => (
                <div key={idx} className="flex gap-2 items-start">
                  <Input value={s.name} onChange={e => updateSupplier(idx, "name", e.target.value)} placeholder="Nome do fornecedor" className="flex-1" />
                  <Input type="email" value={s.email} onChange={e => updateSupplier(idx, "email", e.target.value)} placeholder="email@fornecedor.com" className="flex-1" />
                  {suppliers.length > 1 && (
                    <Button type="button" variant="ghost" size="icon" className="text-red-500" onClick={() => removeSupplier(idx)}>
                      <X className="w-4 h-4" />
                    </Button>
                  )}
                </div>
              ))}
            </div>

            {/* ── Items ── */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-base font-semibold">Itens da Cotação</Label>
                <Button type="button" variant="default" size="sm" onClick={addItem} className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="w-3.5 h-3.5 mr-1" />Adicionar Item
                </Button>
              </div>

              {items.length === 0 ? (
                <div className="text-center py-8 text-slate-400 border-2 border-dashed rounded-xl">
                  <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Nenhum item adicionado. Clique em "Adicionar Item".</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {items.map((item, idx) => (
                    <ItemCard
                      key={idx}
                      item={item}
                      idx={idx}
                      total={items.length}
                      corridor={department}
                      currentUser={currentUser}
                      onPartSelected={(part) => {
                        setItems(prev => prev.map((it, i) => i === idx ? partToItem(part, it.item_no) : it));
                      }}
                      onUpdate={(field, val) => updateItem(idx, field, val)}
                      onRemove={() => removeItem(idx)}
                      onDuplicate={() => duplicateItem(idx)}
                      onMoveUp={() => moveItem(idx, -1)}
                      onMoveDown={() => moveItem(idx, 1)}
                    />
                  ))}
                </div>
              )}

              {/* Nota sobre preços */}
              <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-700 flex items-center gap-1.5">
                <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
                Os preços unitários e o total geral ficam em branco — serão preenchidos pelo fornecedor ao registar a resposta.
              </div>
            </div>

            {/* ── Notes + Attachments ── */}
            <div className="grid grid-cols-1 gap-3">
              <div className="space-y-1">
                <Label>Observações Gerais</Label>
                <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Informações complementares, condições, etc." />
              </div>
              <div className="space-y-2">
                <Label>Anexos (ficha técnica, desenho, manual...)</Label>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => document.getElementById("rfq-multi-file")?.click()}>
                    {uploading ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5 mr-1.5" />}
                    {uploading ? "A carregar..." : "Adicionar anexo"}
                  </Button>
                  <input id="rfq-multi-file" type="file" multiple className="hidden" onChange={handleFileUpload} />
                </div>
                {attachments.length > 0 && (
                  <div className="space-y-1">
                    {attachments.map((att, idx) => (
                      <div key={idx} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-1.5 text-sm">
                        <a href={att.file_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline truncate flex items-center gap-1.5">
                          <Paperclip className="w-3 h-3 flex-shrink-0" />{att.name}
                        </a>
                        <button onClick={() => removeAttachment(idx)} className="text-red-500 hover:text-red-700"><X className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* ── Painel de resultados de envio por fornecedor ── */}
            {sendResults && sendResults.length > 0 && (
              <div className="border rounded-xl p-3 bg-slate-50 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-700">
                  <Mail className="w-4 h-4 text-blue-600" />
                  Estado do envio por fornecedor
                </div>
                {sendResults.map((r, i) => (
                  <div key={i} className={cn(
                    "flex items-start gap-2 rounded-lg px-3 py-2 text-sm border",
                    r.status === "ok" ? "bg-emerald-50 border-emerald-200" :
                    r.status === "falhou" ? "bg-red-50 border-red-200" :
                    "bg-white border-slate-200"
                  )}>
                    <div className="flex-shrink-0 mt-0.5">
                      {r.sending ? <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> :
                       r.status === "ok" ? <CheckCircle className="w-4 h-4 text-emerald-600" /> :
                       r.status === "falhou" ? <XCircle className="w-4 h-4 text-red-600" /> :
                       <div className="w-4 h-4 rounded-full border-2 border-slate-300" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-medium text-slate-800 truncate">{r.email}</p>
                      {r.name && <p className="text-xs text-slate-500 truncate">{r.name}</p>}
                      {r.status === "ok" && <p className="text-xs text-emerald-700">Enviado com sucesso.</p>}
                      {r.status === "falhou" && <p className="text-xs text-red-700">Falha: {r.error}</p>}
                      {r.status === "pendente" && <p className="text-xs text-slate-500">A aguardar envio…</p>}
                    </div>
                    {r.status === "falhou" && !r.sending && (
                      <Button type="button" variant="outline" size="sm" disabled={sending}
                        onClick={() => handleRetrySupplier(r.email)}>
                        <RotateCw className="w-3.5 h-3.5 mr-1" />Reenviar
                      </Button>
                    )}
                  </div>
                ))}
                {sendResults.some(r => r.status === "falhou" && /domínio|domain|verificado|serviço de e-mails|permissões/i.test(r.error)) && (
                  <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 text-xs text-amber-800">
                    <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                    <p>O serviço de envio de e-mails não está disponível ou o domínio personalizado não está verificado. Contacte o administrador do sistema para verificar o domínio em Dashboard → Domínios.</p>
                  </div>
                )}
              </div>
            )}

            {/* ── Actions ── */}
            <div className="flex flex-wrap gap-2 pt-3 border-t">
              <Button type="button" variant="outline" onClick={() => setPreviewMode(true)} disabled={items.length === 0}>
                <Eye className="w-4 h-4 mr-1.5" />Pré-visualizar
              </Button>
              <Button type="button" variant="outline" onClick={handleDownloadPDF} disabled={items.length === 0}>
                <FileDown className="w-4 h-4 mr-1.5" />Gerar PDF
              </Button>
              <Button type="button" variant="secondary" onClick={handleSaveDraft} disabled={saving}>
                {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
                Guardar Rascunho
              </Button>
              <Button type="button" onClick={handleSend} disabled={sending} className="bg-blue-600 hover:bg-blue-700 ml-auto">
                {sending ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Send className="w-4 h-4 mr-1.5" />}
                {sending ? "A enviar…" : "Enviar Cotação"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Item Card (responsive: table-like on desktop, stacked on mobile) ──
function ItemCard({ item, idx, total, corridor, currentUser, onPartSelected, onUpdate, onRemove, onDuplicate, onMoveUp, onMoveDown }) {
  const hasPart = !!item.part_id;
  return (
    <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/50 space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold text-slate-600">Item #{item.item_no || idx + 1}</span>
        <div className="flex gap-1">
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={idx === 0} onClick={onMoveUp} title="Mover para cima">
            <ArrowUp className="w-3.5 h-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" disabled={idx === total - 1} onClick={onMoveDown} title="Mover para baixo">
            <ArrowDown className="w-3.5 h-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-blue-500" onClick={onDuplicate} title="Duplicar">
            <Copy className="w-3.5 h-3.5" />
          </Button>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7 text-red-500" onClick={onRemove} title="Remover">
            <Trash2 className="w-3.5 h-3.5" />
          </Button>
        </div>
      </div>

      {/* Seletor de peça cadastrada */}
      <div className="space-y-1">
        <label className="text-xs text-slate-500 font-medium">Selecionar peça ou item cadastrado *</label>
        {hasPart ? (
          <div className="flex items-start gap-2 bg-white border border-blue-200 rounded-lg p-2.5">
            <Package className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-medium text-slate-800 text-sm">{item.description}</span>
                {item.code && <span className="font-mono text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{item.code}</span>}
              </div>
              <div className="text-xs text-slate-500 flex gap-2 flex-wrap mt-0.5">
                {item.category && <span>Cat: {item.category}</span>}
                {item.manufacturer && <span>Fab: {item.manufacturer}</span>}
                {item.model && <span>Mod/Ref: {item.model}</span>}
                <span>Un: {item.unit}</span>
              </div>
              {item.tech_spec && <p className="text-xs text-slate-500 mt-1">{item.tech_spec}</p>}
            </div>
            <Button type="button" variant="ghost" size="sm" className="text-blue-600" onClick={onPartSelected ? () => onPartSelected(null) : undefined} title="Trocar peça">
              <X className="w-3.5 h-3.5 mr-1" />Trocar
            </Button>
          </div>
        ) : (
          <PartSearchSelect onPartSelected={onPartSelected} corridor={corridor} currentUser={currentUser} />
        )}
      </div>

      {/* Quantidade + Observação (únicos campos editáveis pelo utilizador) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="space-y-0.5">
          <label className="text-xs text-slate-500">Quantidade *</label>
          <Input type="number" min="0" step="any" value={item.quantity} onChange={e => onUpdate("quantity", e.target.value)} disabled={!hasPart} />
        </div>
        <div className="space-y-0.5">
          <label className="text-xs text-slate-500">Unidade</label>
          <Select value={item.unit} onValueChange={v => onUpdate("unit", v)} disabled={!hasPart}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-0.5">
          <label className="text-xs text-slate-500">Observação</label>
          <Input value={item.notes} onChange={e => onUpdate("notes", e.target.value)} placeholder="Observação do item (opcional)" disabled={!hasPart} />
        </div>
      </div>

      {/* Nota sobre preço */}
      <div className="bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 text-xs text-amber-700 flex items-center gap-1.5">
        <AlertCircle className="w-3.5 h-3.5 flex-shrink-0" />
        Preço unitário e total ficam em branco — serão preenchidos pelo fornecedor ao responder à cotação.
      </div>
    </div>
  );
}

// ── Preview Panel ──
function PreviewPanel({ rfqNumber, title, suppliers, department, deadline, responsible, notes, items, grandTotal, onBack }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-slate-700">Pré-visualização da Cotação</h3>
        <Button variant="outline" size="sm" onClick={onBack}>Voltar a editar</Button>
      </div>
      <div className="bg-white border rounded-xl p-6 shadow-sm">
        <div className="bg-[#213773] text-white rounded-lg p-4 mb-4">
          <h2 className="text-lg font-bold">SIGMA-MECTS, SA</h2>
          <p className="text-sm opacity-90">Solicitação de Cotação</p>
          <p className="text-sm font-mono mt-1">{rfqNumber}</p>
        </div>
        {title && <h3 className="font-semibold text-slate-800 mb-3">{title}</h3>}
        <div className="grid grid-cols-2 gap-2 text-sm mb-4">
          <div><span className="text-slate-400">Fornecedor:</span> {suppliers.map(s => s.name).join(", ") || "—"}</div>
          <div><span className="text-slate-400">Departamento:</span> {department || "—"}</div>
          <div><span className="text-slate-400">Responsável:</span> {responsible || "—"}</div>
          <div><span className="text-slate-400">Prazo:</span> {deadline || "—"}</div>
        </div>
        <table className="w-full text-sm border-collapse">
          <thead>
            <tr className="bg-[#213773] text-white">
              <th className="text-left p-2">Nº</th>
              <th className="text-left p-2">Código</th>
              <th className="text-left p-2">Descrição</th>
              <th className="text-left p-2">Especificação</th>
              <th className="text-right p-2">Qtd</th>
              <th className="text-left p-2">Un</th>
              <th className="text-right p-2">Preço Unit.</th>
              <th className="text-right p-2">Total</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item, i) => {
              const priceEmpty = isPriceEmpty(item);
              return (
                <tr key={i} className="border-b border-slate-100">
                  <td className="p-2">{item.item_no || i + 1}</td>
                  <td className="p-2 font-mono text-xs">{item.code || "—"}</td>
                  <td className="p-2">{item.description}</td>
                  <td className="p-2 text-xs text-slate-500">{item.tech_spec || "—"}</td>
                  <td className="p-2 text-right">{item.quantity}</td>
                  <td className="p-2">{item.unit}</td>
                  <td className="p-2 text-right italic text-slate-400">{priceEmpty ? "A preencher" : new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(item.unit_price)}</td>
                  <td className="p-2 text-right italic text-slate-400 font-semibold">{priceEmpty ? "A preencher" : new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(computeItemTotal(item))}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="flex justify-end mt-3">
          <div className="bg-[#213773] text-white rounded-lg px-5 py-2.5">
            <span className="text-sm">Total Geral: </span>
            <span className="font-bold italic">A preencher pelo fornecedor</span>
          </div>
        </div>
        {notes && (
          <div className="mt-4 bg-slate-50 rounded-lg p-3">
            <p className="text-xs text-slate-400 mb-1">Observações</p>
            <p className="text-sm text-slate-600">{notes}</p>
          </div>
        )}
      </div>
    </div>
  );
}