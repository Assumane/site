import { useState, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Send, Paperclip, Mail, Plus, CheckCircle, XCircle, Trophy,
  FileDown, Clock, AlertCircle, Loader2, Trash2
} from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import {
  RFQ_STATUS_CONFIG, RFQ_TYPE_CONFIG, computeItemTotal, computeGrandTotal,
  addAuditEntry, sendQuotationToSupplier,
} from "@/lib/rfqUtils";
import { downloadQuotationPDF, uploadQuotationPDF } from "@/lib/rfqPdf";
import SupplierResponseDialog from "@/components/rfq/SupplierResponseDialog";

export default function RFQDetailDialog({ rfq, open, onClose, onStatusChange, onUpdated, currentUser }) {
  const queryClient = useQueryClient();
  const [newSupplier, setNewSupplier] = useState({ name: "", email: "" });
  const [sending, setSending] = useState(false);
  const [responseDialog, setResponseDialog] = useState(null);
  const [approvalLoading, setApprovalLoading] = useState(null);

  const items = useMemo(() => {
    try { return JSON.parse(rfq?.items || "[]"); } catch { return []; }
  }, [rfq]);

  const suppliersList = useMemo(() => {
    try { return JSON.parse(rfq?.supplier_list || "[]"); } catch { return []; }
  }, [rfq]);

  const auditHistory = useMemo(() => {
    try { return JSON.parse(rfq?.audit_history || "[]"); } catch { return []; }
  }, [rfq]);

  const attachments = useMemo(() => {
    try { return JSON.parse(rfq?.attachments || "[]"); } catch { return []; }
  }, [rfq]);

  // Fetch supplier responses
  const { data: responses = [], isLoading: responsesLoading } = useQuery({
    queryKey: ["rfqSupplierResponses", rfq?.id],
    queryFn: async () => {
      const page = await base44.entities.RFQSupplierResponse.filter({ rfq_id: rfq.id }, { sort: "-created_date", limit: 100 });
      return page.items || page;
    },
    enabled: !!rfq?.id,
  });

  if (!rfq) return null;
  const statusCfg = RFQ_STATUS_CONFIG[rfq.status] || {};
  const typeCfg = RFQ_TYPE_CONFIG[rfq.type] || {};
  const grandTotal = computeGrandTotal(items);

  // ── Send to new supplier ──
  const handleSendToNewSupplier = async () => {
    if (!newSupplier.email || !newSupplier.email.trim()) {
      toast.error("Indique o e-mail do fornecedor.");
      return;
    }
    setSending(true);
    try {
      const pdfFileUrl = await uploadQuotationPDF({ ...rfq, items, rfq_number: rfq.rfq_number });
      const result = await sendQuotationToSupplier({ ...rfq, items }, newSupplier, pdfFileUrl);
      if (result.success) {
        toast.success(`Cotação enviada para ${newSupplier.email}.`);
        setNewSupplier({ name: "", email: "" });
        queryClient.invalidateQueries({ queryKey: ["rfqSupplierResponses", rfq.id] });
        queryClient.invalidateQueries({ queryKey: ["rfqs"] });
        onUpdated?.();
      } else {
        toast.error("Falha no envio: " + result.error);
      }
    } catch (e) {
      toast.error("Erro: " + (e.message || "erro"));
    } finally {
      setSending(false);
    }
  };

  // ── Re-send to existing supplier ──
  const handleResend = async (response) => {
    setSending(true);
    try {
      const pdfFileUrl = await uploadQuotationPDF({ ...rfq, items, rfq_number: rfq.rfq_number });
      const result = await sendQuotationToSupplier(
        { ...rfq, items },
        { name: response.supplier_name, email: response.supplier_email },
        pdfFileUrl
      );
      if (result.success) toast.success(`Cotação reenviada para ${response.supplier_email}.`);
      else toast.error("Falha: " + result.error);
      queryClient.invalidateQueries({ queryKey: ["rfqSupplierResponses", rfq.id] });
    } catch (e) {
      toast.error("Erro: " + (e.message || "erro"));
    } finally {
      setSending(false);
    }
  };

  // ── Approve supplier ──
  const handleApprove = async (response) => {
    setApprovalLoading(response.id);
    try {
      // Un-approve all others
      const others = responses.filter(r => r.id !== response.id && r.is_approved);
      for (const o of others) {
        await base44.entities.RFQSupplierResponse.update(o.id, { is_approved: false, status: "rejeitada" });
      }
      // Approve selected
      await base44.entities.RFQSupplierResponse.update(response.id, {
        is_approved: true,
        status: "aprovada",
        approved_at: new Date().toISOString(),
        approved_by: currentUser?.full_name || "",
      });
      // Update RFQ status
      await base44.entities.RFQ.update(rfq.id, { status: "aprovada" });
      // Audit
      const newAudit = addAuditEntry(auditHistory, "approved", currentUser?.full_name, `Fornecedor aprovado: ${response.supplier_name}`);
      await base44.entities.RFQ.update(rfq.id, { audit_history: JSON.stringify(newAudit) });

      toast.success(`Proposta de ${response.supplier_name} aprovada.`);
      queryClient.invalidateQueries({ queryKey: ["rfqSupplierResponses", rfq.id] });
      queryClient.invalidateQueries({ queryKey: ["rfqs"] });
      onUpdated?.();
    } catch (e) {
      toast.error("Erro ao aprovar: " + (e.message || "erro"));
    } finally {
      setApprovalLoading(null);
    }
  };

  const handleDownloadPDF = () => {
    downloadQuotationPDF({ ...rfq, items });
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[94vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 flex-wrap text-base">
            <Mail className="w-5 h-5 text-blue-600" />
            <span className="font-mono">{rfq.rfq_number}</span>
            <Badge className={cn("text-xs", typeCfg.color)}>{typeCfg.label}</Badge>
            <Badge className={cn("text-xs", statusCfg.color)}>{statusCfg.label}</Badge>
          </DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="items" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="items">Itens</TabsTrigger>
            <TabsTrigger value="suppliers">Fornecedores</TabsTrigger>
            <TabsTrigger value="comparison">Comparação</TabsTrigger>
          </TabsList>

          {/* ── Tab: Items ── */}
          <TabsContent value="items" className="space-y-4 mt-4">
            {/* Metadata */}
            <div className="grid grid-cols-2 gap-2 text-sm">
              {rfq.title && <div className="col-span-2"><span className="text-slate-400">Título: </span><span className="font-medium">{rfq.title}</span></div>}
              <div><span className="text-slate-400">Fornecedor: </span><span className="font-medium">{rfq.supplier || "—"}</span></div>
              <div><span className="text-slate-400">Departamento: </span><span className="font-medium">{rfq.department || "—"}</span></div>
              <div><span className="text-slate-400">Responsável: </span><span className="font-medium">{rfq.requested_by_name || "—"}</span></div>
              <div><span className="text-slate-400">Prazo: </span><span className="font-medium">{rfq.deadline || "—"}</span></div>
              <div><span className="text-slate-400">Data envio: </span><span className="font-medium">{rfq.sent_date ? new Date(rfq.sent_date).toLocaleString("pt-PT") : "—"}</span></div>
            </div>

            {/* Items table */}
            {items.length > 0 ? (
              <div className="overflow-x-auto rounded-lg border border-slate-200">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600">
                      <th className="text-left p-2">Nº</th>
                      <th className="text-left p-2">Código</th>
                      <th className="text-left p-2">Descrição</th>
                      <th className="text-left p-2 hidden sm:table-cell">Especificação</th>
                      <th className="text-right p-2">Qtd</th>
                      <th className="text-left p-2">Un</th>
                      <th className="text-right p-2">Preço Unit.</th>
                      <th className="text-right p-2">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, i) => {
                      const priceEmpty = item.unit_price === "" || item.unit_price === null || item.unit_price === undefined;
                      return (
                        <tr key={i} className="border-t border-slate-100">
                          <td className="p-2">{item.item_no || i + 1}</td>
                          <td className="p-2 font-mono text-xs">{item.code || "—"}</td>
                          <td className="p-2">{item.description}</td>
                          <td className="p-2 text-xs text-slate-500 hidden sm:table-cell">{item.tech_spec || "—"}</td>
                          <td className="p-2 text-right">{item.quantity}</td>
                          <td className="p-2">{item.unit}</td>
                          <td className={cn("p-2 text-right", priceEmpty && "italic text-slate-400")}>
                            {priceEmpty ? "A preencher" : new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(item.unit_price)}
                          </td>
                          <td className={cn("p-2 text-right font-semibold", priceEmpty && "italic text-slate-400")}>
                            {priceEmpty ? "A preencher" : new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(computeItemTotal(item))}
                          </td>
                        </tr>
                      );
                    })}
                    <tr className="bg-blue-50">
                      <td colSpan={7} className="p-2 text-right font-bold text-blue-700">Total Geral:</td>
                      <td className="p-2 text-right font-bold text-blue-700">
                        {items.some(it => it.unit_price !== "" && it.unit_price != null)
                          ? new Intl.NumberFormat("pt-PT", { style: "currency", currency: "MZN" }).format(grandTotal)
                          : <span className="italic">A preencher</span>}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-sm text-slate-400 text-center py-4">Cotação legacy (item único): {rfq.part_name}</p>
            )}

            {/* Notes */}
            {rfq.notes && (
              <div className="bg-amber-50 rounded-lg p-3">
                <p className="text-xs text-amber-600 mb-1">Observações</p>
                <p className="text-sm text-slate-700">{rfq.notes}</p>
              </div>
            )}

            {/* Attachments */}
            {attachments.length > 0 && (
              <div>
                <p className="text-xs text-slate-400 mb-1.5">Anexos</p>
                <div className="space-y-1">
                  {attachments.map((att, idx) => (
                    <a key={idx} href={att.file_url} target="_blank" rel="noreferrer"
                      className="flex items-center gap-2 text-sm text-blue-600 hover:underline bg-slate-50 rounded-lg px-3 py-1.5">
                      <Paperclip className="w-3 h-3" />{att.name}
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Audit history */}
            {auditHistory.length > 0 && (
              <div>
                <p className="text-xs text-slate-400 mb-1.5">Histórico / Auditoria</p>
                <div className="space-y-1 max-h-32 overflow-y-auto">
                  {auditHistory.slice().reverse().map((entry, i) => (
                    <div key={i} className="text-xs text-slate-500 flex gap-2">
                      <span className="text-slate-400">{new Date(entry.timestamp).toLocaleString("pt-PT")}</span>
                      <span className="font-medium">{entry.action}</span>
                      <span>{entry.details}</span>
                      <span className="text-slate-400">— {entry.user}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap gap-2 pt-2 border-t">
              <Button size="sm" variant="outline" onClick={handleDownloadPDF}>
                <FileDown className="w-3.5 h-3.5 mr-1.5" />Descarregar PDF
              </Button>
              {rfq.status === "rascunho" && (
                <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => onStatusChange(rfq.id, "enviada")}>
                  <Send className="w-3.5 h-3.5 mr-1.5" />Marcar como Enviada
                </Button>
              )}
              {rfq.status === "enviada" && (
                <Button size="sm" variant="outline" className="text-emerald-700 border-emerald-200 hover:bg-emerald-50"
                  onClick={() => onStatusChange(rfq.id, "cotacao-recebida")}>
                  <CheckCircle className="w-3.5 h-3.5 mr-1.5" />Marcar Recebida
                </Button>
              )}
              {(rfq.status === "enviada" || rfq.status === "cotacao-recebida") && (
                <Button size="sm" variant="outline" className="text-purple-700 border-purple-200 hover:bg-purple-50"
                  onClick={() => onStatusChange(rfq.id, "encerrada")}>
                  Encerrar
                </Button>
              )}
              {rfq.status !== "encerrada" && rfq.status !== "cancelada" && (
                <Button size="sm" variant="outline" className="text-red-600 border-red-200 hover:bg-red-50"
                  onClick={() => onStatusChange(rfq.id, "cancelada")}>
                  <XCircle className="w-3.5 h-3.5 mr-1.5" />Cancelar
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={onClose} className="ml-auto">Fechar</Button>
            </div>
          </TabsContent>

          {/* ── Tab: Suppliers ── */}
          <TabsContent value="suppliers" className="space-y-4 mt-4">
            {/* Add new supplier + send */}
            {rfq.status !== "encerrada" && rfq.status !== "cancelada" && (
              <div className="bg-slate-50 rounded-xl p-3 space-y-2">
                <p className="text-sm font-medium text-slate-600">Enviar a novo fornecedor:</p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input value={newSupplier.name} onChange={e => setNewSupplier(s => ({ ...s, name: e.target.value }))} placeholder="Nome do fornecedor" className="flex-1" />
                  <Input type="email" value={newSupplier.email} onChange={e => setNewSupplier(s => ({ ...s, email: e.target.value }))} placeholder="email@fornecedor.com" className="flex-1" />
                  <Button size="sm" className="bg-blue-600 hover:bg-blue-700" disabled={sending} onClick={handleSendToNewSupplier}>
                    {sending ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                    Enviar
                  </Button>
                </div>
              </div>
            )}

            {/* Supplier responses list */}
            {responsesLoading ? (
              <div className="flex justify-center py-8"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>
            ) : responses.length === 0 ? (
              <div className="text-center py-8">
                <Mail className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                <p className="text-sm text-slate-400">Nenhum fornecedor contactado ainda.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {responses.map(resp => {
                  const respItems = (() => { try { return JSON.parse(resp.response_items || "[]"); } catch { return []; } })();
                  return (
                    <div key={resp.id} className={cn(
                      "border rounded-xl p-3 space-y-2",
                      resp.is_approved ? "border-green-300 bg-green-50" : "border-slate-200 bg-white"
                    )}>
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div>
                          <p className="font-medium text-slate-800">{resp.supplier_name || "—"}</p>
                          <p className="text-xs text-slate-500">{resp.supplier_email}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {resp.is_approved && <Badge className="bg-green-100 text-green-700"><Trophy className="w-3 h-3 mr-1" />Aprovado</Badge>}
                          <Badge className={cn("text-xs",
                            resp.status === "enviada" ? "bg-blue-100 text-blue-700" :
                            resp.status === "respondida" ? "bg-amber-100 text-amber-700" :
                            resp.status === "aprovada" ? "bg-green-100 text-green-700" :
                            resp.status === "recusada" ? "bg-red-100 text-red-700" :
                            resp.status === "falhou_envio" ? "bg-red-100 text-red-700" :
                            resp.status === "pendente" ? "bg-slate-100 text-slate-600" :
                            "bg-slate-100 text-slate-600"
                          )}>{resp.status === "falhou_envio" ? "envio falhou" : resp.status}</Badge>
                        </div>
                      </div>
                      <div className="text-xs text-slate-500 flex gap-4 flex-wrap">
                        <span>Enviado: {resp.sent_date ? new Date(resp.sent_date).toLocaleDateString("pt-PT") : "—"}</span>
                        {resp.last_attempt_date && <span>Última tentativa: {new Date(resp.last_attempt_date).toLocaleString("pt-PT")}</span>}
                        {resp.response_date && <span>Resposta: {new Date(resp.response_date).toLocaleDateString("pt-PT")}</span>}
                        {resp.total_value > 0 && <span className="font-semibold text-slate-700">Total: {new Intl.NumberFormat("pt-PT", { style: "currency", currency: "MZN" }).format(resp.total_value)}</span>}
                        {resp.lead_time_days > 0 && <span>Entrega: {resp.lead_time_days} dias</span>}
                      </div>
                      {resp.last_error && resp.status === "falhou_envio" && (
                        <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700">
                          <AlertCircle className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
                          <p>{resp.last_error}</p>
                        </div>
                      )}
                      <div className="flex gap-2 flex-wrap">
                        {resp.status === "enviada" && (
                          <Button size="sm" variant="outline" onClick={() => setResponseDialog({ ...resp, rfqItems: items })}>
                            <Plus className="w-3.5 h-3.5 mr-1" />Registar Resposta
                          </Button>
                        )}
                        {resp.status === "respondida" && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => setResponseDialog({ ...resp, rfqItems: items })}>
                              Editar Resposta
                            </Button>
                            <Button size="sm" variant="default" className="bg-green-600 hover:bg-green-700"
                              disabled={approvalLoading === resp.id} onClick={() => handleApprove(resp)}>
                              {approvalLoading === resp.id ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <Trophy className="w-3.5 h-3.5 mr-1" />}
                              Aprovar
                            </Button>
                          </>
                        )}
                        <Button size="sm" variant="ghost" onClick={() => handleResend(resp)} disabled={sending}>
                          <Send className="w-3.5 h-3.5 mr-1" />Reenviar
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>

          {/* ── Tab: Comparison ── */}
          <TabsContent value="comparison" className="space-y-4 mt-4">
            <PriceComparison responses={responses} items={items} onApprove={handleApprove} approvalLoading={approvalLoading} />
          </TabsContent>
        </Tabs>

        {/* Supplier response dialog */}
        {responseDialog && (
          <SupplierResponseDialog
            response={responseDialog}
            rfqItems={items}
            open={!!responseDialog}
            onClose={() => setResponseDialog(null)}
            onSaved={() => {
              setResponseDialog(null);
              queryClient.invalidateQueries({ queryKey: ["rfqSupplierResponses", rfq.id] });
              queryClient.invalidateQueries({ queryKey: ["rfqs"] });
              onUpdated?.();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Price Comparison ──
function PriceComparison({ responses, items, onApprove, approvalLoading }) {
  const responded = responses.filter(r => r.status === "respondida" || r.status === "aprovada");

  if (responded.length === 0) {
    return (
      <div className="text-center py-8">
        <AlertCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
        <p className="text-sm text-slate-400">Nenhuma resposta recebida ainda para comparar.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-slate-200">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-slate-100 text-slate-600">
            <th className="text-left p-2">Item</th>
            <th className="text-left p-2">Descrição</th>
            <th className="text-right p-2">Qtd</th>
            {responded.map(r => (
              <th key={r.id} className="text-right p-2">
                {r.supplier_name}
                {r.is_approved && <Trophy className="w-3 h-3 inline ml-1 text-green-600" />}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((item, i) => {
            const itemPrices = responded.map(r => {
              const respItems = (() => { try { return JSON.parse(r.response_items || "[]"); } catch { return []; } })();
              const matched = respItems.find(ri => ri.item_no === item.item_no || ri.description === item.description);
              return matched ? matched.unit_price : null;
            });
            const validPrices = itemPrices.filter(p => p !== null && p !== undefined);
            const minPrice = validPrices.length > 0 ? Math.min(...validPrices) : null;

            return (
              <tr key={i} className="border-t border-slate-100">
                <td className="p-2">{item.item_no || i + 1}</td>
                <td className="p-2">{item.description}</td>
                <td className="p-2 text-right">{item.quantity}</td>
                {itemPrices.map((price, j) => (
                  <td key={j} className={cn("p-2 text-right", price !== null && price === minPrice && "bg-green-50 font-bold text-green-700")}>
                    {price !== null ? new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(price) : "—"}
                  </td>
                ))}
              </tr>
            );
          })}
          {/* Total row */}
          <tr className="bg-blue-50 border-t-2 border-blue-200">
            <td colSpan={3} className="p-2 text-right font-bold text-blue-700">Total Geral:</td>
            {responded.map(r => (
              <td key={r.id} className={cn("p-2 text-right font-bold", r.is_approved ? "text-green-700" : "text-blue-700")}>
                {r.total_value > 0 ? new Intl.NumberFormat("pt-PT", { style: "currency", currency: "MZN" }).format(r.total_value) : "—"}
              </td>
            ))}
          </tr>
          {/* Action row */}
          <tr>
            <td colSpan={3} className="p-2"></td>
            {responded.map(r => (
              <td key={r.id} className="p-2 text-center">
                {r.status === "respondida" && !r.is_approved && (
                  <Button size="sm" variant="outline" className="bg-green-50 border-green-200 text-green-700 hover:bg-green-100"
                    disabled={approvalLoading === r.id} onClick={() => onApprove(r)}>
                    {approvalLoading === r.id ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trophy className="w-3 h-3 mr-1" />}
                    Aprovar
                  </Button>
                )}
                {r.is_approved && <Badge className="bg-green-100 text-green-700"><Trophy className="w-3 h-3 mr-1" />Selecionado</Badge>}
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  );
}