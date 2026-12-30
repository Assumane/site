import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, Loader2, Calculator, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const N = ({ label, value, onChange, id, readOnly, highlight }) => (
  <div className="space-y-1.5">
    <Label htmlFor={id} className={cn("text-xs", readOnly && "text-emerald-700 font-semibold")}>{label}</Label>
    <Input
      id={id}
      type="number"
      min="0"
      value={value}
      onChange={e => !readOnly && onChange(parseInt(e.target.value) || 0)}
      readOnly={readOnly}
      className={cn(
        "h-9 text-sm",
        readOnly && "bg-emerald-50 border-emerald-200 text-emerald-800 font-bold cursor-default",
        highlight && "ring-2 ring-blue-300"
      )}
    />
  </div>
);

const EMPTY = {
  date: new Date().toISOString().split('T')[0],
  location: "Norte",
  stock_anterior_granel: 0, stock_anterior_contentor: 0, stock_anterior_combustivel: 0,
  entrada_granel: 0, entrada_contentor: 0, entrada_combustivel: 0,
  entrada_handhelds: 0, entrada_redes_nuctech: 0, entrada_pontas_moveis: 0, entrada_pontas_carregamento: 0,
  reparado_granel: 0, reparado_contentor: 0, reparado_combustivel: 0,
  reparado_handhelds: 0, reparado_redes_nt: 0, reparado_pontas_moveis: 0, reparado_pontas_fixas: 0, reparado_pontas_carregamento: 0,
  saida_granel: 0, saida_contentor: 0, saida_combustivel: 0,
  saida_handhelds: 0, saida_redes_nt: 0, saida_redes_jt: 0, saida_pontas_moveis: 0, saida_pontas_carregamento: 0,
  reparado_sala_granel_nt: 0, reparado_sala_contentor_nt: 0, reparado_sala_combustivel_nt: 0, reparado_sala_combustivel_bons: 0,
  backlog_combustivel: 0, backlog_contentor: 0, backlog_granel: 0,
  combustivel_jt: 0, discricao_varias: "",
  handhelds_count: 0, handhelds_falta_lcd: 0, redes_nt_count: 0, redes_nt_danificadas: 0,
  firmware_granel: 0, firmware_contentor: 0, firmware_combustivel: 0,
  aspectos_positivos: "", aspectos_negativos: "",
};

