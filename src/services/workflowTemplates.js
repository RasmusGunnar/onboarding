import { requireSupabase } from './supabase.js';

export const getWorkflowTemplates = async (type) => {
  const supabase = await requireSupabase();
  let query = supabase.from('workflow_templates').select('*').eq('is_active', true).order('name');
  if (type) query = query.eq('type', type);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
};
