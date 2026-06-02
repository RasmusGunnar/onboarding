import { requireSupabase } from './supabase.js';
import { writeAuditLog } from './auditLog.js';

export const getEmployees = async () => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from('employees')
    .select('*')
    .order('last_name', { ascending: true })
    .order('first_name', { ascending: true });
  if (error) throw error;
  return data ?? [];
};

export const getEmployee = async (id) => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase.from('employees').select('*').eq('id', id).single();
  if (error) throw error;
  return data;
};

export const createEmployee = async (input) => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase.from('employees').insert(input).select().single();
  if (error) throw error;
  await writeAuditLog({ employee_id: data.id, action_type: 'employee_created', message: `Medarbejder oprettet: ${data.first_name} ${data.last_name}` });
  return data;
};

export const updateEmployee = async (id, input) => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase.from('employees').update(input).eq('id', id).select().single();
  if (error) throw error;
  return data;
};
