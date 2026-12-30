import { useState, useEffect, useRef } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import {
  Database, Download, Upload, Trash2, RefreshCw,
  CheckCircle2, AlertTriangle, Loader2, FileJson, Shield
} from "lucide-react";

const ENTITIES = [
  { key: "Equipment",             label: "Activos / Selos" },
  { key: "Technician",            label: "Técnicos" },
  { key: "Supervisor",            label: "Supervisores" },
  { key: "Part",                  label: "Peças / Materiais" },
  { key: "PartMovement",          label: "Movimentos de Peças" },
  { key: "DailyReport",           label: "Relatórios Diários" },
  { key: "PreventiveMaintenance", label: "Manutenção Preventiva" },
  { key: "Logistics",             label: "Logística" },
];

function formatBytes(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / 1024 / 1024).toFixed(2) + " MB";
}

export default function DataManagement() {
  const [stats, setStats] = useState({});
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingEntity, setLoadingEntity] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const fileInputRef = useRef(null);
  const [importTarget, setImportTarget] = useState(null);

  useEffect(() => {
    base44.auth.me().then(setCurrentUser).catch(() => {});
    fetchStats();
  }, []);

  const fetchStats = async () => {
    setLoadingStats(true);
    const result = {};
    for (const { key } of ENTITIES) {
      try {
        const data = await base44.entities[key].list();
        result[key] = { count: data.length, size: JSON.stringify(data).length };
      } catch (e) {
        result[key] = { count: 0, size: 0, error: true };
      }
    }
    setStats(result);
    setLoadingStats(false);
  };

  // Export single entity as JSON
  const handleExport = async (entityKey, label) => {
    setLoadingEntity(entityKey + "_export");
    const data = await base44.entities[entityKey].list();
    const blob = new Blob([JSON.stringify({ entity: entityKey, exported_at: new Date().toISOString(), records: data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup_${entityKey}_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLoadingEntity(null);
    toast.success(`Backup de "${label}" exportado com sucesso.`);
  };

  // Export ALL entities as one JSON file
  const handleExportAll = async () => {
    setLoadingEntity("ALL");
    const backup = { exported_at: new Date().toISOString(), entities: {} };
    for (const { key } of ENTITIES) {
      try {
        backup.entities[key] = await base44.entities[key].list();
      } catch (e) {
        backup.entities[key] = [];
      }
    }
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `backup_COMPLETO_MECTS_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setLoadingEntity(null);
    toast.success("Backup completo exportado!");
  };

  // Import/restore from JSON file
  const handleImportClick = (entityKey) => {
    setImportTarget(entityKey);
    fileInputRef.current.click();
  };

  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file || !importTarget) return;
    e.target.value = "";
    setLoadingEntity(importTarget + "_import");
    const text = await file.text();
    const parsed = JSON.parse(text);
    const records = parsed.records || parsed.entities?.[importTarget] || (Array.isArray(parsed) ? parsed : null);
    if (!records) {
      toast.error("Formato de ficheiro inválido.");
      setLoadingEntity(null);
      return;
    }
    // Strip system fields
    const clean = records.map(({ id, created_date, updated_date, created_by, ...rest }) => rest);
    await base44.entities[importTarget].bulkCreate(clean);
    toast.success(`${clean.length} registos importados para "${importTarget}".`);
    fetchStats();
    setLoadingEntity(null);
    setImportTarget(null);
  };

  const isAdmin = currentUser?.role === "admin";

  const totalRecords = Object.values(stats).reduce((a, s) => a + (s.count || 0), 0);
  const totalSize = Object.values(stats).reduce((a, s) => a + (s.size || 0), 0);

  return (
    <div className="min-h-screen bg-transparent">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Database className="w-6 h-6 text-blue-400" />
              Gestão de Base de Dados
            </h1>
            <p className="text-slate-300 text-sm mt-1">
              {loadingStats ? "A carregar..." : `${totalRecords} registos totais · ${formatBytes(totalSize)} estimado`}
            </p>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              className="bg-white/10 border-white/20 text-white hover:bg-white/20"
              onClick={fetchStats}
              disabled={loadingStats}
            >
              <RefreshCw className={`w-4 h-4 mr-1 ${loadingStats ? "animate-spin" : ""}`} />
              Actualizar
            </Button>
            <Button
              size="sm"
              className="bg-blue-600 hover:bg-blue-700"
              onClick={handleExportAll}
              disabled={loadingEntity === "ALL"}
            >
              {loadingEntity === "ALL" ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Download className="w-4 h-4 mr-1" />}
              Backup Completo
            </Button>
          </div>
        </div>

        {/* Access notice for non-admin */}
        {!isAdmin && (
          <div className="flex items-center gap-3 bg-yellow-500/10 border border-yellow-400/30 rounded-xl px-4 py-3">
            <AlertTriangle className="w-5 h-5 text-yellow-400 flex-shrink-0" />
            <p className="text-yellow-300 text-sm">Algumas operações estão reservadas a administradores.</p>
          </div>
        )}

        {/* Admin role badge */}
        {isAdmin && (
          <div className="flex items-center gap-3 bg-green-500/10 border border-green-400/30 rounded-xl px-4 py-3">
            <Shield className="w-5 h-5 text-green-400 flex-shrink-0" />
            <p className="text-green-300 text-sm">Acesso completo de administrador — operações de backup e importação disponíveis.</p>
          </div>
        )}

        {/* Entity Table */}
        <div className="bg-white/10 backdrop-blur-sm border border-white/10 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-white/10">
            <h2 className="text-white font-semibold flex items-center gap-2">
              <FileJson className="w-4 h-4 text-blue-400" />
              Entidades da Base de Dados
            </h2>
          </div>
          <div className="divide-y divide-white/5">
            {ENTITIES.map(({ key, label }) => {
              const stat = stats[key];
              const isExporting = loadingEntity === key + "_export";
              const isImporting = loadingEntity === key + "_import";
              return (
                <div key={key} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 hover:bg-white/5 transition-colors">
                  <div className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-blue-400 flex-shrink-0" />
                    <div>
                      <p className="text-white font-medium text-sm">{label}</p>
                      <p className="text-slate-400 text-xs font-mono">{key}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 ml-5 sm:ml-0">
                    {loadingStats ? (
                      <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                    ) : stat ? (
                      <>
                        <Badge className="bg-blue-500/20 text-blue-300 border-blue-400/30 text-xs border">
                          {stat.count} registos
                        </Badge>
                        <span className="text-slate-500 text-xs">{formatBytes(stat.size)}</span>
                      </>
                    ) : null}
                    <Button
                      size="sm"
                      variant="outline"
                      className="bg-white/10 border-white/20 text-white hover:bg-white/20 text-xs"
                      onClick={() => handleExport(key, label)}
                      disabled={!!loadingEntity}
                    >
                      {isExporting ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Download className="w-3 h-3 mr-1" />}
                      Exportar
                    </Button>
                    {isAdmin && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="bg-green-500/10 border-green-400/30 text-green-300 hover:bg-green-500/20 text-xs"
                        onClick={() => handleImportClick(key)}
                        disabled={!!loadingEntity}
                      >
                        {isImporting ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Upload className="w-3 h-3 mr-1" />}
                        Importar
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Info panel */}
        <div className="bg-white/5 border border-white/10 rounded-2xl p-5 space-y-3">
          <h3 className="text-white font-semibold text-sm flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-green-400" />
            Como Funciona o Backup
          </h3>
          <ul className="space-y-2 text-slate-300 text-sm">
            <li className="flex items-start gap-2"><span className="text-blue-400 mt-0.5">•</span> <span><strong>Exportar:</strong> descarrega todos os registos da entidade em formato JSON, pronto para arquivamento ou restauro.</span></li>
            <li className="flex items-start gap-2"><span className="text-blue-400 mt-0.5">•</span> <span><strong>Backup Completo:</strong> exporta todas as entidades num único ficheiro JSON consolidado.</span></li>
            <li className="flex items-start gap-2"><span className="text-blue-400 mt-0.5">•</span> <span><strong>Importar</strong> (Admin): carrega registos a partir de um ficheiro JSON exportado anteriormente. Os registos são adicionados sem substituir os existentes.</span></li>
            <li className="flex items-start gap-2"><span className="text-amber-400 mt-0.5">⚠</span> <span>Recomenda-se efectuar backups regularmente antes de operações de limpeza ou actualizações em massa.</span></li>
          </ul>
        </div>

        {/* Hidden file input for import */}
        <input ref={fileInputRef} type="file" accept=".json" className="hidden" onChange={handleFileChange} />
      </div>
    </div>
  );
}