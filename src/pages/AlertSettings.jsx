import { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Bell, Mail, AlertTriangle, Clock, CheckCircle2, Settings, Users, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { base44 as b44 } from "@/api/base44Client";

const LS_KEY = "mects_alert_config";

const DEFAULT_CONFIG = {
  lowStockEnabled: true,
  overdueRepairEnabled: true,
  maxRepairDays: 7,
};

function loadConfig() {
  try { return { ...DEFAULT_CONFIG, ...JSON.parse(localStorage.getItem(LS_KEY) || "{}") }; }
  catch { return DEFAULT_CONFIG; }
}
function saveConfig(cfg) {
  localStorage.setItem(LS_KEY, JSON.stringify(cfg));
}

export default function AlertSettings() {
  const [config, setConfig] = useState(loadConfig);
  const [saved, setSaved] = useState(false);
  const [testLoading, setTestLoading] = useState(false);

  const { data: parts = [] } = useQuery({
    queryKey: ["parts"],
    queryFn: () => base44.entities.Part.list(),
  });
  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });
  const { data: users = [], isLoading: loadingUsers } = useQuery({
    queryKey: ["users"],
    queryFn: async () => {
      try { return await base44.entities.User.list(); } catch { return []; }
    },
  });

  const gestors = users.filter(u => u.role === "gestor" || u.role === "admin");

  const lowStockItems = parts.filter(p =>
    (p.min_stock ?? 0) > 0 && (p.current_stock ?? 0) <= (p.min_stock ?? 0)
  );

  const overdueItems = equipment.filter(eq => {
    if (eq.status !== "sob-manutencao" && eq.status !== "entrada") return false;
    if (!eq.created_date) return false;
    const days = Math.floor((Date.now() - new Date(eq.created_date).getTime()) / (1000 * 60 * 60 * 24));
    return days > config.maxRepairDays;
  });

  const set = (k, v) => setConfig(c => ({ ...c, [k]: v }));

  const handleSave = () => {
    saveConfig(config);
    setSaved(true);
    toast.success("Configuração de alertas guardada!");
    setTimeout(() => setSaved(false), 2000);
  };

  const handleTestAlert = async () => {
    if (!gestors.length) { toast.error("Nenhum gestor/admin com email registado."); return; }
    setTestLoading(true);
    try {
      for (const g of gestors) {
        if (!g.email) continue;
        await b44.integrations.Core.SendEmail({
          to: g.email,
          from_name: 'SIGMA-MECTS, SA',
          subject: "✅ SIGMA-MECTS — Teste de Alertas Automáticos",
          body: [
            `Este é um email de teste do sistema de alertas SIGMA-MECTS.`,
            ``,
            `As notificações automáticas estão configuradas e funcionais.`,
            ``,
            `Configuração actual:`,
            `  • Alertas de stock crítico: ${config.lowStockEnabled ? "Activo" : "Inactivo"}`,
            `  • Alertas de reparação em atraso: ${config.overdueRepairEnabled ? "Activo" : "Inactivo"}`,
            `  • Tempo limite de reparação: ${config.maxRepairDays} dias`,
            ``,
            `— SIGMA-MECTS, SA - Sistema Integrado de Gestão e Manutenção`,
          ].join("\n"),
        });
      }
      toast.success(`Email de teste enviado para ${gestors.length} gestor(es)!`);
    } catch (e) {
      toast.error("Erro ao enviar email de teste.");
    }
    setTestLoading(false);
  };

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
              <Bell className="w-6 h-6 text-amber-400" />Configuração de Alertas
            </h1>
            <p className="text-slate-400 text-sm mt-1">Notificações automáticas por email para gestores</p>
          </div>
          <Button
            onClick={handleSave}
            className={cn("transition-all", saved ? "bg-emerald-600 hover:bg-emerald-700" : "bg-blue-600 hover:bg-blue-700")}>
            {saved ? <><CheckCircle2 className="w-4 h-4 mr-2" />Guardado!</> : <><Settings className="w-4 h-4 mr-2" />Guardar Config.</>}
          </Button>
        </div>

        {/* Recipients */}
        <Card className="bg-white/10 border-white/10 text-white">
          <CardHeader className="pb-3">
            <div className="flex items-center gap-2 font-semibold">
              <Users className="w-5 h-5 text-blue-400" />
              Destinatários dos Alertas
            </div>
            <p className="text-xs text-slate-400 font-normal">Todos os utilizadores com papel de Gestor ou Admin recebem os alertas</p>
          </CardHeader>
          <CardContent>
            {loadingUsers ? (
              <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
            ) : gestors.length === 0 ? (
              <p className="text-amber-300 text-sm">⚠️ Nenhum gestor ou admin encontrado. Adicione utilizadores com esse papel.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {gestors.map(g => (
                  <div key={g.id} className="flex items-center gap-2 bg-white/10 rounded-xl px-3 py-2 text-sm">
                    <Mail className="w-3.5 h-3.5 text-blue-300" />
                    <span className="font-medium">{g.full_name || g.email}</span>
                    <Badge className="bg-blue-500/30 text-blue-200 text-xs border-0">{g.role}</Badge>
                  </div>
                ))}
              </div>
            )}
            <Button variant="outline" size="sm" className="mt-4 border-white/20 text-slate-300 hover:bg-white/10"
              onClick={handleTestAlert} disabled={testLoading || !gestors.length}>
              {testLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Mail className="w-4 h-4 mr-2" />}
              Enviar Email de Teste
            </Button>
          </CardContent>
        </Card>

        {/* Low Stock Alert */}
        <Card className="bg-white/10 border-white/10 text-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="w-5 h-5 text-red-400" />
                Alerta de Stock Crítico
              </div>
              <Switch checked={config.lowStockEnabled} onCheckedChange={v => set("lowStockEnabled", v)} />
            </div>
            <p className="text-xs text-slate-400 font-normal">
              Envia email quando o stock de uma peça atinge ou fica abaixo do nível mínimo configurado
            </p>
          </CardHeader>
          <CardContent>
            <div className={cn("rounded-xl border p-4 transition-all",
              config.lowStockEnabled ? "border-red-400/20 bg-red-500/10" : "border-white/5 bg-white/5 opacity-50")}>
              <p className="text-sm font-medium mb-3">
                Estado actual: <span className={lowStockItems.length > 0 ? "text-red-300" : "text-emerald-300"}>
                  {lowStockItems.length} peça(s) abaixo do mínimo
                </span>
              </p>
              {lowStockItems.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {lowStockItems.map(p => (
                    <div key={p.id} className="text-xs bg-red-500/20 border border-red-400/20 rounded-lg px-2.5 py-1.5">
                      <span className="font-semibold text-red-200">{p.name}</span>
                      <span className="text-red-300 ml-1">({p.current_stock ?? 0}/{p.min_stock ?? 0} un.)</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Overdue Repair Alert */}
        <Card className="bg-white/10 border-white/10 text-white">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-semibold">
                <Clock className="w-5 h-5 text-amber-400" />
                Alerta de Reparação em Atraso
              </div>
              <Switch checked={config.overdueRepairEnabled} onCheckedChange={v => set("overdueRepairEnabled", v)} />
            </div>
            <p className="text-xs text-slate-400 font-normal">
              Envia email quando um equipamento excede o tempo limite em estado "Sob Manutenção" ou "Entrada"
            </p>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center gap-3">
              <Label className="text-slate-300 whitespace-nowrap">Tempo limite (dias):</Label>
              <Input
                type="number"
                min={1} max={90}
                value={config.maxRepairDays}
                onChange={e => set("maxRepairDays", Math.max(1, parseInt(e.target.value) || 7))}
                className="w-24 bg-white/10 border-white/20 text-white"
                disabled={!config.overdueRepairEnabled}
              />
              <span className="text-xs text-slate-400">dias sem reparação concluída</span>
            </div>

            <div className={cn("rounded-xl border p-4 transition-all",
              config.overdueRepairEnabled ? "border-amber-400/20 bg-amber-500/10" : "border-white/5 bg-white/5 opacity-50")}>
              <p className="text-sm font-medium mb-3">
                Estado actual: <span className={overdueItems.length > 0 ? "text-amber-300" : "text-emerald-300"}>
                  {overdueItems.length} equipamento(s) em atraso
                </span>
              </p>
              {overdueItems.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {overdueItems.slice(0, 8).map(eq => {
                    const days = Math.floor((Date.now() - new Date(eq.created_date).getTime()) / (1000 * 60 * 60 * 24));
                    return (
                      <div key={eq.id} className="text-xs bg-amber-500/20 border border-amber-400/20 rounded-lg px-2.5 py-1.5">
                        <span className="font-semibold text-amber-200">{eq.equipment_number}</span>
                        <span className="text-amber-300 ml-1">({days}d — {eq.corridor})</span>
                      </div>
                    );
                  })}
                  {overdueItems.length > 8 && <span className="text-xs text-slate-400 self-center">+{overdueItems.length - 8} mais</span>}
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Info note */}
        <div className="bg-blue-500/10 border border-blue-400/20 rounded-xl p-4 text-sm text-blue-200">
          <p className="font-medium mb-1 flex items-center gap-2"><Bell className="w-4 h-4" />Como funcionam os alertas</p>
          <ul className="text-xs text-blue-300 space-y-1 ml-5 list-disc">
            <li>Os alertas são verificados automaticamente ao abrir as páginas de Peças e Gestão de Activos</li>
            <li>Cada alerta é enviado no máximo uma vez a cada 4 horas para evitar spam</li>
            <li>Ao guardar a configuração, as preferências ficam guardadas neste browser</li>
            <li>Use o botão "Enviar Email de Teste" para verificar se os emails chegam correctamente</li>
          </ul>
        </div>
      </div>
    </div>
  );
}