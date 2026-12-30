import { useState, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Card } from "@/components/ui/card";
import {
  History, GitCompare, Eye, Edit3, Loader2, Clock, Lock,
  TrendingUp, Filter,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useUserPermissions } from "@/lib/permissions";
import {
  fetchSnapshots, exportSnapshotsExcel,
  SNAPSHOT_STATUS_META, INVENTORY_TYPE_META,
} from "@/lib/inventorySnapshot";
import { FileSpreadsheet } from "lucide-react";
import SnapshotDetailDialog from "@/components/seals/SnapshotDetailDialog";
import SnapshotCompareDialog from "@/components/seals/SnapshotCompareDialog";
import SnapshotCorrectionDialog from "@/components/seals/SnapshotCorrectionDialog";

export default function InventoryHistoryTab() {
  const queryClient = useQueryClient();
  const { user } = useUserPermissions();
  const [filterType, setFilterType] = useState("all");
  const [filterDate, setFilterDate] = useState("");
  const [selectedSnapshot, setSelectedSnapshot] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [correctionSnapshot, setCorrectionSnapshot] = useState(null);
  const [correctionOpen, setCorrectionOpen] = useState(false);

  const isAdmin = user?.role === "admin";

  const { data: snapshots = [], isLoading } = useQuery({
    queryKey: ["inventorySnapshots", "all"],
    queryFn: () => fetchSnapshots({}),
  });

  const filteredSnapshots = useMemo(() => {
    let result = snapshots;
    if (filterType !== "all") result = result.filter(s => s.inventory_type === filterType);
    if (filterDate) result = result.filter(s => s.snapshot_date === filterDate);
    return result;
  }, [snapshots, filterType, filterDate]);

  // Agrupar por data para a linha do tempo
  const timeline = useMemo(() => {
    const groups = {};
    for (const s of filteredSnapshots) {
      const date = s.snapshot_date;
      if (!groups[date]) groups[date] = [];
      groups[date].push(s);
    }
    return Object.entries(groups).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredSnapshots]);

  // Dados para gráfico de evolução
  const evolutionData = useMemo(() => {
    const sorted = [...filteredSnapshots].sort((a, b) => a.snapshot_date.localeCompare(b.snapshot_date));
    return sorted.map(s => ({
      date: new Date(s.snapshot_date).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" }),
      total: s.total_seals,
      confirmados: s.confirmed,
      pendentes: s.pending,
      type: s.inventory_type === "diario" ? "D" : "G",
    }));
  }, [filteredSnapshots]);

  const handleView = (snapshot) => {
    setSelectedSnapshot(snapshot);
    setDetailOpen(true);
  };

  const handleCorrect = (snapshot) => {
    setCorrectionSnapshot(snapshot);
    setCorrectionOpen(true);
  };

  const handleCorrected = () => {
    queryClient.invalidateQueries({ queryKey: ["inventorySnapshots"] });
    queryClient.invalidateQueries({ queryKey: ["inventorySnapshotItems"] });
  };

  return (
    <div className="space-y-4">
      {/* Header + acções */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white flex items-center gap-2">
            <History className="w-5 h-5 text-blue-400" />Histórico de Inventários
          </h2>
          <p className="text-sm text-slate-300">Snapshots históricos diários — Inventário Diário e Geral</p>
        </div>
        <div className="flex gap-2">
          <Button
            onClick={() => exportSnapshotsExcel(filteredSnapshots)}
            disabled={filteredSnapshots.length === 0}
            variant="outline"
            className="bg-white/90 border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />Exportar Excel
          </Button>
          <Button onClick={() => setCompareOpen(true)} className="bg-blue-600 hover:bg-blue-700">
            <GitCompare className="w-4 h-4 mr-1.5" />Comparar Datas
          </Button>
        </div>
      </div>

      {/* Filtros */}
      <Card className="p-3 bg-white/95">
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex items-center gap-1.5 text-sm text-slate-600">
            <Filter className="w-4 h-4 text-slate-400" />Filtros:
          </div>
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-[180px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os tipos</SelectItem>
              <SelectItem value="diario">Inventário Diário</SelectItem>
              <SelectItem value="geral">Inventário Geral</SelectItem>
            </SelectContent>
          </Select>
          <Input
            type="date"
            value={filterDate}
            onChange={e => setFilterDate(e.target.value)}
            className="w-[180px]"
          />
          {(filterType !== "all" || filterDate) && (
            <Button variant="ghost" size="sm" onClick={() => { setFilterType("all"); setFilterDate(""); }}>
              Limpar filtros
            </Button>
          )}
          <Badge className="ml-auto bg-blue-100 text-blue-700">{filteredSnapshots.length} snapshot(s)</Badge>
        </div>
      </Card>

      {/* Linha do tempo */}
      {timeline.length > 0 && (
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-blue-500" />Linha do Tempo do Inventário
          </h3>
          <div className="flex gap-2 overflow-x-auto pb-3">
            {timeline.map(([date, snaps]) => {
              const hasDiario = snaps.some(s => s.inventory_type === "diario");
              const hasGeral = snaps.some(s => s.inventory_type === "geral");
              return (
                <button
                  key={date}
                  onClick={() => setFilterDate(date)}
                  className={cn(
                    "flex-shrink-0 rounded-lg p-3 border-2 transition-all text-center min-w-[100px]",
                    filterDate === date ? "border-blue-600 bg-blue-50" : "border-slate-200 bg-white hover:border-blue-300"
                  )}
                >
                  <p className="font-bold text-slate-800 text-sm">{new Date(date).toLocaleDateString("pt-PT", { day: "2-digit", month: "2-digit" })}</p>
                  <p className="text-xs text-slate-400 mb-1">{new Date(date).toLocaleDateString("pt-PT", { weekday: "short" })}</p>
                  <div className="flex justify-center gap-1">
                    {hasDiario && <span className="w-2.5 h-2.5 rounded-full bg-blue-500" title="Diário" />}
                    {hasGeral && <span className="w-2.5 h-2.5 rounded-full bg-purple-500" title="Geral" />}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>
      )}

      {/* Evolução rápida (totais) */}
      {evolutionData.length > 1 && (
        <Card className="p-4 bg-white/95">
          <h3 className="font-semibold text-slate-700 text-sm mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-500" />Evolução de Totais
          </h3>
          <div className="flex gap-1 items-end h-32">
            {evolutionData.map((d, i) => {
              const max = Math.max(...evolutionData.map(x => x.total), 1);
              const height = (d.total / max) * 100;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1 min-w-[40px]">
                  <span className="text-xs font-bold text-slate-600">{d.total}</span>
                  <div className="w-full bg-blue-200 rounded-t" style={{ height: `${height}%` }} />
                  <span className="text-xs text-slate-400">{d.date}</span>
                  <span className="text-xs text-slate-300">{d.type}</span>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Lista de snapshots */}
      {isLoading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-blue-400" /></div>
      ) : filteredSnapshots.length === 0 ? (
        <Card className="p-12 text-center bg-white/90">
          <History className="w-12 h-12 mx-auto text-slate-300 mb-3" />
          <p className="text-slate-500">Nenhum snapshot histórico encontrado.</p>
          <p className="text-xs text-slate-400 mt-1">Conclua um inventário para gerar o primeiro snapshot.</p>
        </Card>
      ) : (
        <div className="space-y-2">
          {filteredSnapshots.map(snap => {
            const userNames = (() => { try { return JSON.parse(snap.user_names || "[]"); } catch { return []; } })();
            return (
              <Card key={snap.id} className="p-4 bg-white/95 shadow-sm border border-slate-100">
                <div className="flex items-center gap-4 flex-wrap">
                  {/* Data */}
                  <div className="flex-shrink-0 text-center">
                    <div className="w-14 h-14 rounded-lg bg-blue-50 flex flex-col items-center justify-center">
                      <p className="text-lg font-bold text-blue-700">{new Date(snap.snapshot_date).getDate()}</p>
                      <p className="text-xs text-blue-500">{new Date(snap.snapshot_date).toLocaleDateString("pt-PT", { month: "short" })}</p>
                    </div>
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-[200px]">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge className={INVENTORY_TYPE_META[snap.inventory_type]?.color}>
                        {INVENTORY_TYPE_META[snap.inventory_type]?.label}
                      </Badge>
                      <Badge className={SNAPSHOT_STATUS_META[snap.status]?.color}>
                        {SNAPSHOT_STATUS_META[snap.status]?.label}
                      </Badge>
                      {snap.is_protected && <Lock className="w-3.5 h-3.5 text-slate-500" />}
                      {snap.session_number && <span className="font-mono text-xs text-slate-400">{snap.session_number}</span>}
                    </div>
                    <p className="text-xs text-slate-400 mt-1">
                      {snap.snapshot_time} · {snap.corridor || "Todos"} {snap.terminal ? `· ${snap.terminal}` : ""} · {userNames.join(", ") || snap.created_by_name}
                    </p>
                  </div>

                  {/* KPIs rápidos */}
                  <div className="flex items-center gap-3 text-sm">
                    <div className="text-center"><p className="font-bold text-blue-700">{snap.total_seals}</p><p className="text-xs text-slate-400">Total</p></div>
                    <div className="text-center"><p className="font-bold text-emerald-700">{snap.confirmed}</p><p className="text-xs text-slate-400">Confirm.</p></div>
                    <div className="text-center"><p className="font-bold text-amber-600">{snap.pending}</p><p className="text-xs text-slate-400">Pend.</p></div>
                    <div className="text-center"><p className="font-bold text-red-600">{snap.not_found}</p><p className="text-xs text-slate-400">N/Enc.</p></div>
                  </div>

                  {/* Acções */}
                  <div className="flex gap-1">
                    <Button size="sm" variant="outline" onClick={() => handleView(snap)}>
                      <Eye className="w-3.5 h-3.5 mr-1" />Ver
                    </Button>
                    {isAdmin && snap.is_protected && (
                      <Button size="sm" variant="outline" onClick={() => handleCorrect(snap)} className="border-amber-400 text-amber-700 hover:bg-amber-50">
                        <Edit3 className="w-3.5 h-3.5 mr-1" />Corrigir
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Dialogs */}
      <SnapshotDetailDialog snapshot={selectedSnapshot} open={detailOpen} onOpenChange={setDetailOpen} />
      <SnapshotCompareDialog open={compareOpen} onOpenChange={setCompareOpen} inventoryType={filterType === "diario" ? "diario" : "geral"} />
      <SnapshotCorrectionDialog
        snapshot={correctionSnapshot}
        user={user}
        open={correctionOpen}
        onOpenChange={setCorrectionOpen}
        onCorrected={handleCorrected}
      />
    </div>
  );
}