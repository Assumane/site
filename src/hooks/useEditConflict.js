import { useEffect, useState, useRef } from "react";
import { base44 } from "@/api/base44Client";

/**
 * Detects when a record being edited is modified by another user in real-time.
 *
 * Usage:
 *   const { conflict, conflictInfo, clearConflict } = useEditConflict(
 *     "Equipment", editingRecord?.id, editingRecord?.updated_date, isDialogOpen
 *   );
 *   if (conflict) show warning banner...
 *
 * @param {string} entityName - Entity name, e.g. "Equipment"
 * @param {string|null} recordId - ID of the record being edited
 * @param {string|null} initialUpdatedDate - The updated_date captured when editing started
 * @param {boolean} active - Whether to actively monitor (e.g. when edit dialog is open)
 *
 * @returns {{ conflict: boolean, conflictInfo: object|null, clearConflict: function }}
 */
export function useEditConflict(entityName, recordId, initialUpdatedDate, active = true) {
  const [conflict, setConflict] = useState(false);
  const [conflictInfo, setConflictInfo] = useState(null);
  const initialDateRef = useRef(initialUpdatedDate);

  useEffect(() => {
    if (!active || !recordId) {
      setConflict(false);
      setConflictInfo(null);
      return;
    }

    // Capture the baseline updated_date when monitoring starts
    initialDateRef.current = initialUpdatedDate;
    setConflict(false);
    setConflictInfo(null);

    const unsubscribe = base44.entities[entityName].subscribe((event) => {
      if (event.type === "update" && event.id === recordId && event.data) {
        const newDate = event.data.updated_date;
        const baseline = initialDateRef.current;
        // Only flag conflict if the updated_date actually changed from our baseline
        if (newDate && baseline && newDate !== baseline) {
          setConflict(true);
          setConflictInfo({
            updatedDate: newDate,
            record: event.data,
          });
        }
      }
    });

    return () => unsubscribe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entityName, recordId, active, initialUpdatedDate]);

  const clearConflict = () => {
    setConflict(false);
    setConflictInfo(null);
  };

  return { conflict, conflictInfo, clearConflict };
}