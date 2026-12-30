import { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, Search, Package, Plus, X, AlertCircle, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { toast } from "sonner";
import { UNITS } from "@/lib/rfqUtils";

/**
 * Seletor/pesquisa de peças cadastradas.
 * Pesquisa por: código, nome, categoria, fabricante, modelo, referência, número de stock.
 * Permite cadastrar rapidamente uma peça não existente ("Solicitar cadastro").
 */
export default function PartSearchSelect({ onPartSelected, corridor, currentUser }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showQuickCreate, setShowQuickCreate] = useState(false);
  const [creating, setCreating] = useState(false);
  const containerRef = useRef(null);
  const debounceRef = useRef(null);

  // Quick create form state
  const [newPart, setNewPart] = useState({
    name: "", code: "", category: "", brand: "", model: "", unit: "un", description: ""
  });

  // Close dropdown on outside click
  useEffect(() => {
    const handler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setShowDropdown(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  // Debounced search
  const runSearch = useCallback(async (q) => {
    if (!q || q.trim().length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const regex = { $regex: q.trim(), $options: "i" };
      const page = await base44.entities.Part.filter(
        { $or: [
          { name: regex },
          { code: regex },
          { category: regex },
          { brand: regex },
          { model: regex },
          { manufacturer_code: regex },
          { serial_number: { $exists: false } },
        ]},
        { limit: 25, sort: "name" }
      );
      // Filtro secundário por serial_number (caso exista) — o $or acima pode não cobrir;
      // fazemos filtro client-side adicional sobre os campos disponíveis
      let items = page.items || [];
      const ql = q.trim().toLowerCase();
      items = items.filter(p => {
        const fields = [p.name, p.code, p.category, p.brand, p.model, p.manufacturer_code, p.serial_number, p.subcategory].filter(Boolean);
        return fields.some(f => String(f).toLowerCase().includes(ql));
      });
      setResults(items.slice(0, 25));
    } catch (e) {
      console.error("Erro na pesquisa de peças:", e);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (query.trim().length < 2) {
      setResults([]);
      setShowDropdown(false);
      return;
    }
    debounceRef.current = setTimeout(() => {
      setShowDropdown(true);
      runSearch(query);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [query, runSearch]);

  const handleSelect = (part) => {
    onPartSelected?.(part);
    setQuery("");
    setResults([]);
    setShowDropdown(false);
  };

  const handleQuickCreate = async () => {
    if (!newPart.name || !newPart.name.trim()) {
      toast.error("Indique o nome da peça.");
      return;
    }
    if (!newPart.code || !newPart.code.trim()) {
      toast.error("Indique o código da peça.");
      return;
    }
    setCreating(true);
    try {
      const payload = {
        name: newPart.name.trim(),
        code: newPart.code.trim(),
        category: newPart.category.trim(),
        brand: newPart.brand.trim(),
        model: newPart.model.trim(),
        unit: newPart.unit || "un",
        description: newPart.description.trim(),
        material_type: "peca",
        current_stock: 0,
        min_stock: 0,
        corridor: corridor || "",
        part_status: "activo",
      };
      const created = await base44.entities.Part.create(payload);
      toast.success("Peça cadastrada com sucesso.");
      onPartSelected?.(created);
      setShowQuickCreate(false);
      setQuery("");
      setResults([]);
      setShowDropdown(false);
      setNewPart({ name: "", code: "", category: "", brand: "", model: "", unit: "un", description: "" });
    } catch (e) {
      toast.error("Erro ao cadastrar peça: " + (e.message || "erro"));
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="relative" ref={containerRef}>
      {!showQuickCreate ? (
        <>
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400 pointer-events-none" />
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={() => query.trim().length >= 2 && setShowDropdown(true)}
              placeholder="Pesquisar peça por código, nome, categoria, fabricante, modelo..."
              className="pl-8"
            />
            {loading && <Loader2 className="absolute right-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 animate-spin text-slate-400" />}
          </div>

          {showDropdown && (
            <div className="absolute z-50 mt-1 w-full bg-white border border-slate-200 rounded-lg shadow-lg max-h-72 overflow-y-auto">
              {loading ? (
                <div className="flex justify-center py-6"><Loader2 className="w-5 h-5 animate-spin text-slate-400" /></div>
              ) : results.length === 0 ? (
                <div className="p-3 space-y-2">
                  <div className="flex items-start gap-2 text-sm text-slate-500">
                    <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                    <span>Nenhuma peça encontrada para "{query}".</span>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="w-full border-blue-200 text-blue-700 hover:bg-blue-50"
                    onClick={() => { setShowQuickCreate(true); setShowDropdown(false); }}
                  >
                    <Plus className="w-3.5 h-3.5 mr-1.5" />
                    Peça não cadastrada — Solicitar cadastro
                  </Button>
                </div>
              ) : (
                <>
                  {results.map((part) => (
                    <button
                      key={part.id}
                      type="button"
                      onClick={() => handleSelect(part)}
                      className="w-full text-left px-3 py-2 hover:bg-blue-50 border-b border-slate-100 last:border-0 flex items-start gap-2"
                    >
                      <Package className="w-4 h-4 text-slate-400 flex-shrink-0 mt-0.5" />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-medium text-slate-800 text-sm truncate">{part.name}</span>
                          {part.code && <span className="font-mono text-xs text-blue-600 bg-blue-50 px-1.5 py-0.5 rounded">{part.code}</span>}
                        </div>
                        <div className="text-xs text-slate-500 flex gap-2 flex-wrap mt-0.5">
                          {part.category && <span>Cat: {part.category}</span>}
                          {part.brand && <span>Fab: {part.brand}</span>}
                          {part.model && <span>Mod: {part.model}</span>}
                          {part.current_stock != null && (
                            <span className={cn(part.current_stock <= (part.min_stock || 0) ? "text-red-600 font-medium" : "text-emerald-600")}>
                              Stock: {part.current_stock} {part.unit || "un"}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => { setShowQuickCreate(true); setShowDropdown(false); }}
                    className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm text-blue-700 flex items-center gap-2 border-t border-slate-200"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Peça não cadastrada — Solicitar cadastro
                  </button>
                </>
              )}
            </div>
          )}
        </>
      ) : (
        <div className="border border-blue-200 rounded-xl p-3 bg-blue-50/40 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-blue-800 flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Cadastro rápido de peça
            </span>
            <button onClick={() => setShowQuickCreate(false)} className="text-slate-400 hover:text-slate-600">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-0.5">
              <Label className="text-xs">Nome *</Label>
              <Input value={newPart.name} onChange={e => setNewPart(p => ({ ...p, name: e.target.value }))} placeholder="Nome da peça" />
            </div>
            <div className="space-y-0.5">
              <Label className="text-xs">Código *</Label>
              <Input value={newPart.code} onChange={e => setNewPart(p => ({ ...p, code: e.target.value }))} placeholder="Código interno/SKU" />
            </div>
            <div className="space-y-0.5">
              <Label className="text-xs">Categoria</Label>
              <Input value={newPart.category} onChange={e => setNewPart(p => ({ ...p, category: e.target.value }))} placeholder="Categoria" />
            </div>
            <div className="space-y-0.5">
              <Label className="text-xs">Fabricante/Marca</Label>
              <Input value={newPart.brand} onChange={e => setNewPart(p => ({ ...p, brand: e.target.value }))} placeholder="Fabricante" />
            </div>
            <div className="space-y-0.5">
              <Label className="text-xs">Modelo/Referência</Label>
              <Input value={newPart.model} onChange={e => setNewPart(p => ({ ...p, model: e.target.value }))} placeholder="Modelo" />
            </div>
            <div className="space-y-0.5">
              <Label className="text-xs">Unidade</Label>
              <Select value={newPart.unit} onValueChange={v => setNewPart(p => ({ ...p, unit: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {UNITS.map(u => <SelectItem key={u} value={u}>{u}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-0.5 sm:col-span-2">
              <Label className="text-xs">Especificação técnica</Label>
              <Input value={newPart.description} onChange={e => setNewPart(p => ({ ...p, description: e.target.value }))} placeholder="Descrição técnica" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" size="sm" variant="outline" onClick={() => setShowQuickCreate(false)}>Cancelar</Button>
            <Button type="button" size="sm" className="bg-blue-600 hover:bg-blue-700" disabled={creating} onClick={handleQuickCreate}>
              {creating ? <Loader2 className="w-3.5 h-3.5 mr-1 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5 mr-1" />}
              Cadastrar e selecionar
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}