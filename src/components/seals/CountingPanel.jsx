import { useState, useEffect, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Loader2, ScanLine, CheckCircle, AlertTriangle, Search, Lock, Package, XCircle, Copy, FileDown, Eye } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useUserPermissions } from "@/lib/permissions";
import QRScannerDialog from "@/components/equipment/QRScannerDialog";
import { findSealByQR, findSealByQRAsync } from "@/lib/qrValidation";
import { validateSeal, calculateDaysSinceValidation, isInventoryFinalized, INVENTORY_LOCKED_MSG } from "@/lib/sealInventory";
import { createSnapshot } from "@/lib/inventorySnapshot";
import { logAction } from "@/lib/auditTracker";
import ValidatedSealsTable from "@/components/seals/ValidatedSealsTable";
import * as XLSX from "xlsx";

const EXIT_STATES = ["perdido", "furtado", "inutilizado", "destruido", "saida", "danificados-totalidade"];

export default function CountingPanel({ session, onClose, readOnly: readOnlyProp }) {
  const [scanOpen, setScanOpen] = useState(false);
  const [manualSearch, setManualSearch] = useState("");
  const [foundSeals, setFoundSeals] = useState([]);
  const [duplicateCount, setDuplicateCount] = useState(0);
  const [qrNotFound, setQrNotFound] = useState([]);
  const [lastScan, setLastScan] = useState(null);
  const [notFoundOptions, setNotFoundOptions] = useState(null);
  const [registerSeal, setRegisterSeal] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [finalizeConfirm, setFinalizeConfirm] = useState(false);
  const readOnly = readOnlyProp || isInventoryFinalized(session);
  const queryClient = useQueryClient();
  const { user } = useUserPermissions();
  const foundListRef = useRef(null);

  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const updateSealMutation = useMutation({ mutationFn: ({ id, data }) => base44.entities.Equipment.update(id, data) });
  const createSealMutation = useMutation({ mutationFn: (d) => base44.entities.Equipment.create(d) });
  const createMovementMutation = useMutation({ mutationFn: (d) => base44.entities.SealMovement.create(d) });
  const createDivergenceMutation = useMutation({ mutationFn: (d) => base44.entities.SealDivergence.create(d) });
  const updateSessionMutation = useMutation({ mutationFn: ({ id, data }) => base44.entities.SealInventorySession.update(id, data) });

  // Load previously confirmed seals for this session date
  useEffect(() => {
    const confirmed = equipment.filter(e =>
      e.physical_status === "confirmado" && e.last_physical_confirmation_date && session.date &&
      new Date(e.last_physical_confirmation_date).toISOString().split("T")[0] === session.date
    );
    setFoundSeals(confirmed.map(e => ({
      id: e.id, number: e.equipment_number, qr_code: e.qr_code, type: e.seal_type,
      location: e.current_location || e.location, supplier: e.supplier, model: e.model,
      corridor: e.corridor, entry_date: e.entry_date,
    })));
  }, [equipment, session]);

  // Base de Dados de Selos = fonte oficial
  const baseSeals = session.location && session.location !== "Geral"
    ? equipment.filter(e => (e.current_location || e.location) === session.location)
    : equipment;
  const baseTotal = baseSeals.length;
  const validados = foundSeals.length;
  const naoEncontrados = Math.max(0, baseTotal - validados);
  const progress = baseTotal > 0 ? Math.round((validados / baseTotal) * 100) : 0;

  // Normalizar selos validados para a tabela (enriquecer com status do equipamento)
  const validatedSeals = foundSeals.map(f => {
    const eq = equipment.find(e => e.id === f.id) || {};
    return {
      id: f.id,
      equipment_number: f.number,
      model: f.model || eq.model,
      seal_type: f.type || eq.seal_type,
      supplier: f.supplier || eq.supplier,
      corridor: f.corridor || eq.corridor,
      status: eq.status,
      current_location: f.location || eq.current_location || eq.location,
      location: f.location,
      entry_date: f.entry_date || eq.entry_date,
    };
  });

  // SCAN → CONSULTAR BASE DE DADOS DE SELOS (tempo real) → VALIDAR
  const handleScan = async (raw) => {
    setScanOpen(false);
    const trimmed = raw.trim();
    if (!trimmed) return;

    setScanning(true);
    try {
      // 1) Consulta em tempo real à Base de Dados de Selos (fonte única de verdade)
      let seal = await findSealByQRAsync(trimmed);
      // 2) Fallback na lista em memória (caso a consulta online falhe)
      if (!seal) seal = findSealByQR(trimmed, equipment);

      if (seal) {
        // QR existe na base — verificar duplicação na sessão actual
        if (foundSeals.some(f => f.id === seal.id)) {
          setDuplicateCount(prev => prev + 1);
          setLastScan({ type: "duplicate", seal: { number: seal.equipment_number, type: seal.seal_type } });
          toast.warning("DUPLICADO — ESTE SELO JÁ FOI CONTABILIZADO NESTE INVENTÁRIO.");
          return;
        }
        // Validar selo → contar +1 automaticamente
        await confirmSeal(seal);
      } else {
        // QR NÃO CADASTRADO — não contar
        setQrNotFound(prev => [...prev, { qr_code: trimmed, timestamp: new Date().toISOString() }]);
        setLastScan({ type: "not_found", qr: trimmed });
        setNotFoundOptions({ qr_code: trimmed });
        toast.error("SELO NÃO ENCONTRADO NA BASE DE DADOS");
      }
    } finally {
      setScanning(false);
    }
  };

  const handleManualSearch = () => {
    const trimmed = manualSearch.trim();
    if (!trimmed) return;
    handleScan(trimmed);
    setManualSearch("");
  };

  const confirmSeal = async (seal) => {
    try {
      const sessionLocation = session.location !== "Geral" ? session.location : (seal.current_location || seal.location || "");
      const daysBefore = calculateDaysSinceValidation(seal);

      // Validar selo: cria registo permanente + atualiza Base de Selos + cadeia de custódia
      const result = await validateSeal(seal, user, sessionLocation, "geral", {
        qrCodeRead: seal.qr_code || seal.equipment_number,
        sessionId: session.id, sessionNumber: session.session_number,
      });

      // Selo já validado hoje (em qualquer inventário)
      if (result.alreadyValidatedToday) {
        setDuplicateCount(prev => prev + 1);
        setLastScan({ type: "duplicate", seal: { number: seal.equipment_number, type: seal.seal_type } });
        toast.warning(`DUPLICADO — ESTE SELO JÁ FOI VALIDADO HOJE por ${result.validation.user_name || "outro utilizador"}.`);
        return;
      }

      const foundSeal = {
        id: seal.id, number: seal.equipment_number, qr_code: seal.qr_code,
        type: seal.seal_type, location: sessionLocation || seal.current_location || seal.location,
        supplier: seal.supplier, model: seal.model, corridor: seal.corridor, entry_date: seal.entry_date,
      };
      setFoundSeals(prev => [...prev, foundSeal]);
      setLastScan({ type: "valid", seal: foundSeal, count: validados + 1, daysBefore });
      toast.success(`SELO VALIDADO — ${seal.equipment_number} (Contagem: ${validados + 1})`);
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      queryClient.invalidateQueries({ queryKey: ["sealValidations"] });
      setTimeout(() => foundListRef.current?.scrollTo({ top: foundListRef.current.scrollHeight, behavior: "smooth" }), 100);
    } catch {
      toast.error("Erro ao confirmar selo");
    }
  };

  const handleRegisterDivergence = async (qr_code) => {
    try {
      await createDivergenceMutation.mutateAsync({
        session_id: session.id, session_number: session.session_number,
        seal_number: qr_code, divergence_type: "fisico_nao_cadastrado",
        description: `QR Code ${qr_code} escaneado fisicamente mas não cadastrado na Base de Dados de Selos`,
        found_location: session.location, status: "pendente", corridor: session.corridor,
      });
      setNotFoundOptions(null);
      queryClient.invalidateQueries({ queryKey: ["sealDivergences"] });
      toast.success("Divergência registada");
    } catch {
      toast.error("Erro ao registar divergência");
    }
  };

  const handleRegisterNew = async (data) => {
    try {
      const qrCode = data.qr_code || `SGM-SL-${data.equipment_number}`;
      // Cadastrar na Base de Dados de Selos — NÃO contar como inventário válido
      const newSeal = await createSealMutation.mutateAsync({
        name: data.equipment_number, equipment_number: data.equipment_number, qr_code: qrCode,
        seal_type: data.seal_type, supplier: data.supplier || "NUCTECH",
        corridor: data.corridor || session.corridor || "Norte",
        current_location: session.location !== "Geral" ? session.location : "",
        status: "disponivel", physical_status: "confirmado",
        last_physical_confirmation_date: new Date().toISOString(),
        confirmed_by: user?.full_name, entry_date: new Date().toISOString().split("T")[0],
        notes: `Cadastrado durante reconciliação — ${session.session_number}`,
      });
      await createMovementMutation.mutateAsync({
        seal_id: newSeal.id, seal_number: data.equipment_number, qr_code: qrCode,
        movement_type: "entrada", from_location: "",
        to_location: session.location !== "Geral" ? session.location : "",
        previous_state: "", new_state: "disponivel",
        user_id: user?.id, user_name: user?.full_name,
        date: new Date().toISOString(),
        reason: `Cadastrado durante reconciliação — ${session.session_number}`,
        corridor: newSeal.corridor,
      });
      setRegisterSeal(null);
      setNotFoundOptions(null);
      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      toast.success(`Selo ${data.equipment_number} cadastrado na Base de Dados de Selos (não contabilizado no inventário)`);
    } catch {
      toast.error("Erro ao cadastrar selo");
    }
  };

  const handleFinalize = async () => {
    const foundIds = new Set(foundSeals.map(f => f.id));
    const notFound = baseSeals.filter(e => !foundIds.has(e.id) && !EXIT_STATES.includes(e.status));
    const nowISO = new Date().toISOString();

    try {
      await updateSessionMutation.mutateAsync({
        id: session.id,
        data: {
          seals_expected: baseTotal, seals_found: validados,
          seals_not_found: notFound.length, seals_new: qrNotFound.length,
          divergence_count: notFound.length + qrNotFound.length,
          status: "finalizado",
          finalized_at: nowISO,
          finalized_by: user?.full_name || "",
          finalized_by_id: user?.id || "",
          finalized_result: `Base: ${baseTotal} | Encontrados: ${validados} | Não encontrados: ${notFound.length} | QR não cadastrados: ${qrNotFound.length} | Duplicados: ${duplicateCount}`,
          total_assets_inventoried: baseTotal,
          closed_at: nowISO,
          closed_by: user?.full_name || "",
        },
      });

      // Divergências para selos da base não encontrados
      for (const seal of notFound) {
        await createDivergenceMutation.mutateAsync({
          session_id: session.id, session_number: session.session_number,
          seal_id: seal.id, seal_number: seal.equipment_number,
          divergence_type: "nao_encontrado",
          description: `Selo não encontrado durante inventário em ${session.location}`,
          expected_location: seal.current_location || seal.location,
          responsible_id: seal.responsible_id, responsible_name: seal.responsible_name,
          status: "pendente", corridor: seal.corridor,
        });
        await updateSealMutation.mutateAsync({
          id: seal.id, data: { physical_status: "sem_confirmacao" },
        });
      }

      queryClient.invalidateQueries({ queryKey: ["equipment"] });
      queryClient.invalidateQueries({ queryKey: ["sealInventorySessions"] });
      queryClient.invalidateQueries({ queryKey: ["sealDivergences"] });
      queryClient.invalidateQueries({ queryKey: ["sealValidations"] });

      // Criar snapshot histórico protegido
      try {
        await createSnapshot({
          inventoryType: "geral",
          user,
          corridor: session.corridor || "",
          terminal: session.location !== "Geral" ? session.location : "",
          sessionId: session.id,
          sessionNumber: session.session_number,
          equipment: baseSeals,
          validations: [],
          observations: `Inventário Geral — ${session.session_number} — ${session.location}. Base: ${baseTotal} | Encontrados: ${validados} | Não encontrados: ${notFound.length}`,
        });
        try {
          await logAction("inventory_general_conclude", "SealReconciliation", session.id, session.session_number, null, { base: baseTotal, encontrados: validados, nao_encontrados: notFound.length }, 0);
        } catch {}
        queryClient.invalidateQueries({ queryKey: ["inventorySnapshots"] });
      } catch (err) {
        console.error("Erro ao criar snapshot:", err);
      }

      toast.success(`Inventário finalizado! TOTAL NA BASE: ${baseTotal} | ENCONTRADOS: ${validados} | NÃO ENCONTRADOS: ${notFound.length} | QR NÃO CADASTRADOS: ${qrNotFound.length} | DUPLICADOS: ${duplicateCount}`);
      setFinalizeConfirm(false);
      onClose();
    } catch (err) {
      console.error("Erro ao finalizar inventário:", err);
      const msg = err?.message || err?.error || "Erro ao finalizar inventário. Verifique as suas permissões.";
      toast.error(msg);
    }
  };

  const handleExport = () => {
    const rows = validatedSeals.map(s => ({
      "Nº Selo": s.equipment_number || "",
      "Tipo": s.seal_type || "",
      "Fabricante": s.supplier || "",
      "Modelo": s.model || "",
      "Corredor": s.corridor || "",
      "Localização": s.current_location || s.location || "",
      "Estado": s.status || "",
    }));
    const summary = [{
      "Inventário": session.session_number,
      "Data": session.date,
      "Localização": session.location,
      "Responsável": session.responsible_name,
      "Total na Base": baseTotal,
      "Encontrados": validados,
      "Não Encontrados": naoEncontrados,
      "QR Não Cadastrados": qrNotFound.length,
      "Duplicados": duplicateCount,
      "Finalizado por": session.finalized_by || "",
      "Finalizado em": session.finalized_at ? new Date(session.finalized_at).toLocaleString("pt-PT") : "",
    }];
    const ws1 = XLSX.utils.json_to_sheet(summary);
    const ws2 = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ "Info": "Nenhum selo validado" }]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws1, "Resumo");
    XLSX.utils.book_append_sheet(wb, ws2, "Selos Validados");
    XLSX.writeFile(wb, `Inventario_${session.session_number}.xlsx`);
    toast.success("Relatório exportado");
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100">
        <div className="flex items-center justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-bold text-slate-800">{session.session_number}</h2>
              <Badge className={cn(readOnly ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700")}>
                {readOnly ? "Finalizado" : "Em Contagem"}
              </Badge>
            </div>
            <p className="text-sm text-slate-500">{session.location} · {session.responsible_name}</p>
            {readOnly && session.finalized_at && (
              <p className="text-xs text-slate-400 mt-0.5">
                Finalizado por {session.finalized_by || "—"} em {new Date(session.finalized_at).toLocaleString("pt-PT")}
              </p>
            )}
          </div>
          <div className="flex gap-2">
            {readOnly && (
              <Button variant="outline" onClick={handleExport} className="border-blue-400 text-blue-700 hover:bg-blue-50">
                <FileDown className="w-4 h-4 mr-2" />Exportar Relatório
              </Button>
            )}
            <Button variant="outline" onClick={onClose}>Voltar</Button>
            {!readOnly && (
              <Button onClick={() => setFinalizeConfirm(true)} disabled={updateSessionMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700">
                <Lock className="w-4 h-4 mr-2" />
                Finalizar Inventário
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Locked banner for finalized inventories */}
      {readOnly && (
        <div className="bg-emerald-50 border-2 border-emerald-300 rounded-xl p-4 flex items-start gap-3">
          <Lock className="w-5 h-5 text-emerald-600 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-emerald-700 text-sm">INVENTÁRIO FINALIZADO</p>
            <p className="text-sm text-emerald-600 mt-0.5">{INVENTORY_LOCKED_MSG}</p>
            {session.final_result && (
              <p className="text-xs text-slate-500 mt-2 font-mono">{session.final_result}</p>
            )}
          </div>
        </div>
      )}

      {/* Real-time Dashboard */}
      <div className="bg-gradient-to-r from-blue-600 to-blue-700 rounded-xl p-4 text-white">
        <div className="grid grid-cols-3 md:grid-cols-6 gap-4">
          <div><p className="text-2xl font-bold">{baseTotal}</p><p className="text-xs text-blue-100">Total na Base</p></div>
          <div><p className="text-2xl font-bold text-emerald-300">{validados}</p><p className="text-xs text-blue-100">Validados</p></div>
          <div><p className="text-2xl font-bold text-yellow-300">{naoEncontrados}</p><p className="text-xs text-blue-100">Não Encontrados</p></div>
          <div><p className="text-2xl font-bold text-red-300">{qrNotFound.length}</p><p className="text-xs text-blue-100">QR Não Cadastrados</p></div>
          <div><p className="text-2xl font-bold text-cyan-300">{duplicateCount}</p><p className="text-xs text-blue-100">Duplicados</p></div>
          <div><p className="text-2xl font-bold">{progress}%</p><p className="text-xs text-blue-100">Progresso</p></div>
        </div>
        <div className="mt-3 h-2 bg-blue-800/50 rounded-full overflow-hidden">
          <div className="h-full bg-emerald-400 rounded-full transition-all duration-300" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {/* Last scan feedback */}
      {lastScan && (
        <div className={cn("rounded-xl p-4 border-2 transition-all",
          lastScan.type === "valid" ? "bg-emerald-50 border-emerald-300" :
          lastScan.type === "duplicate" ? "bg-blue-50 border-blue-300" :
          "bg-red-50 border-red-300"
        )}>
          {lastScan.type === "valid" && (
            <div className="flex items-start gap-3">
              <CheckCircle className="w-6 h-6 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div className="flex-1">
                <p className="font-bold text-emerald-700">✅ SELO VALIDADO</p>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-2 mt-2 text-sm">
                  <div><span className="text-slate-500 text-xs">Número:</span> <span className="font-mono font-bold">{lastScan.seal.number}</span></div>
                  <div><span className="text-slate-500 text-xs">Tipo:</span> {lastScan.seal.type}</div>
                  <div><span className="text-slate-500 text-xs">Localização:</span> {lastScan.seal.location || "—"}</div>
                  <div><span className="text-slate-500 text-xs">Fabricante:</span> {lastScan.seal.supplier || "—"}</div>
                </div>
                <p className="mt-2 text-sm font-bold text-emerald-700">CONTAGEM ATUAL: {lastScan.count}</p>
              </div>
            </div>
          )}
          {lastScan.type === "duplicate" && (
            <div className="flex items-center gap-3">
              <Copy className="w-6 h-6 text-blue-600 flex-shrink-0" />
              <div>
                <p className="font-bold text-blue-700">⚠️ DUPLICADO — ESTE SELO JÁ FOI CONTABILIZADO NESTE INVENTÁRIO.</p>
                <p className="text-sm text-slate-600">Este selo já foi validado neste inventário.</p>
                <p className="text-sm text-slate-500">Selo: <span className="font-mono font-bold">{lastScan.seal.number}</span> — Contagem mantida em {validados}</p>
              </div>
            </div>
          )}
          {lastScan.type === "not_found" && (
            <div className="flex items-center gap-3">
              <XCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
              <div>
                <p className="font-bold text-red-700">❌ SELO NÃO ENCONTRADO NA BASE DE DADOS</p>
                <p className="text-sm text-slate-600">QR Code <span className="font-mono font-bold">{lastScan.qr}</span> não está cadastrado.</p>
                <p className="text-sm text-slate-500">Não contabilizado. Contagem mantida em {validados}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Scan controls — hidden in read-only mode */}
      {!readOnly && (
      <div className="bg-white/90 rounded-xl p-4 shadow-sm border border-slate-100 space-y-3">
        {scanning && (
          <div className="flex items-center justify-center gap-2 py-2 text-blue-700 bg-blue-50 rounded-lg">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm font-medium">A consultar a Base de Dados de Selos...</span>
          </div>
        )}
        <Button onClick={() => setScanOpen(true)} disabled={scanning} className="w-full bg-purple-600 hover:bg-purple-700 h-14 text-base">
          <ScanLine className="w-6 h-6 mr-2" />ESCANEAR QR CODE
        </Button>
        <div className="flex gap-2">
          <Input
            value={manualSearch}
            onChange={e => setManualSearch(e.target.value)}
            onKeyDown={e => e.key === "Enter" && handleManualSearch()}
            placeholder="Ou digite o número/QR Code do selo..."
            className="flex-1"
          />
          <Button onClick={handleManualSearch} variant="outline" disabled={scanning}>
            {scanning ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Search className="w-4 h-4 mr-1.5" />}Validar
          </Button>
        </div>
      </div>
      )}

      {/* Reconciliation summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-emerald-50 rounded-xl p-3 border border-emerald-100">
          <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-emerald-500" /><p className="text-xs text-slate-600">Encontrados</p></div>
          <p className="text-xl font-bold text-emerald-700 mt-1">{validados}</p>
        </div>
        <div className="bg-yellow-50 rounded-xl p-3 border border-yellow-100">
          <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-yellow-500" /><p className="text-xs text-slate-600">Não Encontrados</p></div>
          <p className="text-xl font-bold text-yellow-700 mt-1">{naoEncontrados}</p>
        </div>
        <div className="bg-red-50 rounded-xl p-3 border border-red-100">
          <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-red-500" /><p className="text-xs text-slate-600">QR Não Cadastrados</p></div>
          <p className="text-xl font-bold text-red-700 mt-1">{qrNotFound.length}</p>
        </div>
        <div className="bg-blue-50 rounded-xl p-3 border border-blue-100">
          <div className="flex items-center gap-2"><div className="w-2.5 h-2.5 rounded-full bg-blue-500" /><p className="text-xs text-slate-600">Duplicados</p></div>
          <p className="text-xl font-bold text-blue-700 mt-1">{duplicateCount}</p>
        </div>
      </div>

      {/* Tabela de dados validados */}
      <ValidatedSealsTable seals={validatedSeals} />

      {/* QR Scanner — hidden in read-only mode */}
      {!readOnly && (
        <QRScannerDialog open={scanOpen} onClose={() => setScanOpen(false)} onScan={handleScan} />
      )}

      {/* Finalization confirmation dialog */}
      <Dialog open={finalizeConfirm} onOpenChange={setFinalizeConfirm}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-emerald-700">
              <Lock className="w-5 h-5" />Finalizar Inventário
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
              <p className="font-bold mb-1">Atenção: acção irreversível</p>
              <p>Ao finalizar, o inventário <strong>{session.session_number}</strong> será permanentemente bloqueado. Não será possível reabrir, modificar resultados, adicionar ou remover selos.</p>
              <p className="mt-2">Para uma nova contagem, deverá criar um novo inventário.</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="bg-blue-50 rounded-lg p-2 text-center"><p className="font-bold text-blue-700 text-lg">{baseTotal}</p><p className="text-xs text-slate-500">Total na Base</p></div>
              <div className="bg-emerald-50 rounded-lg p-2 text-center"><p className="font-bold text-emerald-700 text-lg">{validados}</p><p className="text-xs text-slate-500">Validados</p></div>
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <Button variant="outline" onClick={() => setFinalizeConfirm(false)}>Cancelar</Button>
              <Button onClick={handleFinalize} disabled={updateSessionMutation.isPending} className="bg-emerald-600 hover:bg-emerald-700">
                {updateSessionMutation.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Confirmar Finalização
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Not found options — hidden in read-only mode */}
      {!readOnly && notFoundOptions && (
        <Dialog open={true} onOpenChange={() => setNotFoundOptions(null)}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-red-700">
                <XCircle className="w-5 h-5" />QR NÃO CADASTRADO NA BASE DE DADOS
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <div className="bg-red-50 rounded-lg p-3 text-sm text-red-700">
                <p>QR Code <span className="font-mono font-bold">{notFoundOptions.qr_code}</span> não está cadastrado na Base de Dados de Selos.</p>
                <p className="mt-1 text-xs">Este selo não foi contabilizado no inventário.</p>
              </div>
              <p className="text-sm text-slate-600 font-medium">O que deseja fazer?</p>
              <div className="flex gap-3">
                <Button onClick={() => { setRegisterSeal({ number: notFoundOptions.qr_code, qr_code: notFoundOptions.qr_code }); setNotFoundOptions(null); }} className="flex-1 bg-blue-600 hover:bg-blue-700">
                  <Package className="w-4 h-4 mr-2" />Cadastrar Selo
                </Button>
                <Button onClick={() => handleRegisterDivergence(notFoundOptions.qr_code)} variant="outline" className="flex-1 border-amber-400 text-amber-700 hover:bg-amber-50">
                  <AlertTriangle className="w-4 h-4 mr-2" />Registrar Divergência
                </Button>
              </div>
              <Button onClick={() => setNotFoundOptions(null)} variant="ghost" className="w-full">Fechar</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {/* Register new seal — hidden in read-only mode */}
      {!readOnly && registerSeal && (
        <RegisterSealDialog
          sealData={registerSeal}
          onClose={() => setRegisterSeal(null)}
          onRegister={handleRegisterNew}
        />
      )}
    </div>
  );
}

function RegisterSealDialog({ sealData, onClose, onRegister }) {
  const [data, setData] = useState({
    equipment_number: sealData.number || "",
    qr_code: sealData.qr_code || "",
    seal_type: "",
    supplier: "NUCTECH",
    corridor: "",
  });

  return (
    <Dialog open={true} onOpenChange={onClose}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-amber-700">
            <AlertTriangle className="w-5 h-5" />CADASTRAR SELO NA BASE DE DADOS
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={(e) => { e.preventDefault(); onRegister(data); }} className="space-y-3">
          <div className="bg-amber-50 rounded-lg p-3 text-xs text-amber-700">
            <p>Este QR Code não existe na Base de Dados de Selos.</p>
            <p className="mt-1">Pode cadastrá-lo agora — será adicionado à base mas <strong>não contabilizado</strong> neste inventário.</p>
          </div>
          <div>
            <Label>Número do Selo</Label>
            <Input value={data.equipment_number} onChange={e => setData(d => ({ ...d, equipment_number: e.target.value }))} required />
          </div>
          <div>
            <Label>QR Code</Label>
            <Input value={data.qr_code} onChange={e => setData(d => ({ ...d, qr_code: e.target.value }))} placeholder="Ou será gerado automaticamente" />
          </div>
          <div>
            <Label>Tipo</Label>
            <Select value={data.seal_type} onValueChange={v => setData(d => ({ ...d, seal_type: v }))}>
              <SelectTrigger><SelectValue placeholder="Seleccionar tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Granel">Granel</SelectItem>
                <SelectItem value="Contentor">Contentor</SelectItem>
                <SelectItem value="Combustivel">Combustivel</SelectItem>
                <SelectItem value="Master">Master</SelectItem>
                <SelectItem value="Slave">Slave</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Fabricante</Label>
            <Select value={data.supplier} onValueChange={v => setData(d => ({ ...d, supplier: v }))}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="NUCTECH">NUCTECH</SelectItem>
                <SelectItem value="JOINTECH">JOINTECH</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <Label>Corredor</Label>
            <Select value={data.corridor} onValueChange={v => setData(d => ({ ...d, corridor: v }))}>
              <SelectTrigger><SelectValue placeholder="Seleccionar corredor" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="Norte">Norte</SelectItem>
                <SelectItem value="Centro">Centro</SelectItem>
                <SelectItem value="Sul">Sul</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancelar</Button>
            <Button type="submit" className="bg-blue-600 hover:bg-blue-700">
              <Package className="w-4 h-4 mr-2" />Cadastrar na Base
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}