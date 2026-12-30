import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Settings2, Bell, Shield, Users2, Globe,
  Save, Loader2, Info, AlertTriangle, CheckCircle2,
  Clock, Wrench, MapPin, Building, Plus, X, Trash2
} from "lucide-react";
import AccountDeletion from "@/components/settings/AccountDeletion";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const SITES = [
  "Nacala Porto Customs Terminal",
  "CDN Railways Terminal",
  "Machipanda Customs Terminal",
  "Milange Customs Border",
  "Matola Office",
  "Namaacha Customs Border",
];

const CORRIDORS = ["Norte", "Centro", "Sul"];
const SEAL_TYPES = ["Granel", "Contentor", "Combustivel"];
const SUPPLIERS = ["NUCTECH", "Jointech"];

function SettingSection({ title, icon: SectionIcon, children, color = "blue" }) {
  const borderColors = {
    green: "border-emerald-200",
    blue: "border-blue-200",
    amber: "border-amber-200",
    red: "border-red-200",
    purple: "border-purple-200",
  };
  const iconColors = {
    green: "text-emerald-600",
    blue: "text-blue-600",
    amber: "text-amber-600",
    red: "text-red-600",
    purple: "text-purple-600",
  };
  return (
    <div className={cn("rounded-xl border bg-white p-5 space-y-4 shadow-sm", borderColors[color])}>
      <div className="flex items-center gap-2 pb-2 border-b border-slate-100">
        <SectionIcon className={cn("w-4 h-4", iconColors[color])} />
        <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function SettingRow({ label, sublabel, children }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex-1 min-w-0">
        <p className="text-sm text-slate-700 font-medium">{label}</p>
        {sublabel && <p className="text-xs text-slate-400 mt-0.5">{sublabel}</p>}
      </div>
      <div className="flex-shrink-0">{children}</div>
    </div>
  );
}

export default function Settings() {
  const [currentUser, setCurrentUser] = useState(null);
  const [saving, setSaving] = useState(false);
  const queryClient = useQueryClient();

  // Local settings state
  const [settings, setSettings] = useState({
    // Backlog threshold
    backlog_days: 30,
    // Alert emails
    alert_low_stock: true,
    alert_backlog_warning: true,
    alert_backlog_days_before: 5,
    alert_maintenance_due: true,
    // System info
    system_name: "SIGMA — Sistema Integrado de Gestão e Manutenção",
    system_version: "2.0",
    // Default corridor
    default_corridor: "",
    // Sites list (custom additions)
    custom_sites: "",
    // Backlog warning text
    backlog_warning_message: "Atenção: Este selo atingiu 30 dias sem reparação. Por favor indique se o selo deve continuar Sob Manutenção ou passar para Backlog.",
  });

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
    // Load saved settings from localStorage (no backend entity for settings)
    const saved = localStorage.getItem("mects_settings");
    if (saved) {
      try { setSettings(s => ({ ...s, ...JSON.parse(saved) })); } catch {}
    }
  }, []);

  const set = (k, v) => setSettings(s => ({ ...s, [k]: v }));

  const handleSave = () => {
    setSaving(true);
    localStorage.setItem("mects_settings", JSON.stringify(settings));
    setTimeout(() => {
      setSaving(false);
      toast.success("Definições guardadas com sucesso!");
    }, 600);
  };

  // Sites management
  const [sitesInput, setSitesInput] = useState("");
  const [customSitesList, setCustomSitesList] = useState([]);

  useEffect(() => {
    const saved = localStorage.getItem("mects_custom_sites");
    if (saved) { try { setCustomSitesList(JSON.parse(saved)); } catch {} }
  }, []);

  const addSite = () => {
    const trimmed = sitesInput.trim();
    if (!trimmed || customSitesList.includes(trimmed)) return;
    const updated = [...customSitesList, trimmed];
    setCustomSitesList(updated);
    setSitesInput("");
  };

  const removeSite = (site) => setCustomSitesList(prev => prev.filter(s => s !== site));

  const handleSaveWithSites = () => {
    localStorage.setItem("mects_custom_sites", JSON.stringify(customSitesList));
    handleSave();
  };

  const isAdmin = currentUser?.role === "admin";

  if (!isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center p-8 rounded-2xl border border-red-200 bg-white shadow-sm">
          <Shield className="w-12 h-12 text-red-500 mx-auto mb-3" />
          <h2 className="text-xl font-semibold text-slate-800">Acesso Restrito</h2>
          <p className="text-slate-500 text-sm mt-2">Apenas administradores podem aceder às definições do sistema.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white drop-shadow flex items-center gap-2">
              <Settings2 className="w-6 h-6 text-blue-400" /> Definições do Sistema
            </h1>
            <p className="text-slate-300 text-sm mt-1">
              Configure o comportamento do sistema sem necessidade de alterações técnicas
            </p>
          </div>
          <Button onClick={handleSaveWithSites} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Guardar Configurações
          </Button>
        </div>

        <Tabs defaultValue="general" className="space-y-6">
          <TabsList className="bg-white/10 border border-white/20 flex flex-wrap h-auto gap-1 p-1">
            <TabsTrigger value="general" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-white text-xs">
              <Settings2 className="w-3.5 h-3.5 mr-1.5" />Geral
            </TabsTrigger>
            <TabsTrigger value="operations" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-white text-xs">
              <Wrench className="w-3.5 h-3.5 mr-1.5" />Operacional
            </TabsTrigger>
            <TabsTrigger value="alerts" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-white text-xs">
              <Bell className="w-3.5 h-3.5 mr-1.5" />Alertas
            </TabsTrigger>
            <TabsTrigger value="locations" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-white text-xs">
              <MapPin className="w-3.5 h-3.5 mr-1.5" />Localizações
            </TabsTrigger>
            <TabsTrigger value="users" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-white text-xs">
              <Users2 className="w-3.5 h-3.5 mr-1.5" />Utilizadores
            </TabsTrigger>
            <TabsTrigger value="about" className="data-[state=active]:bg-white data-[state=active]:text-slate-900 text-white text-xs">
              <Info className="w-3.5 h-3.5 mr-1.5" />Sobre
            </TabsTrigger>
          </TabsList>

          {/* ── GENERAL ── */}
          <TabsContent value="general" className="space-y-4">
            <SettingSection title="Identificação do Sistema" icon={Building} color="blue">
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-400">Nome do Sistema</Label>
                  <Input value={settings.system_name} onChange={e => set("system_name", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs text-slate-400">Versão</Label>
                  <Input value={settings.system_version} onChange={e => set("system_version", e.target.value)} className="w-32" />
                </div>
              </div>
            </SettingSection>

            <SettingSection title="Corredor Padrão" icon={MapPin} color="green">
              <SettingRow label="Corredor padrão ao criar novos selos" sublabel="Deixe em branco para não pré-seleccionar">
                <Select value={settings.default_corridor || "_none"} onValueChange={v => set("default_corridor", v === "_none" ? "" : v)}>
                  <SelectTrigger className="w-32">
                    <SelectValue placeholder="Nenhum" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="_none">— Nenhum —</SelectItem>
                    {CORRIDORS.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                  </SelectContent>
                </Select>
              </SettingRow>
            </SettingSection>
          </TabsContent>

          {/* ── OPERATIONAL ── */}
          <TabsContent value="operations" className="space-y-4">
            <SettingSection title="Regras de Backlog" icon={Clock} color="amber">
              <SettingRow
                label="Dias até entrar em Backlog"
                sublabel="Número de dias que um selo pode ficar em Sob Manutenção antes de ser marcado automaticamente como Backlog">
                <Input
                  type="number" min={1} max={365}
                  value={settings.backlog_days}
                  onChange={e => set("backlog_days", Number(e.target.value) || 30)}
                  className="w-24 text-center"
                />
              </SettingRow>

              <div className="space-y-1">
                <Label className="text-xs text-slate-400">Mensagem de Alerta ao Gestor (antes de Backlog)</Label>
                <Textarea
                  value={settings.backlog_warning_message}
                  onChange={e => set("backlog_warning_message", e.target.value)}
                  rows={3}
                  placeholder="Mensagem enviada ao gestor quando um selo está prestes a entrar em Backlog..."
                />
              </div>

              <div className="bg-amber-500/10 border border-amber-400/20 rounded-lg p-3 text-xs text-amber-300 flex gap-2">
                <AlertTriangle className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>Actualmente configurado para <strong>{settings.backlog_days} dias</strong>. O alerta é enviado <strong>{settings.alert_backlog_days_before} dias antes</strong>.</p>
              </div>
            </SettingSection>

            <SettingSection title="Tipos de Equipamento" icon={Wrench} color="green">
              <div className="grid grid-cols-1 gap-2">
                <div className="space-y-1">
                  <Label className="text-xs text-slate-400">Tipos de Selo Disponíveis (apenas informação)</Label>
                  <div className="flex flex-wrap gap-2 p-3 rounded-lg border border-white/10" style={{ background: "rgba(255,255,255,0.02)" }}>
                    {SEAL_TYPES.map(t => (
                      <span key={t} className="text-xs font-mono px-2 py-1 rounded border border-green-500/20 text-green-300"
                        style={{ background: "rgba(0,255,136,0.06)" }}>{t}</span>
                    ))}
                  </div>
                </div>
                <div className="space-y-1 mt-2">
                  <Label className="text-xs text-slate-400">Fabricantes Suportados</Label>
                  <div className="flex gap-2 p-3 rounded-lg border border-white/10" style={{ background: "rgba(255,255,255,0.02)" }}>
                    {SUPPLIERS.map(s => (
                      <span key={s} className="text-xs font-mono px-2 py-1 rounded border border-blue-500/20 text-blue-300"
                        style={{ background: "rgba(0,100,255,0.06)" }}>{s}</span>
                    ))}
                  </div>
                </div>
              </div>
              <p className="text-xs text-slate-500 font-mono">Para adicionar novos tipos ou fabricantes, contacte o suporte técnico.</p>
            </SettingSection>
          </TabsContent>

          {/* ── ALERTS ── */}
          <TabsContent value="alerts" className="space-y-4">
            <SettingSection title="Notificações e Alertas" icon={Bell} color="amber">
              <div className="space-y-4">
                <SettingRow label="Alerta de Stock Baixo" sublabel="Notificar quando um consumível atinge o mínimo">
                  <Switch checked={settings.alert_low_stock} onCheckedChange={v => set("alert_low_stock", v)} />
                </SettingRow>
                <SettingRow label="Alerta de Backlog Iminente" sublabel="Enviar alerta ao gestor antes de passar para Backlog">
                  <Switch checked={settings.alert_backlog_warning} onCheckedChange={v => set("alert_backlog_warning", v)} />
                </SettingRow>
                <SettingRow
                  label="Dias de antecedência para alerta de Backlog"
                  sublabel="Quantos dias antes de entrar em Backlog é enviado o alerta">
                  <Input
                    type="number" min={1} max={30}
                    value={settings.alert_backlog_days_before}
                    onChange={e => set("alert_backlog_days_before", Number(e.target.value) || 5)}
                    className="w-20 text-center"
                  />
                </SettingRow>
                <SettingRow label="Alerta de Manutenção Preventiva" sublabel="Notificar quando uma inspecção está próxima">
                  <Switch checked={settings.alert_maintenance_due} onCheckedChange={v => set("alert_maintenance_due", v)} />
                </SettingRow>
              </div>
            </SettingSection>
          </TabsContent>

          {/* ── LOCATIONS ── */}
          <TabsContent value="locations" className="space-y-4">
            <SettingSection title="Sites / Localizações" icon={Globe} color="blue">
              <div className="space-y-2">
                <Label className="text-xs text-slate-500">Sites Pré-configurados</Label>
                <div className="space-y-1.5 p-3 rounded-lg border border-slate-100 bg-slate-50">
                  {SITES.map((site, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 flex-shrink-0" />
                      <span className="text-sm text-slate-600">{site}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-slate-500">Adicionar Novo Site</Label>
                <div className="flex gap-2">
                  <Input
                    value={sitesInput}
                    onChange={e => setSitesInput(e.target.value)}
                    onKeyDown={e => { if (e.key === "Enter") { e.preventDefault(); addSite(); } }}
                    placeholder="Nome do novo site / terminal..."
                    className="flex-1"
                  />
                  <Button type="button" onClick={addSite} className="bg-blue-600 hover:bg-blue-700 px-4">
                    <Plus className="w-4 h-4 mr-1" />Adicionar
                  </Button>
                </div>
                {customSitesList.length > 0 && (
                  <div className="space-y-1.5 p-3 rounded-lg border border-blue-100 bg-blue-50">
                    <p className="text-xs font-semibold text-blue-600 mb-2">Sites Adicionados ({customSitesList.length})</p>
                    {customSitesList.map((site, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2 border border-blue-100">
                        <span className="text-sm text-slate-700">{site}</span>
                        <button onClick={() => removeSite(site)} className="text-red-400 hover:text-red-600 transition-colors">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <p className="text-xs text-slate-400">Clique em "Guardar Configurações" para persistir as alterações.</p>
              </div>
            </SettingSection>

            <SettingSection title="Corredores" icon={MapPin} color="green">
              <div className="space-y-2">
                <Label className="text-xs text-slate-400">Corredores Activos</Label>
                <div className="flex gap-3">
                  {CORRIDORS.map(c => (
                    <div key={c} className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-green-500/20 text-green-300 text-xs font-mono"
                      style={{ background: "rgba(0,255,136,0.06)" }}>
                      <CheckCircle2 className="w-3.5 h-3.5" />{c}
                    </div>
                  ))}
                </div>
                <p className="text-xs text-slate-500 font-mono">Para adicionar ou remover corredores, contacte o administrador.</p>
              </div>
            </SettingSection>
          </TabsContent>

          {/* ── USERS ── */}
          <TabsContent value="users" className="space-y-4">
            <SettingSection title="Níveis de Permissão" icon={Shield} color="purple">
              <div className="space-y-3">
                {[
                  { role: "admin", label: "Administrador", desc: "Acesso total ao sistema — todas as operações, todos os corredores", icon: "🔴" },
                  { role: "gestor", label: "Gestor", desc: "Gestão do seu corredor — aprovação de envios, visualização de relatórios", icon: "🟡" },
                  { role: "tecnico", label: "Técnico", desc: "Registo de selos e reparações no seu corredor", icon: "🟢" },
                ].map(r => (
                  <div key={r.role} className="flex gap-3 p-3 rounded-lg border border-white/10" style={{ background: "rgba(255,255,255,0.02)" }}>
                    <span className="text-xl flex-shrink-0">{r.icon}</span>
                    <div>
                      <p className="text-sm font-bold text-white font-mono">{r.label} ({r.role})</p>
                      <p className="text-xs text-slate-400 mt-0.5">{r.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="bg-blue-500/10 border border-blue-400/20 rounded-lg p-3 text-xs text-blue-300 flex gap-2">
                <Info className="w-4 h-4 flex-shrink-0 mt-0.5" />
                <p>Para convidar novos utilizadores, aceda à página <strong>Utilizadores</strong> no menu lateral.</p>
              </div>
            </SettingSection>
          </TabsContent>

          {/* ── ABOUT ── */}
          <TabsContent value="about" className="space-y-4">
            <SettingSection title="Sobre o Sistema" icon={Info} color="blue">
              <div className="space-y-4">
                <div className="text-center py-4">
                  <div className="text-4xl font-black font-orbitron mb-2" style={{ color: "#00ff88", textShadow: "0 0 20px rgba(0,255,136,0.4)" }}>
                    SIGMA-MECTS
                  </div>
                  <p className="text-slate-400 text-sm">SIGMA — Sistema Integrado de Gestão e Manutenção</p>
                  <p className="text-xs text-slate-500 mt-1 font-mono">Versão {settings.system_version}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Plataforma", value: "SIGMA Cloud" },
                    { label: "Base de Dados", value: "NoSQL em Tempo Real" },
                    { label: "Autenticação", value: "Multi-factor" },
                    { label: "Backups", value: "Automáticos" },
                    { label: "Acessos", value: "Por Corredor" },
                    { label: "Disponibilidade", value: "24/7 Online" },
                  ].map(item => (
                    <div key={item.label} className="p-3 rounded-lg border border-white/10" style={{ background: "rgba(255,255,255,0.02)" }}>
                      <p className="text-xs text-slate-500 font-mono">{item.label}</p>
                      <p className="text-sm text-white font-semibold mt-0.5">{item.value}</p>
                    </div>
                  ))}
                </div>

                <div className="text-xs text-slate-500 text-center font-mono pt-2">
                  Sistema desenvolvido para gestão de selos electrónicos de controlo alfandegário.<br />
                  Todos os direitos reservados © {new Date().getFullYear()} SIGMA-MECTS, SA.
                </div>
              </div>
            </SettingSection>

            <SettingSection title="Eliminar Conta" icon={Trash2} color="red">
              <AccountDeletion user={currentUser} />
            </SettingSection>
          </TabsContent>
        </Tabs>

        {/* Save button bottom */}
        <div className="flex justify-end pt-6">
          <Button onClick={handleSaveWithSites} disabled={saving} size="lg" className="bg-blue-600 hover:bg-blue-700">
            {saving ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
            Guardar Todas as Configurações
          </Button>
        </div>

      </div>
    </div>
  );
}