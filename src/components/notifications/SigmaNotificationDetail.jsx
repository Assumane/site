import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Loader2 } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import { legacyToTemplateData } from "@/lib/notificationBuilder";
import SigmaNotificationTemplate from "./SigmaNotificationTemplate";

// Busca a entidade relacionada à notificação para enriquecer o template
// institucional com indicadores, registos e custos reais.
async function fetchEntity(notification) {
  if (!notification?.entity_type || !notification?.entity_id) return null;
  try {
    return await base44.entities[notification.entity_type].get(notification.entity_id);
  } catch {
    return null;
  }
}

export default function SigmaNotificationDetail({ notification, open, onOpenChange }) {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!open || !notification) return;
    let active = true;
    setLoading(true);
    fetchEntity(notification).then((entity) => {
      if (!active) return;
      setData(legacyToTemplateData(notification, entity, t));
      setLoading(false);
    });
    return () => { active = false; };
  }, [open, notification, t]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto p-0 bg-[#f9fafb]">
        <DialogTitle className="sr-only">{notification?.title || t("sigma.system_name")}</DialogTitle>
        <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-2.5 bg-white border-b border-slate-200">
          <span className="text-sm font-semibold text-slate-700">{t("sigma.communication")}</span>
          <Button size="sm" variant="outline" onClick={() => window.print()}>
            <Printer className="w-4 h-4 mr-1.5" /> {t("sigma.print")}
          </Button>
        </div>
        <div className="p-4">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : (
            <SigmaNotificationTemplate data={data} printable />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}