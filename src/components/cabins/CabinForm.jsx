import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2 } from "lucide-react";

const DEFAULT = {
  code: "", name: "", terminal: "", location: "", type: "fiscal",
  responsible_name: "", status: "operacional", criticality: "media", corridor: "",
  install_date: "", description: "", notes: "", external_qr_code: ""
};

export default function CabinForm({ cabin, open, onClose, onSubmit, isLoading }) {
  const [form, setForm] = useState(DEFAULT);

  useEffect(() => {
    setForm(cabin ? { ...DEFAULT, ...cabin } : DEFAULT);
  }, [cabin, open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit(form);
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{cabin ? "Editar Cabine" : "Nova Cabine"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
          <div>
            <Label>Código / ID *</Label>
            <Input value={form.code} onChange={e => setForm({ ...form, code: e.target.value, qr_code: form.qr_code || e.target.value })} placeholder="Ex: CAB-NAC-0001" required />
          </div>
          <div>
            <Label>QR Code SIGMA (auto-gerado)</Label>
            <Input value={form.qr_code || form.code || ""} onChange={e => setForm({ ...form, qr_code: e.target.value })} placeholder="Gerado automaticamente" />
          </div>
          <div>
            <Label>QR Code Externo (opcional)</Label>
            <Input value={form.external_qr_code || ""} onChange={e => setForm({ ...form, external_qr_code: e.target.value })} placeholder="QR físico já existente" />
          </div>
          <div>
            <Label>Nome / Designação *</Label>
            <Input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="Ex: Cabine Norte 1" required />
          </div>
          <div>
            <Label>Terminal / Site</Label>
            <Input value={form.terminal} onChange={e => setForm({ ...form, terminal: e.target.value })} placeholder="Ex: Posto Fronteira" />
          </div>
          <div>
            <Label>Localização</Label>
            <Input value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} placeholder="Ex: Maputo" />
          </div>
          <div>
            <Label>Tipo</Label>
            <Select value={form.type} onValueChange={v => setForm({ ...form, type: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="fiscal">Fiscal</SelectItem>
                <SelectItem value="aduaneira">Aduaneira</SelectItem>
                <SelectItem value="carregamento">Carregamento</SelectItem>
                <SelectItem value="descarga">Descarga</SelectItem>
                <SelectItem value="pedaggio">Pedágio</SelectItem>
                <SelectItem value="outra">Outra</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Corredor</Label>
            <Select value={form.corridor} onValueChange={v => setForm({ ...form, corridor: v })}>
              <SelectTrigger><SelectValue placeholder="Seleccionar" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Norte">Norte</SelectItem>
                <SelectItem value="Centro">Centro</SelectItem>
                <SelectItem value="Sul">Sul</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Responsável</Label>
            <Input value={form.responsible_name} onChange={e => setForm({ ...form, responsible_name: e.target.value })} placeholder="Nome do responsável" />
          </div>
          <div>
            <Label>Estado</Label>
            <Select value={form.status} onValueChange={v => setForm({ ...form, status: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="operacional">Operacional</SelectItem>
                <SelectItem value="em_manutencao">Em Manutenção</SelectItem>
                <SelectItem value="parcialmente_operacional">Parcialmente Operacional</SelectItem>
                <SelectItem value="inoperacional">Inoperacional</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Criticidade</Label>
            <Select value={form.criticality} onValueChange={v => setForm({ ...form, criticality: v })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="baixa">Baixa</SelectItem>
                <SelectItem value="media">Média</SelectItem>
                <SelectItem value="alta">Alta</SelectItem>
                <SelectItem value="critica">Crítica</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Data de Instalação</Label>
            <Input type="date" value={form.install_date} onChange={e => setForm({ ...form, install_date: e.target.value })} />
          </div>
          <div>
            <Label>Próxima Manutenção</Label>
            <Input type="date" value={form.next_maintenance} onChange={e => setForm({ ...form, next_maintenance: e.target.value })} />
          </div>
          <div className="col-span-2">
            <Label>Descrição</Label>
            <Textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={2} placeholder="Descrição da cabine..." />
          </div>
          <div className="col-span-2">
            <Label>Observações</Label>
            <Textarea value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} rows={2} />
          </div>
          <div className="col-span-2 flex justify-end gap-3 pt-3 border-t">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" disabled={isLoading || !form.name || !form.code} className="bg-blue-600 hover:bg-blue-700">
              {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {cabin ? "Guardar" : "Cadastrar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}