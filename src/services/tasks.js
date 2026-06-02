import { getCurrentUserId, requireSupabase } from './supabase.js';
import { writeAuditLog } from './auditLog.js';
import { ACTIVE_TASK_STATUSES, COMPLETE_TASK_STATUSES, TASK_STATUSES } from './types.js';
import { maybeUpdateWorkflowStatus } from './workflows.js';

const today = () => new Date().toISOString().slice(0, 10);

export const getTasks = async (filter = 'all') => {
  const supabase = await requireSupabase();
  let query = supabase
    .from('workflow_tasks')
    .select('*, employee:employees(*), workflow:workflows(*, template:workflow_templates(*))')
    .order('due_date', { ascending: true, nullsFirst: false })
    .order('sort_order', { ascending: true });

  if (['HR', 'IT', 'MANAGER', 'FINANCE', 'EMPLOYEE', 'SYSTEM_OWNER'].includes(filter)) query = query.eq('category', filter);
  if (filter === 'critical') query = query.or('priority.eq.critical,blocking.eq.true');
  if (filter === 'completed') query = query.in('status', COMPLETE_TASK_STATUSES);
  if (filter === 'active') query = query.in('status', ACTIVE_TASK_STATUSES);

  const { data, error } = await query;
  if (error) throw error;
  const rows = data ?? [];
  if (filter === 'overdue') return rows.filter((task) => ACTIVE_TASK_STATUSES.includes(task.status) && task.due_date && task.due_date < today());
  return rows;
};

export const updateTaskStatus = async (taskId, status) => {
  if (!TASK_STATUSES.includes(status)) throw new Error(`Ugyldig task-status: ${status}`);
  const supabase = await requireSupabase();
  const actorId = await getCurrentUserId();
  const completed = COMPLETE_TASK_STATUSES.includes(status);
  const { data: existing, error: fetchError } = await supabase.from('workflow_tasks').select('*').eq('id', taskId).single();
  if (fetchError) throw fetchError;

  const { data, error } = await supabase
    .from('workflow_tasks')
    .update({ status, completed_at: completed ? new Date().toISOString() : null, completed_by: completed ? actorId : null })
    .eq('id', taskId)
    .select()
    .single();
  if (error) throw error;

  await writeAuditLog({
    workflow_id: data.workflow_id,
    employee_id: data.employee_id,
    action_type: 'task_status_changed',
    message: `Task-status ændret: ${data.title} (${existing.status} → ${status})`,
    payload: { task_id: taskId, previous_status: existing.status, next_status: status },
  });
  await maybeUpdateWorkflowStatus(data.workflow_id);
  return data;
};
