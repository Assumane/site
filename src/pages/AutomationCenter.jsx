import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { useUserPermissions } from "@/lib/permissions";
import { toast } from "sonner";
import { Workflow, Plus, Zap, History, ShieldAlert, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import AutomationCard from "@/components/automation/AutomationCard";
import AutomationEditor from "@/components/automation/AutomationEditor";
import AutomationLogs from "@/components/automation/AutomationLogs";

export default function AutomationCenter() {
  const { user, authLoading } = useUserPermissions();
  const [tab, setTab] = useState("automations");
  const [automations, setAutomations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try { setAutomations(await base44.entities.Automation.list("-created_date", 100)); } catch {}
    setLoading(false);
  }, []);

  useEffect(() => {
    if (user?.role === "admin") load();
  }, [user?.id, user?.role, load]);

  const handleSave = async (data) => {
    try {
      if (editing?.id) {
        await base44.entities.Automation.update(editing.id, data);
        toast.success("Automação actualizada!");
      } else {
        await base44.entities.Automation.create({ ...data, created_by_name: user?.full_name || "" });
        toast.success("Automação criada!");
      }
      setEditorOpen(false);
      setEditing(null);
      load();
    } catch (e) {
      toast.error("Erro ao guardar: " + (e.message || ""));
    }
  };

  const handleDelete = async (auto) => {
    if (!window.confirm(`Eliminar "${auto.name}"?`)) return;
    try { await base44.entities.Automation.delete(auto.id); toast.success("Automação eliminada"); load(); } catch { toast.error("Erro ao eliminar"); }
  };

  const handleToggle = async (auto) => {
    try { await base44.entities.Automation.update(auto.id, { enabled: !auto.enabled }); load(); } catch {}
  };

  if (authLoading) return <div className="flex items-center justify-center min-h-[400px]"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>;
  if (!user || user.role !== "admin") {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center max-w-sm">
          <ShieldAlert className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-lg font-medium text-white">Acesso Negado</p>
          <p className="text-sm text-slate-400 mt-1">Apenas Administradores podem aceder ao Centro de Automação.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 lg:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center"><Workflow className="w-5 h-5 text-white" /></div>
          <div>
            <h1 className="text-xl font-bold text-white">Centro de Automação</h1>
            <p className="text-sm text-slate-400">Crie automações sem programar — editor visual de blocos</p>
          </div>
        </div>
        <Button onClick={() => { setEditing(null); setEditorOpen(true); }} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1.5" />Nova Automação</Button>
      </div>

      <div className="flex gap-1 p-1 bg-slate-800/50 rounded-xl">
        <button onClick={() => setTab("automations")} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors", tab === "automations" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}><Zap className="w-4 h-4" />Automações</button>
        <button onClick={() => setTab("logs")} className={cn("flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors", tab === "logs" ? "bg-blue-600 text-white" : "text-slate-400 hover:text-white hover:bg-slate-700")}><History className="w-4 h-4" />Logs de Execução</button>
      </div>

      {tab === "automations" && (
        loading ? <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div> : (
          automations.length === 0 ? (
            <div className="text-center py-12 bg-slate-800/40 rounded-xl border border-slate-700/50">
              <Workflow className="w-12 h-12 text-slate-600 mx-auto mb-3" />
              <p className="text-lg font-medium text-white">Nenhuma automação criada</p>
              <p className="text-sm text-slate-400 mt-1 mb-4">Crie a sua primeira automação com o editor visual de blocos.</p>
              <Button onClick={() => { setEditing(null); setEditorOpen(true); }} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1.5" />Criar Automação</Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {automations.map(a => <AutomationCard key={a.id} automation={a} onEdit={(auto) => { setEditing(auto); setEditorOpen(true); }} onDelete={handleDelete} onToggle={handleToggle} />)}
            </div>
          )
        )
      )}

      {tab === "logs" && <AutomationLogs />}

      <AutomationEditor automation={editing} open={editorOpen} onClose={() => { setEditorOpen(false); setEditing(null); }} onSave={handleSave} />
    </div>
  );
}