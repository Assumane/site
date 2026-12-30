import { base44 } from "@/api/base44Client";

export async function enqueueTask(taskType, payload, priority = "normal") {
  return await base44.entities.TaskQueue.create({
    task_type: taskType,
    priority,
    status: "pending",
    payload: JSON.stringify(payload),
    retry_count: 0,
    max_retries: 3,
    scheduled_at: new Date().toISOString(),
  });
}