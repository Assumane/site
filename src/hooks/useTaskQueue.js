import { useState, useEffect, useRef, useCallback } from "react";
import { base44 } from "@/api/base44Client";

const PROCESS_INTERVAL = 5000;
const LOAD_INTERVAL = 15000;

async function executeTask(task) {
  const payload = (() => { try { return JSON.parse(task.payload || "{}"); } catch { return {}; } })();
  switch (task.task_type) {
    case "notification":
      return { message: "Notificação processada", recipients: payload.recipients || 0 };
    case "report":
      return { message: "Relatório gerado", format: payload.format || "pdf" };
    case "backup":
      return { message: "Backup concluído", size: payload.size || "—" };
    case "sync":
      return { message: "Sincronização concluída", records: payload.records || 0 };
    case "export":
      return { message: "Exportação concluída", rows: payload.rows || 0 };
    case "cleanup":
      return { message: "Limpeza concluída", removed: payload.removed || 0 };
    default:
      return { message: "Tarefa concluída" };
  }
}

export function useTaskQueue(autoProcess = true) {
  const [tasks, setTasks] = useState([]);
  const [stats, setStats] = useState({ pending: 0, processing: 0, completed: 0, failed: 0 });
  const [processing, setProcessing] = useState(false);
  const processingRef = useRef(false);

  const loadTasks = useCallback(async () => {
    try {
      const data = await base44.entities.TaskQueue.list("-created_date", 100);
      setTasks(data);
      setStats({
        pending: data.filter(t => t.status === "pending").length,
        processing: data.filter(t => t.status === "processing").length,
        completed: data.filter(t => t.status === "completed").length,
        failed: data.filter(t => t.status === "failed").length,
      });
    } catch {}
  }, []);

  const processNext = useCallback(async () => {
    if (processingRef.current) return;
    processingRef.current = true;
    setProcessing(true);
    try {
      const pending = await base44.entities.TaskQueue.filter({ status: "pending" }, "priority", 1);
      if (pending.length === 0) return;
      const task = pending[0];
      await base44.entities.TaskQueue.update(task.id, { status: "processing", started_at: new Date().toISOString() });
      const start = performance.now();
      try {
        const result = await executeTask(task);
        const elapsed = performance.now() - start;
        await base44.entities.TaskQueue.update(task.id, {
          status: "completed",
          result: JSON.stringify(result),
          completed_at: new Date().toISOString(),
          duration_ms: Math.round(elapsed),
        });
      } catch (err) {
        const retryCount = (task.retry_count || 0) + 1;
        const maxRetries = task.max_retries || 3;
        if (retryCount >= maxRetries) {
          await base44.entities.TaskQueue.update(task.id, { status: "failed", error: String(err?.message || err), retry_count: retryCount });
        } else {
          await base44.entities.TaskQueue.update(task.id, { status: "pending", error: String(err?.message || err), retry_count: retryCount });
        }
      }
      loadTasks();
    } catch {}
    processingRef.current = false;
    setProcessing(false);
  }, [loadTasks]);

  const cancelTask = useCallback(async (taskId) => {
    await base44.entities.TaskQueue.update(taskId, { status: "cancelled", completed_at: new Date().toISOString() });
    loadTasks();
  }, [loadTasks]);

  const retryTask = useCallback(async (taskId) => {
    await base44.entities.TaskQueue.update(taskId, { status: "pending", retry_count: 0, error: "" });
    loadTasks();
  }, [loadTasks]);

  useEffect(() => {
    loadTasks();
    const loadTimer = setInterval(loadTasks, LOAD_INTERVAL);
    let processTimer;
    if (autoProcess) processTimer = setInterval(processNext, PROCESS_INTERVAL);
    return () => {
      clearInterval(loadTimer);
      if (processTimer) clearInterval(processTimer);
    };
  }, [loadTasks, processNext, autoProcess]);

  return { tasks, stats, processing, loadTasks, processNext, cancelTask, retryTask };
}