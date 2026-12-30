import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";

const LOCK_TIMEOUT = 5 * 60 * 1000; // 5 minutes
const RENEW_INTERVAL = 2 * 60 * 1000; // renew every 2 minutes

export function useEditLock(entityType, recordId, user) {
  const [lockedBy, setLockedBy] = useState(null);
  const [isMyLock, setIsMyLock] = useState(false);

  const checkLock = useCallback(async () => {
    if (!recordId || !user) return;
    try {
      const locks = await base44.entities.RecordLock.filter({ entity_type: entityType, record_id: recordId });
      const now = new Date();
      const active = (locks || []).find(l => new Date(l.expires_at) > now);
      if (active) {
        if (active.user_id === user.id) { setIsMyLock(true); setLockedBy(null); }
        else { setLockedBy(active); setIsMyLock(false); }
      } else {
        setLockedBy(null); setIsMyLock(false);
      }
    } catch {}
  }, [entityType, recordId, user?.id]);

  useEffect(() => {
    checkLock();
    const unsub = base44.entities.RecordLock.subscribe(checkLock);
    return unsub;
  }, [checkLock]);

  // Auto-renew my lock while editing
  useEffect(() => {
    if (!isMyLock || !recordId || !user) return;
    const interval = setInterval(async () => {
      try {
        await base44.entities.RecordLock.updateMany(
          { entity_type: entityType, record_id: recordId, user_id: user.id },
          { $set: { expires_at: new Date(Date.now() + LOCK_TIMEOUT).toISOString() } }
        );
      } catch {}
    }, RENEW_INTERVAL);
    return () => clearInterval(interval);
  }, [isMyLock, entityType, recordId, user?.id]);

  // Release lock on unmount
  useEffect(() => {
    if (!isMyLock || !recordId || !user) return;
    return () => {
      base44.entities.RecordLock.deleteMany({ entity_type: entityType, record_id: recordId, user_id: user.id }).catch(() => {});
    };
  }, [isMyLock, entityType, recordId, user?.id]);

  const acquire = useCallback(async (recordName = "") => {
    if (lockedBy) return false;
    try {
      await base44.entities.RecordLock.create({
        entity_type: entityType, record_id: recordId, record_name: recordName,
        user_id: user.id, user_name: user.full_name,
        acquired_at: new Date().toISOString(),
        expires_at: new Date(Date.now() + LOCK_TIMEOUT).toISOString(),
      });
      setIsMyLock(true);
      return true;
    } catch { return false; }
  }, [lockedBy, entityType, recordId, user]);

  const release = useCallback(async () => {
    try { await base44.entities.RecordLock.deleteMany({ entity_type: entityType, record_id: recordId, user_id: user.id }); } catch {}
    setIsMyLock(false);
  }, [entityType, recordId, user?.id]);

  return { lockedBy, isMyLock, acquire, release };
}