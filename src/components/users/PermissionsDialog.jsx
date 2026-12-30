import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Loader2, ShieldCheck, Lock } from "lucide-react";
import { MODULES, ACCESS_LEVELS } from "@/lib/permissions";
import { toast } from "sonner";

export default function PermissionsDialog({ user, open, onOpenChange }) {
  const queryClient = useQueryClient();
  const [levels, setLevels] = useState({});
  const [saving, setSaving] = useState(false);

  const { data: existing = [], isLoading } = useQuery({
    queryKey: ["userPermissions", user?.id],
    queryFn: () => base44.entities.UserPermission.filter({ user_id: user.id }),
    enabled: !!user?.id && open,
  });

  useEffect(() => {
    if (open) {
      const m = {};
      existing.forEach(p => { m[p.module] = p.access_level; });
      setLevels(m);
    }
  }, [existing, open]);

  const setLevel = (mod, lvl) => setLevels(prev => ({ ...prev, [mod]: lvl }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const existingMap = {};
      existing.forEach(p => { existingMap[p.module] = p; });
      for (const mod of MODULES) {
        const desired = levels[mod.key] || "none";
        const ex = existingMap[mod.key];
        if (ex) {
          if (ex.access_level !== desired) {
            await base44.entities.UserPermission.update(ex.id, { access_level: desired });
          }
        } else {
          await base44.entities.UserPermission.create({
            user_id: user.id,
            user_email: user.email,
            user_name: user.full_name,
            module: mod.key,
            access_level: desired,
          });
        }
      }
      queryClient.invalidateQueries({ queryKey: ["userPermissions", user.id] });
      toast.success("Permissões guardadas com sucesso!");
      onOpenChange(false);
    } catch (e) {
      toast.error("Erro ao guardar permissões");
    } finally {
      setSaving(false);
    }
  };

  if (!user) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-blue-500" />
            Permissões — {user.full_name}
          </DialogTitle>
        </DialogHeader>

        {user.role === "admin" ? (
          <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm text-amber-700 flex gap-2">
            <Lock className="w-4 h-4 mt-0.5 shrink-0" />
            <span>Os Administradores têm acesso total a todos os módulos. As permissões individuais aplicam-se apenas a Gestores, Técnicos e Utilizadores.</span>
          </div>
        ) : (
          <div className="space-y-4 py-1">
            <p className="text-xs text-slate-500 leading-relaxed">
              Defina o nível de acesso por módulo. <strong>Consultar</strong> = apenas leitura (não edita nem elimina). <strong>Editar</strong> = leitura + edição. <strong>Eliminar</strong> = acesso total (leitura + edição + eliminação). <strong>Sem Acesso</strong> = o módulo fica oculto para o utilizador.
            </p>
            <div className="space-y-2">
              {MODULES.map(mod => {
                const lvl = levels[mod.key] || "none";
                const cfg = ACCESS_LEVELS.find(a => a.key === lvl);
                return (
                  <div key={mod.key} className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg bg-slate-50 border border-slate-200">
                    <span className="text-sm font-medium text-slate-700">{mod.label}</span>
                    <Select value={lvl} onValueChange={v => setLevel(mod.key, v)}>
                      <SelectTrigger className="w-44 h-8 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {ACCESS_LEVELS.map(a => (
                          <SelectItem key={a.key} value={a.key} className="text-xs">
                            {a.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          {user.role !== "admin" && (
            <Button onClick={handleSave} disabled={saving || isLoading} className="bg-blue-600 hover:bg-blue-700">
              {saving ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <ShieldCheck className="w-4 h-4 mr-2" />}
              Guardar Permissões
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}