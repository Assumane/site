import { useState, useRef, useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import {
  ScanLine, CheckCircle, Search, Loader2, MapPin,
  XCircle, Copy, Calendar, History,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useUserPermissions } from "@/lib/permissions";
import QRScannerDialog from "@/components/equipment/QRScannerDialog";
import { findSealByQR, findSealByQRAsync } from "@/lib/qrValidation";
import {
  validateSeal, calculateDaysSinceValidation,
  formatValidationDate,
} from "@/lib/sealInventory";
import { createSnapshot, checkSnapshotExists } from "@/lib/inventorySnapshot";
import { logAction } from "@/lib/auditTracker";
import ValidatedSealsTable from "@/components/seals/ValidatedSealsTable";

export default function DailyInventoryPanel() {
  const [scanOpen, setScanOpen] = useState(false);
  const [manualSearch, setManualSearch] = useState("");
  const [selectedLocation, setSelectedLocation] = useState("");
  const [scanning, setScanning] = useState(false);
  const [lastScan, setLastScan] = useState(null);
  const [todayValidations, setTodayValidations] = useState([]);
  const [concluding, setConcluding] = useState(false);
  const [snapshotExists, setSnapshotExists] = useState(false);
  const queryClient = useQueryClient();
  const { user } = useUserPermissions();
  const listRef = useRef(null);

  const { data: equipment = [] } = useQuery({
    queryKey: ["equipment"],
    queryFn: () => base44.entities.Equipment.list(),
  });

  const { data: validations = [] } = useQuery({
    queryKey: ["sealValidations", "diario"],
    queryFn: () => base44.entities.SealValidation.list("-validation_date", 100),
  });

  // Locais únicos para o selector
  const locations = [...new Set(equipment.map(e => e.current_location || e.location).filter(Boolean))].sort();

  const todayStr = new Date().toISOString().split("T")[0];
  const todayCount = todayValidations.length;

  // Normalizar validações para a tabela (enriquecer com dados do equipamento)
  const validatedSeals = todayValidations.map(v => {
    const eq = equipment.find(e => e.id === v.seal_id) || {};
    return {
      id: v.seal_id,
      equipment_number: v.seal_number,
      model: eq.model,
      seal_type: v.type || eq.seal_type,
      supplier: v.supplier || eq.supplier,
      corridor: v.corridor || eq.corridor,
      status: eq.status,
      current_location: v.location || eq.current_location || eq.location,
      location: v.location,
      entry_date: eq.entry_date,
      validation_time: v.time,
    };
  });

  // Verificar se já existe snapshot diário para hoje
  useEffect(() => {
    checkSnapshotExists(todayStr, "diario", user?.data?.corridor).then(snap => {
      setSnapshotExists(!!snap);
    });
  }, [todayStr, user]);

  const handleConclude = async () => {
    if (todayCount === 0) {
      toast.error("Nenhum selo validado hoje. Valide pelo menos um selo antes de concluir.");
      return;
    }
    setConcluding(true);
    try {
      const existing = await checkSnapshotExists(todayStr, "diario", user?.data?.corridor);
      if (existing) {
        toast.warning("Já existe um snapshot do Inventário Diário para hoje.");
        setSnapshotExists(true);
        return;
      }
      await createSnapshot({
        inventoryType: "diario",
        user,
        corridor: user?.data?.corridor || "",
        terminal: selectedLocation || "",
        equipment,
        validations,
        observations: `Inventário Diário concluído por ${user?.full_name} — ${todayCount} selo(s) validado(s)`,
      });
      try {
        await logAction("inventory_daily_conclude", "SealReconciliation", null, "Inventário Diário", null, { selos_validados: todayCount, data: todayStr }, 0);
      } catch {}
      setSnapshotExists(true);
      queryClient.invalidateQueries({ queryKey: ["inventorySnapshots"] });
      toast.success("Inventário Diário concluído! Snapshot histórico criado e protegido.");
    } catch (err) {
      console.error(err);
      toast.error("Erro ao concluir inventário diário.");
    } finally {
      setConcluding(false);
    }
  };

  const handleScan = async (raw) => {
    setScanOpen(false);
    const trimmed = raw.trim();
    if (!trimmed) return;

    setScanning(true);
    try {
      let seal = await findSealByQRAsync(trimmed);
      if (!seal) seal = findSealByQR(trimmed, equipment);

      if (seal) {
        // Verificar duplicado na sessão de hoje
        if (todayValidations.some(v => v.seal_id === seal.id)) {
          setLastScan({ type: "duplicate", seal: { number: seal.equipment_number, type: seal.seal_type } });
          toast.warning("DUPLICADO — ESTE SELO JÁ FOI VALIDADO HOJE.");
          return;
        }

        const daysBefore = calculateDaysSinceValidation(seal);
        const result = await validateSeal(seal, user, selectedLocation, "diario", { qrCodeRead: trimmed });

        // Selo já validado hoje (em qualquer inventário)
        if (result.alreadyValidatedToday) {
          setLastScan({ type: "duplicate", seal: { number: seal.equipment_number, type: seal.seal_type } });
          toast.warning(`DUPLICADO — ESTE SELO JÁ FOI VALIDADO HOJE por ${result.validation.user_name || "outro utilizador"}.`);
          return;
        }

        const validationRecord = {
          seal_id: seal.id,
          seal_number: seal.equipment_number,
          qr_code: seal.qr_code,
          type: seal.seal_type,
          supplier: seal.supplier,
          corridor: seal.corridor,
          location: selectedLocation || seal.current_location || seal.location,
          days_before: daysBefore,
          time: new Date().toTimeString().slice(0, 5),
        };
        setTodayValidations(prev => [...prev, validationRecord]);
        setLastScan({ type: "valid", seal: validationRecord, daysBefore });
        toast.success(`SELO VALIDADO — ${seal.equipment_number}`);
        queryClient.invalidateQueries({ queryKey: ["equipment"] });
        queryClient.invalidateQueries({ queryKey: ["sealValidations"] });
        setTimeout(() => listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }), 100);
      } else {
        setLastScan({ type: "not_found", qr: trimmed });
        toast.error("SELO NÃO ENCONTRADO NA BASE DE DADOS");
      }
    } catch (err) {
      toast.error("Erro ao validar selo");
      console.error(err);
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

  return (
    <div className="space-y-4">
      {/* Header do Inventário Diário */}
      <Card className="p-4 bg-white/95">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h2 className="font-bold text-slate-800 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-blue-600" />
              Inventário Diário — {new Date().toLocaleDateString("pt-PT")}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Validação física diária de selos · {user?.full_name}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge className="bg-emerald-100 text-emerald-700 text-sm">
              <CheckCircle className="w-3.5 h-3.5 mr-1" />
              {todayCount} selo(s) validado(s) hoje
            </Badge>
            <Button
              onClick={handleConclude}
              disabled={concluding || todayCount === 0 || snapshotExists}
              className="bg-emerald-600 hover:bg-emerald-700"
            >
              {concluding ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-1.5" />}
              {snapshotExists ? "Snapshot Criado" : "Concluir Inventário"}
            </Button>
          </div>
        </div>
      </Card>

      {/* Selector de localização */}
      <Card className="p-4 bg-white/95">
        <div className="space-y-2">
          <Label className="flex items-center gap-1.5 text-sm font-medium text-slate-700">
            <MapPin className="w-4 h-4 text-blue-600" />Localização de validação
          </Label>
          <Select value={selectedLocation} onValueChange={setSelectedLocation}>
            <SelectTrigger><SelectValue placeholder="Seleccionar localização..." /></SelectTrigger>
            <SelectContent>
              {locations.map(loc => (
                <SelectItem key={loc} value={loc}>{loc}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </Card>

      {/* Controlos de scan */}
      <Card className="p-4 bg-white/95 space-y-3">
        {scanning && (
          <div className="flex items-center justify-center gap-2 py-2 text-blue-700 bg-blue-50 rounded-lg">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span className="text-sm font-medium">A consultar a Base de Dados de Selos...</span>
          </div>
        )}
        <Button
          onClick={() => setScanOpen(true)}
          disabled={scanning}
          className="w-full bg-purple-600 hover:bg-purple-700 h-14 text-base"
        >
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
      </Card>

      {/* Feedback do último scan */}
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
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2 mt-2 text-sm">
                  <div><span className="text-slate-500 text-xs">Número:</span> <span className="font-mono font-bold">{lastScan.seal.seal_number}</span></div>
                  <div><span className="text-slate-500 text-xs">Tipo:</span> {lastScan.seal.type || "—"}</div>
                  <div><span className="text-slate-500 text-xs">Fabricante:</span> {lastScan.seal.supplier || "—"}</div>
                  <div><span className="text-slate-500 text-xs">Corredor:</span> {lastScan.seal.corridor || "—"}</div>
                  <div><span className="text-slate-500 text-xs">Localização:</span> {lastScan.seal.location || "—"}</div>
                  <div><span className="text-slate-500 text-xs">Dias desde última:</span> {lastScan.daysBefore}</div>
                </div>
              </div>
            </div>
          )}
          {lastScan.type === "duplicate" && (
            <div className="flex items-center gap-3">
              <Copy className="w-6 h-6 text-blue-600 flex-shrink-0" />
              <div>
                <p className="font-bold text-blue-700">⚠️ DUPLICADO — ESTE SELO JÁ FOI VALIDADO HOJE.</p>
                <p className="text-sm text-slate-600">Selo: <span className="font-mono font-bold">{lastScan.seal.number}</span></p>
              </div>
            </div>
          )}
          {lastScan.type === "not_found" && (
            <div className="flex items-center gap-3">
              <XCircle className="w-6 h-6 text-red-600 flex-shrink-0" />
              <div>
                <p className="font-bold text-red-700">❌ SELO NÃO ENCONTRADO NA BASE DE DADOS</p>
                <p className="text-sm text-slate-600">QR Code <span className="font-mono font-bold">{lastScan.qr}</span> não está cadastrado.</p>
              </div>
            </div>
          )}
        </div>
      )}

 {/* Tabela de dados validados */}
      <ValidatedSealsTable seals={validatedSeals} />
      <QRScannerDialog open={scanOpen} onClose={() => setScanOpen(false)} onScan={handleScan} />
    </div>
  );
}