export default function DailyReportForm({ initialData, onSubmit, onCancel, isLoading, allReports = [] }) {
  const [fd, setFd] = useState({ ...EMPTY, ...initialData });

  useEffect(() => {
    setFd({ ...EMPTY, ...initialData });
  }, [initialData]);

  const set = (k, v) => setFd(p => ({ ...p, [k]: v }));

  // Auto-fill stock anterior from last report of same corridor
  useEffect(() => {
    if (initialData?.id) return; // editing, don't auto-fill
    const sameLocation = allReports
      .filter(r => r.location === fd.location && r.date < fd.date)
      .sort((a, b) => b.date.localeCompare(a.date));
    const prev = sameLocation[0];
    if (prev) {
      setFd(p => ({
        ...p,
        stock_anterior_granel: prev.stock_concertar_granel || 0,
        stock_anterior_contentor: prev.stock_concertar_contentor || 0,
        stock_anterior_combustivel: prev.stock_concertar_combustivel || 0,
      }));
    }
  }, [fd.location, fd.date, allReports]);

  // Auto-calculate stock: anterior + entrada - saida
  const stockGranel = Math.max(0, (fd.stock_anterior_granel||0) + (fd.entrada_granel||0) - (fd.saida_granel||0));
  const stockContentor = Math.max(0, (fd.stock_anterior_contentor||0) + (fd.entrada_contentor||0) - (fd.saida_contentor||0));
  const stockCombustivel = Math.max(0, (fd.stock_anterior_combustivel||0) + (fd.entrada_combustivel||0) - (fd.saida_combustivel||0));
  const totalStock = stockGranel + stockContentor + stockCombustivel;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({
      ...fd,
      stock_concertar_granel: stockGranel,
      stock_concertar_contentor: stockContentor,
      stock_concertar_combustivel: stockCombustivel,
    });
  };

  const Section = ({ title, children, accent }) => (
    <div className="space-y-3">
      <h3 className={cn("text-sm font-bold uppercase tracking-wider border-b pb-2", accent || "text-slate-700 border-slate-200")}>
        {title}
      </h3>
      {children}
    </div>
  );

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      {/* Header */}
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Data do Relatório</Label>
          <Popover>
            <PopoverTrigger asChild>
              <Button variant="outline" className="w-full justify-start text-left font-normal h-9 text-sm">
                <CalendarIcon className="mr-2 h-4 w-4 text-slate-400" />
                {fd.date ? format(new Date(fd.date), "dd 'de' MMMM yyyy", { locale: ptBR }) : "Selecione"}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0">
              <Calendar
                mode="single"
                selected={fd.date ? new Date(fd.date) : undefined}
                onSelect={d => set('date', d?.toISOString().split('T')[0])}
                locale={ptBR}
              />
            </PopoverContent>
          </Popover>
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Região / Corredor</Label>
          <Select value={fd.location} onValueChange={v => set('location', v)}>
            <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="Norte">Norte</SelectItem>
              <SelectItem value="Centro">Centro</SelectItem>
              <SelectItem value="Sul">Sul</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Stock Anterior (manual or auto-filled) */}
      <Section title="Stock Anterior (início do dia)" accent="text-blue-700 border-blue-200">
        <div className="bg-blue-50 border border-blue-100 rounded-xl p-3 flex items-start gap-2 text-xs text-blue-700 mb-3">
          <Info className="w-3.5 h-3.5 flex-shrink-0 mt-0.5" />
          Preenchido automaticamente com o stock calculado do relatório anterior do mesmo corredor. Pode ajustar manualmente se necessário.
        </div>
        <div className="grid grid-cols-3 gap-4">
          <N label="Granel" value={fd.stock_anterior_granel} onChange={v => set('stock_anterior_granel', v)} id="sa_granel" />
          <N label="Contentor" value={fd.stock_anterior_contentor} onChange={v => set('stock_anterior_contentor', v)} id="sa_contentor" />
          <N label="Combustível" value={fd.stock_anterior_combustivel} onChange={v => set('stock_anterior_combustivel', v)} id="sa_combustivel" />
        </div>
      </Section>

      {/* Entrada */}
      <Section title="Entrada de Material">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <N label="Granel" value={fd.entrada_granel} onChange={v => set('entrada_granel', v)} id="e_granel" highlight />
          <N label="Contentor" value={fd.entrada_contentor} onChange={v => set('entrada_contentor', v)} id="e_contentor" highlight />
          <N label="Combustível" value={fd.entrada_combustivel} onChange={v => set('entrada_combustivel', v)} id="e_combustivel" highlight />
          <N label="Handhelds" value={fd.entrada_handhelds} onChange={v => set('entrada_handhelds', v)} id="e_handhelds" />
          <N label="Redes Nuctech" value={fd.entrada_redes_nuctech} onChange={v => set('entrada_redes_nuctech', v)} id="e_redes" />
          <N label="Pontas Móveis" value={fd.entrada_pontas_moveis} onChange={v => set('entrada_pontas_moveis', v)} id="e_pm" />
          <N label="Pontas Carregamento" value={fd.entrada_pontas_carregamento} onChange={v => set('entrada_pontas_carregamento', v)} id="e_pc" />
        </div>
      </Section>

      {/* Material Reparado */}
      <Section title="Material Reparado">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <N label="Granel" value={fd.reparado_granel} onChange={v => set('reparado_granel', v)} id="r_granel" />
          <N label="Contentor" value={fd.reparado_contentor} onChange={v => set('reparado_contentor', v)} id="r_contentor" />
          <N label="Combustível" value={fd.reparado_combustivel} onChange={v => set('reparado_combustivel', v)} id="r_combustivel" />
          <N label="Handhelds" value={fd.reparado_handhelds} onChange={v => set('reparado_handhelds', v)} id="r_handhelds" />
          <N label="Redes NT" value={fd.reparado_redes_nt} onChange={v => set('reparado_redes_nt', v)} id="r_redes" />
          <N label="Pontas Móveis" value={fd.reparado_pontas_moveis} onChange={v => set('reparado_pontas_moveis', v)} id="r_pm" />
          <N label="Pontas Fixas" value={fd.reparado_pontas_fixas} onChange={v => set('reparado_pontas_fixas', v)} id="r_pf" />
          <N label="Pontas Carregamento" value={fd.reparado_pontas_carregamento} onChange={v => set('reparado_pontas_carregamento', v)} id="r_pc" />
        </div>
      </Section>

      {/* Saída */}
      <Section title="Testagem e Saída" accent="text-purple-700 border-purple-200">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <N label="Granel" value={fd.saida_granel} onChange={v => set('saida_granel', v)} id="s_granel" highlight />
          <N label="Contentor" value={fd.saida_contentor} onChange={v => set('saida_contentor', v)} id="s_contentor" highlight />
          <N label="Combustível" value={fd.saida_combustivel} onChange={v => set('saida_combustivel', v)} id="s_combustivel" highlight />
          <N label="Handhelds" value={fd.saida_handhelds} onChange={v => set('saida_handhelds', v)} id="s_handhelds" />
          <N label="Redes NT" value={fd.saida_redes_nt} onChange={v => set('saida_redes_nt', v)} id="s_rnt" />
          <N label="Redes JT" value={fd.saida_redes_jt} onChange={v => set('saida_redes_jt', v)} id="s_rjt" />
          <N label="Pontas Móveis" value={fd.saida_pontas_moveis} onChange={v => set('saida_pontas_moveis', v)} id="s_pm" />
          <N label="Pontas Carregamento" value={fd.saida_pontas_carregamento} onChange={v => set('saida_pontas_carregamento', v)} id="s_pc" />
        </div>
      </Section>

      {/* Stock Automático — resultado */}
      <div className="bg-gradient-to-br from-emerald-50 to-teal-50 border-2 border-emerald-200 rounded-2xl p-5">
        <div className="flex items-center gap-2 mb-4">
          <Calculator className="w-5 h-5 text-emerald-600" />
          <h3 className="text-sm font-bold text-emerald-800 uppercase tracking-wide">Stock em Manutenção (Calculado Automaticamente)</h3>
        </div>
        <p className="text-xs text-emerald-600 mb-4 font-mono">Stock = Stock Anterior + Entrada − Saída</p>
        <div className="grid grid-cols-3 gap-4">
          <N label="Granel" value={stockGranel} onChange={() => {}} id="sc_granel" readOnly />
          <N label="Contentor" value={stockContentor} onChange={() => {}} id="sc_contentor" readOnly />
          <N label="Combustível" value={stockCombustivel} onChange={() => {}} id="sc_combustivel" readOnly />
        </div>
        <div className="mt-3 pt-3 border-t border-emerald-200 flex justify-end">
          <span className="text-xs text-emerald-700">Total Selos em Stock: <strong className="text-lg">{totalStock}</strong></span>
        </div>
      </div>

      {/* Reparados na sala */}
      <Section title="Reparados na Sala de Manutenção">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <N label="Granel NT" value={fd.reparado_sala_granel_nt} onChange={v => set('reparado_sala_granel_nt', v)} id="rs_gnt" />
          <N label="Contentor NT" value={fd.reparado_sala_contentor_nt} onChange={v => set('reparado_sala_contentor_nt', v)} id="rs_cnt" />
          <N label="Combustível NT" value={fd.reparado_sala_combustivel_nt} onChange={v => set('reparado_sala_combustivel_nt', v)} id="rs_cbnt" />
          <N label="Combustível Bons" value={fd.reparado_sala_combustivel_bons} onChange={v => set('reparado_sala_combustivel_bons', v)} id="rs_cbb" />
        </div>
      </Section>

      {/* Backlog */}
      <Section title="Backlog" accent="text-orange-700 border-orange-200">
        <div className="grid grid-cols-3 gap-4">
          <N label="Granel" value={fd.backlog_granel} onChange={v => set('backlog_granel', v)} id="bl_g" />
          <N label="Contentor" value={fd.backlog_contentor} onChange={v => set('backlog_contentor', v)} id="bl_c" />
          <N label="Combustível" value={fd.backlog_combustivel} onChange={v => set('backlog_combustivel', v)} id="bl_cb" />
        </div>
      </Section>

      {/* Outros */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Section title="Handhelds">
          <div className="grid grid-cols-2 gap-4">
            <N label="Quantidade" value={fd.handhelds_count} onChange={v => set('handhelds_count', v)} id="hh_c" />
            <N label="Falta LCD" value={fd.handhelds_falta_lcd} onChange={v => set('handhelds_falta_lcd', v)} id="hh_lcd" />
          </div>
        </Section>
        <Section title="Redes de Supervisão">
          <div className="grid grid-cols-2 gap-4">
            <N label="Redes NT" value={fd.redes_nt_count} onChange={v => set('redes_nt_count', v)} id="rnt_c" />
            <N label="Danificadas" value={fd.redes_nt_danificadas} onChange={v => set('redes_nt_danificadas', v)} id="rnt_d" />
          </div>
        </Section>
      </div>

      {/* Firmware */}
      <Section title="Firmware Update">
        <div className="grid grid-cols-3 gap-4">
          <N label="Granel" value={fd.firmware_granel} onChange={v => set('firmware_granel', v)} id="fw_g" />
          <N label="Contentor" value={fd.firmware_contentor} onChange={v => set('firmware_contentor', v)} id="fw_c" />
          <N label="Combustível" value={fd.firmware_combustivel} onChange={v => set('firmware_combustivel', v)} id="fw_cb" />
        </div>
      </Section>

      {/* Aspectos */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-emerald-700 uppercase tracking-wide">Aspectos Positivos</Label>
          <Textarea value={fd.aspectos_positivos} onChange={e => set('aspectos_positivos', e.target.value)} rows={6} placeholder="Um por linha..." className="text-sm" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-xs font-semibold text-red-600 uppercase tracking-wide">Aspectos Negativos</Label>
          <Textarea value={fd.aspectos_negativos} onChange={e => set('aspectos_negativos', e.target.value)} rows={6} placeholder="Um por linha..." className="text-sm" />
        </div>
      </div>

      {/* Discrição várias */}
      <div className="space-y-1.5">
        <Label className="text-xs font-semibold text-slate-600 uppercase tracking-wide">Discrição das Várias</Label>
        <Textarea value={fd.discricao_varias} onChange={e => set('discricao_varias', e.target.value)} rows={3} placeholder="Outras observações..." className="text-sm" />
      </div>

      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel}>Cancelar</Button>
        <Button type="submit" disabled={isLoading} className="bg-blue-600 hover:bg-blue-700 px-8">
          {isLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
          Gerar Relatório
        </Button>
      </div>
    </form>
  );
}