import { getCurrentUserId, requireSupabase } from './supabase.js';

export const writeAuditLog = async ({ workflow_id = null, employee_id = null, action_type, message = '', payload = {} }) => {
  const supabase = await requireSupabase();
  const actor_id = await getCurrentUserId();
  const { data, error } = await supabase
    .from('audit_log')
    .insert({ workflow_id, employee_id, actor_id, action_type, message, payload })
    .select()
    .single();
  if (error) throw error;
  return data;
};

export const getAuditLogForWorkflow = async (workflowId) => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from('audit_log')
    .select('*')
    .eq('workflow_id', workflowId)
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data ?? [];
};
