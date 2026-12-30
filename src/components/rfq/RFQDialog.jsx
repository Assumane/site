import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Send, Paperclip, X, Mail, AlertCircle } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { generateRFQNumber, buildRFQEmail, openRFQEmail } from "@/lib/rfqUtils";
import { toast } from "sonner";

export default function RFQDialog({ open, onClose, part, currentUser, parts = [] }) {
  const [selectedPartId, setSelectedPartId] = useState("");
  const [supplier, setSupplier] = useState("");
  const [supplierEmail, setSupplierEmail] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [ccEmail, setCcEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const [sending, setSending] = useState(false);

  const activePart = part || parts.find(p => p.id === selectedPartId) || null;

  useEffect(() => {
    if (open) {
      setSelectedPartId("");
      setSupplier(part?.supplier || "");
      setSupplierEmail(part?.supplier_email || "");
      setQuantity(Math.max(1, (part?.min_stock || 1) * 2));
      setCcEmail(currentUser?.email || "");
      setNotes("");
      setAttachments([]);
    }
  }, [part, open, currentUser]);

  useEffect(() => {
    if (!part && selectedPartId) {
      const p = parts.find(pp => pp.id === selectedPartId);
      if (p) {
        setSupplier(p.supplier || "");
        setSupplierEmail(p.supplier_email || "");
        setQuantity(Math.max(1, (p.min_stock || 1) * 2));
      }
    }
  }, [selectedPartId, parts, part]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of files) {
        const { file_url } = await base44.integrations.Core.UploadFile({ file });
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

  const removeAttachment = (idx) => {
    setAttachments(prev => prev.filter((_, i) => i !== idx));
  };

  const rfqPreview = {
    part_name: activePart?.name || "",
    part_code: activePart?.code || "",
    quantity_requested: quantity,
    current_stock: activePart?.current_stock ?? 0,
    min_stock: activePart?.min_stock ?? 0,
    supplier_email: supplierEmail,
    sent_date: new Date().toISOString(),
  };
  const { subject, body } = buildRFQEmail(rfqPreview);

  const handleSubmit = async () => {
    if (!activePart) {
      toast.error("Seleccione uma peça primeiro.");
      return;
    }
    if (!supplierEmail) {
      toast.error("Fornecedor sem endereço de e-mail cadastrado.");
      return;
    }
    setSending(true);
    try {
      const rfqNumber = await generateRFQNumber();
      const now = new Date().toISOString();
      const rfqData = {
        rfq_number: rfqNumber,
        part_id: activePart.id,
        part_name: activePart.name,
        part_code: activePart.code || "",
        supplier,
        supplier_email: supplierEmail,
        quantity_requested: quantity,
        current_stock: activePart.current_stock ?? 0,
        min_stock: activePart.min_stock ?? 0,
        type: "manual",
        requested_by_id: currentUser?.id || "",
        requested_by_name: currentUser?.full_name || "",
        requested_by_email: currentUser?.email || "",
        manager_name: "",
        manager_email: "",
        recipients: `TO: ${supplierEmail}; CC: ${ccEmail || ""}`,
        status: "enviada",
        sent_date: now,
        notes,
        corridor: activePart.corridor || "",
        attachments: JSON.stringify(attachments),
      };

      await base44.entities.RFQ.create(rfqData);

      openRFQEmail({ ...rfqPreview, supplier_email: supplierEmail }, ccEmail);

      toast.success("Cotação enviada com sucesso ao fornecedor.");
      onClose();
    } catch (e) {
      toast.error("Falha no envio: " + (e.message || "erro desconhecido"));
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Mail className="w-5 h-5 text-blue-600" />
            Solicitar Cotação{activePart ? ` — ${activePart.name}` : ""}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Part selector (only when no pre-selected part) */}
          {!part && (
            <div className="space-y-1">
              <Label>Peça *</Label>
              <Select value={selectedPartId} onValueChange={setSelectedPartId}>
                <SelectTrigger><SelectValue placeholder="Seleccionar peça..." /></SelectTrigger>
                <SelectContent>
                  {parts.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name} ({p.code}) — Stock: {p.current_stock}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Part summary */}
          {activePart && (
            <div className="bg-slate-50 rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
              <div><p className="text-xs text-slate-400">Código</p><p className="font-medium">{activePart.code || "—"}</p></div>
              <div><p className="text-xs text-slate-400">Stock actual</p><p className="font-medium">{activePart.current_stock ?? 0}</p></div>
              <div><p className="text-xs text-slate-400">Stock mínimo</p><p className="font-medium">{activePart.min_stock ?? 0}</p></div>
              <div><p className="text-xs text-slate-400">Corredor</p><p className="font-medium">{activePart.corridor || "—"}</p></div>
            </div>
          )}

          {/* Supplier */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Fornecedor</Label>
              <Input value={supplier} onChange={e => setSupplier(e.target.value)} placeholder="Nome do fornecedor" />
            </div>
            <div className="space-y-1">
              <Label>E-mail do Fornecedor (TO) *</Label>
              <Input type="email" value={supplierEmail} onChange={e => setSupplierEmail(e.target.value)} placeholder="fornecedor@empresa.com" required />
              {!supplierEmail && (
                <p className="text-xs text-red-500 flex items-center gap-1"><AlertCircle className="w-3 h-3" />Fornecedor sem e-mail cadastrado.</p>
              )}
            </div>
          </div>

          {/* Quantity + CC */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label>Quantidade Solicitada</Label>
              <Input type="number" min={1} value={quantity} onChange={e => setQuantity(parseInt(e.target.value) || 1)} />
            </div>
            <div className="space-y-1">
              <Label>Com Cópia (CC) — Responder para</Label>
              <Input type="email" value={ccEmail} onChange={e => setCcEmail(e.target.value)} placeholder="seu.email@empresa.com" />
            </div>
          </div>

          {/* Notes */}
          <div className="space-y-1">
            <Label>Observações Adicionais</Label>
            <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} placeholder="Informações complementares..." />
          </div>

          {/* Attachments */}
          <div className="space-y-2">
            <Label>Anexos (ficha técnica, desenho, manual, fotografia, cotação anterior...)</Label>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" size="sm" disabled={uploading} onClick={() => document.getElementById("rfq-file-input")?.click()}>
                {uploading ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Paperclip className="w-3.5 h-3.5 mr-1.5" />}
                {uploading ? "A carregar..." : "Adicionar anexo"}
              </Button>
              <input id="rfq-file-input" type="file" multiple className="hidden" onChange={handleFileUpload} />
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

          {/* Email preview */}
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-3">
            <p className="text-xs font-semibold text-blue-700 mb-1">Pré-visualização do E-mail</p>
            <p className="text-sm font-medium text-slate-700 mb-2">Assunto: {subject}</p>
            <pre className="text-xs text-slate-600 whitespace-pre-wrap font-sans max-h-40 overflow-y-auto">{body}</pre>
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-2 border-t">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={handleSubmit} disabled={sending || !supplierEmail || !activePart} className="bg-blue-600 hover:bg-blue-700">
              {sending ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Send className="w-4 h-4 mr-2" />}
              Enviar Cotação
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}