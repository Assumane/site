import { useState, useEffect, useMemo } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Loader2, Save, CheckCircle, Package } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { toast } from "sonner";
import { computeItemTotal, computeGrandTotal } from "@/lib/rfqUtils";

/**
 * Registar resposta do fornecedor.
 * Permite inserir por item: preço unitário, total (auto), disponibilidade,
 * marca/fabricante proposto, garantia, observações.
 * Campos globais: prazo de entrega, condições de pagamento, validade da proposta.
 * Guarda cada preço no PriceHistory (source="cotacao") ligado à peça original,
 * sem alterar o preço de stock/custo interno da peça.
 */
export default function SupplierResponseDialog({ response, rfqItems, open, onClose, onSaved }) {
  const [responseItems, setResponseItems] = useState([]);
  const [leadTime, setLeadTime] = useState(0);
  const [paymentTerms, setPaymentTerms] = useState("");
  const [validityDays, setValidityDays] = useState(0);
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !response) return;
    // Initialize response items from RFQ items
    const existing = (() => { try { return JSON.parse(response.response_items || "[]"); } catch { return []; } })();
    const items = (rfqItems || []).map((item, i) => {
      const matched = existing.find(ri => ri.item_no === item.item_no || ri.description === item.description);
      return {
        item_no: item.item_no || i + 1,
        part_id: item.part_id || "",
        code: item.code || "",
        description: item.description,
        category: item.category || "",
        manufacturer: item.manufacturer || "",
        model: item.model || "",
        tech_spec: item.tech_spec || "",
        quantity: item.quantity,
        unit: item.unit,
        unit_price: matched?.unit_price || "",
        availability: matched?.availability || "",
        proposed_manufacturer: matched?.proposed_manufacturer || item.manufacturer || "",
        proposed_model: matched?.proposed_model || item.model || "",
        warranty: matched?.warranty || "",
        notes: matched?.notes || "",
      };
    });
    setResponseItems(items);
    setLeadTime(response.lead_time_days || 0);
    setPaymentTerms(response.payment_terms || "");
    setValidityDays(response.validity_days || 0);
    setNotes(response.notes || "");
  }, [open, response, rfqItems]);

  const grandTotal = useMemo(() => computeGrandTotal(responseItems), [responseItems]);

  const updateItem = (idx, field, value) => {
    setResponseItems(prev => prev.map((it, i) => i === idx ? { ...it, [field]: value } : it));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await base44.entities.RFQSupplierResponse.update(response.id, {
        response_items: JSON.stringify(responseItems),
        total_value: grandTotal,
        lead_time_days: parseFloat(leadTime) || 0,
        payment_terms: paymentTerms,
        validity_days: parseFloat(validityDays) || 0,
        notes,
        status: "respondida",
        response_date: new Date().toISOString(),
      });

      // Update parent RFQ status
      await base44.entities.RFQ.update(response.rfq_id, { status: "cotacao-recebida" });

      // Guardar cada preço no histórico de cotações da peça (PriceHistory, source="cotacao")
      // — sem alterar o preço de stock/custo interno da peça.
      const today = new Date().toISOString().slice(0, 10);
      const priceRecords = responseItems
        .filter(it => it.part_id && it.unit_price !== "" && parseFloat(it.unit_price) > 0)
        .map(it => ({
          part_id: it.part_id,
          part_name: it.description,
          part_code: it.code || "",
          supplier_name: response.supplier_name || "",
          supplier_email: response.supplier_email || "",
          price: parseFloat(it.unit_price) || 0,
          quantity: parseFloat(it.quantity) || 0,
          date: today,
          source: "cotacao",
          rfq_id: response.rfq_id,
          rfq_number: response.rfq_number,
          rfq_response_id: response.id,
          lead_time_days: parseFloat(leadTime) || 0,
          availability: it.availability || "",
          proposed_manufacturer: it.proposed_manufacturer || "",
          proposed_model: it.proposed_model || "",
          warranty: it.warranty || "",
          payment_terms: paymentTerms || "",
          validity_days: parseFloat(validityDays) || 0,
          notes: it.notes || "",
        }));

      if (priceRecords.length > 0) {
        try {
          await base44.entities.PriceHistory.bulkCreate(priceRecords);
        } catch (e) {
          console.warn("Aviso: falha ao guardar histórico de preços:", e);
          toast.warning("Resposta registada, mas algumas entradas do histórico de preços falharam.");
        }
      }

      toast.success("Resposta do fornecedor registada e preços guardados no histórico.");
      onSaved?.();
    } catch (e) {
      toast.error("Erro ao guardar: " + (e.message || "erro"));
    } finally {
      setSaving(false);
    }
  };

  if (!response) return null;

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[94vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <CheckCircle className="w-5 h-5 text-emerald-600" />
            Registar Resposta — {response.supplier_name}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          {/* Supplier info */}
          <div className="bg-slate-50 rounded-xl p-3 text-sm">
            <p><span className="text-slate-400">Fornecedor: </span><span className="font-medium">{response.supplier_name}</span></p>
            <p><span className="text-slate-400">E-mail: </span>{response.supplier_email}</p>
            <p><span className="text-slate-400">Cotação: </span><span className="font-mono">{response.rfq_number}</span></p>
          </div>

          {/* Response items */}
          <div className="space-y-2">
            <Label className="text-base font-semibold">Preços e Condições por Item</Label>
            <div className="space-y-3">
              {responseItems.map((item, idx) => {
                const itemTotal = computeItemTotal(item);
                return (
                  <div key={idx} className="border border-slate-200 rounded-xl p-3 bg-slate-50/50 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <Package className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-medium text-slate-700">#{item.item_no} — {item.description}</span>
                            {item.code && <Badge variant="outline" className="font-mono text-xs">{item.code}</Badge>}
                          </div>
                          <p className="text-xs text-slate-500">Qtd: {item.quantity} {item.unit}</p>
                        </div>
                      </div>
                      <div className="bg-blue-50 rounded-lg px-3 py-1.5 text-right flex-shrink-0">
                        <p className="text-[10px] text-blue-600">Total do Item</p>
                        <p className="text-sm font-bold text-blue-700">
                          {new Intl.NumberFormat("pt-PT", { minimumFractionDigits: 2 }).format(itemTotal)} MZN
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      <div className="space-y-0.5">
                        <label className="text-xs text-slate-500">Preço Unitário (MZN) *</label>
                        <Input type="number" min="0" step="any" value={item.unit_price}
                          onChange={e => updateItem(idx, "unit_price", e.target.value)} placeholder="0.00" />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-xs text-slate-500">Disponibilidade</label>
                        <Input value={item.availability} onChange={e => updateItem(idx, "availability", e.target.value)} placeholder="Ex: Em stock / 3 semanas" />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-xs text-slate-500">Marca/Fabricante proposto</label>
                        <Input value={item.proposed_manufacturer} onChange={e => updateItem(idx, "proposed_manufacturer", e.target.value)} placeholder="Fabricante" />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-xs text-slate-500">Modelo/Referência proposto</label>
                        <Input value={item.proposed_model} onChange={e => updateItem(idx, "proposed_model", e.target.value)} placeholder="Modelo" />
                      </div>
                      <div className="space-y-0.5">
                        <label className="text-xs text-slate-500">Garantia</label>
                        <Input value={item.warranty} onChange={e => updateItem(idx, "warranty", e.target.value)} placeholder="Ex: 12 meses" />
                      </div>
                      <div className="space-y-0.5 sm:col-span-2 lg:col-span-1">
                        <label className="text-xs text-slate-500">Observação do item</label>
                        <Input value={item.notes} onChange={e => updateItem(idx, "notes", e.target.value)} placeholder="Observação" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Grand total */}
            <div className="flex justify-end">
              <div className="bg-blue-600 text-white rounded-xl px-5 py-3 flex items-center gap-3">
                <span className="text-sm font-medium opacity-90">Total da Proposta:</span>
                <span className="text-xl font-bold">
                  {new Intl.NumberFormat("pt-PT", { style: "currency", currency: "MZN" }).format(grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Global conditions */}
          <div className="border-t pt-3 space-y-3">
            <Label className="text-base font-semibold">Condições Gerais da Proposta</Label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label>Prazo de Entrega (dias)</Label>
                <Input type="number" min="0" value={leadTime} onChange={e => setLeadTime(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Validade da Proposta (dias)</Label>
                <Input type="number" min="0" value={validityDays} onChange={e => setValidityDays(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Condições de Pagamento</Label>
                <Input value={paymentTerms} onChange={e => setPaymentTerms(e.target.value)} placeholder="Ex: 30 dias" />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Observações Gerais do Fornecedor</Label>
              <Textarea value={notes} onChange={e => setNotes(e.target.value)} rows={2} />
            </div>
          </div>

          {/* Info about price history */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-xs text-emerald-700">
            Os preços informados serão guardados no histórico de cotações de cada peça, permitindo consultar
            preços anteriormente fornecidos — sem alterar o preço de stock/custo interno.
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-2 pt-2 border-t">
            <Button variant="outline" onClick={onClose}>Cancelar</Button>
            <Button onClick={handleSave} disabled={saving} className="bg-emerald-600 hover:bg-emerald-700">
              {saving ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
              Registar Resposta
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}