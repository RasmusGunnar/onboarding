import { writeAuditLog } from './auditLog.js';
import { createEmployee, updateEmployee } from './employees.js';
import { requireSupabase, getCurrentUserId } from './supabase.js';
import { ACTIVE_TASK_STATUSES, COMPLETE_TASK_STATUSES } from './types.js';

const addDays = (dateValue, offset) => {
  if (!dateValue) return null;
  const date = new Date(`${String(dateValue).slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  date.setUTCDate(date.getUTCDate() + Number(offset));
  return date.toISOString().slice(0, 10);
};

const dueDateForTemplate = (taskTemplate, employee, workflow) => {
  const anchor = {
    start_date: employee.start_date,
    end_date: employee.end_date,
    workflow_start: workflow.started_at,
  }[taskTemplate.due_anchor];
  return addDays(anchor, taskTemplate.due_offset_days);
};

const getWorkflow = async (workflowId) => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase.from('workflows').select('*').eq('id', workflowId).single();
  if (error) throw error;
  return data;
};

export const generateWorkflowTasks = async (workflowId, templateId, employee) => {
  const supabase = await requireSupabase();
  const workflow = await getWorkflow(workflowId);
  const { data: templates, error: templateError } = await supabase
    .from('task_templates')
    .select('*')
    .eq('template_id', templateId)
    .order('sort_order');
  if (templateError) throw templateError;

  const { data: existing, error: existingError } = await supabase
    .from('workflow_tasks')
    .select('task_template_id')
    .eq('workflow_id', workflowId);
  if (existingError) throw existingError;
  const existingTemplateIds = new Set((existing ?? []).map((task) => task.task_template_id).filter(Boolean));

  const tasksToCreate = (templates ?? [])
    .filter((taskTemplate) => !existingTemplateIds.has(taskTemplate.id))
    .map((taskTemplate) => {
      const due_date = dueDateForTemplate(taskTemplate, employee, workflow);
      if (!due_date) {
        console.warn(`Task '${taskTemplate.title}' mangler anchor-date for ${taskTemplate.due_anchor}.`);
      }
      return {
        workflow_id: workflowId,
        employee_id: employee.id,
        task_template_id: taskTemplate.id,
        title: taskTemplate.title,
        description: taskTemplate.description,
        assigned_role: taskTemplate.owner_role,
        due_date,
        category: taskTemplate.category,
        priority: taskTemplate.priority,
        blocking: taskTemplate.blocking,
        is_required: taskTemplate.is_required,
        sort_order: taskTemplate.sort_order,
      };
    });

  if (tasksToCreate.length === 0) return [];

  const { data: tasks, error } = await supabase.from('workflow_tasks').insert(tasksToCreate).select();
  if (error) throw error;

  await Promise.all(
    tasks.map((task) =>
      writeAuditLog({
        workflow_id: workflowId,
        employee_id: employee.id,
        action_type: 'task_created',
        message: `Task oprettet: ${task.title}`,
        payload: { task_id: task.id, task_template_id: task.task_template_id, due_date: task.due_date },
      }),
    ),
  );
  return tasks;
};

export const maybeUpdateWorkflowStatus = async (workflowId) => {
  const supabase = await requireSupabase();
  const workflow = await getWorkflow(workflowId);
  if (['completed', 'cancelled'].includes(workflow.status)) return workflow;

  const { data: tasks, error } = await supabase.from('workflow_tasks').select('*').eq('workflow_id', workflowId);
  if (error) throw error;

  let nextStatus = 'active';
  if ((tasks ?? []).some((task) => task.blocking && task.status === 'blocked')) {
    nextStatus = 'blocked';
  } else if ((tasks ?? []).length > 0 && (tasks ?? []).filter((task) => task.is_required).every((task) => COMPLETE_TASK_STATUSES.includes(task.status))) {
    nextStatus = 'completed';
  }

  if (nextStatus === workflow.status) return workflow;
  const update = { status: nextStatus, completed_at: nextStatus === 'completed' ? new Date().toISOString() : null };
  const { data, error: updateError } = await supabase.from('workflows').update(update).eq('id', workflowId).select().single();
  if (updateError) throw updateError;

  const action_type = nextStatus === 'blocked' ? 'workflow_blocked' : nextStatus === 'completed' ? 'workflow_completed' : 'workflow_active';
  await writeAuditLog({ workflow_id: workflowId, employee_id: workflow.employee_id, action_type, message: `Workflow markeret ${nextStatus}` });
  return data;
};

export const startOnboarding = async (input) => {
  const required = ['first_name', 'last_name', 'start_date', 'job_title', 'department', 'template_id'];
  const missing = required.filter((field) => !input[field]);
  if (missing.length) throw new Error(`Mangler obligatoriske felter: ${missing.join(', ')}`);

  const employee = await createEmployee({
    first_name: input.first_name,
    last_name: input.last_name,
    private_email: input.private_email || null,
    work_email: input.work_email || null,
    phone: input.phone || null,
    department: input.department,
    job_title: input.job_title,
    manager_id: input.manager_id || null,
    location: input.location || null,
    employment_type: input.employment_type || null,
    employee_type: input.employee_type || null,
    start_date: input.start_date,
    status: 'onboarding',
    notes: input.notes || null,
  });

  const supabase = await requireSupabase();
  const created_by = await getCurrentUserId();
  const { data: workflow, error } = await supabase
    .from('workflows')
    .insert({ employee_id: employee.id, type: 'onboarding', template_id: input.template_id, created_by, metadata: { notes: input.notes || '' } })
    .select()
    .single();
  if (error) throw error;

  await writeAuditLog({ workflow_id: workflow.id, employee_id: employee.id, action_type: 'workflow_created', message: 'Onboarding-workflow oprettet' });
  const tasks = await generateWorkflowTasks(workflow.id, input.template_id, employee);
  return { employee, workflow, tasks };
};

export const startOffboarding = async (input) => {
  const required = ['employee_id', 'end_date', 'template_id'];
  const missing = required.filter((field) => !input[field]);
  if (missing.length) throw new Error(`Mangler obligatoriske felter: ${missing.join(', ')}`);

  const employee = await updateEmployee(input.employee_id, { status: 'offboarding', end_date: input.end_date, notes: input.notes || null });
  const supabase = await requireSupabase();
  const created_by = await getCurrentUserId();
  const { data: workflow, error } = await supabase
    .from('workflows')
    .insert({
      employee_id: employee.id,
      type: 'offboarding',
      template_id: input.template_id,
      created_by,
      metadata: {
        termination_type: input.termination_type || '',
        close_access_immediately: Boolean(input.close_access_immediately),
        forward_mail: Boolean(input.forward_mail),
        mail_forward_to: input.mail_forward_to || '',
        create_autoreply: Boolean(input.create_autoreply),
        exit_interview: Boolean(input.exit_interview),
        notes: input.notes || '',
      },
    })
    .select()
    .single();
  if (error) throw error;

  await writeAuditLog({ workflow_id: workflow.id, employee_id: employee.id, action_type: 'offboarding_started', message: 'Offboarding startet' });
  await writeAuditLog({ workflow_id: workflow.id, employee_id: employee.id, action_type: 'workflow_created', message: 'Offboarding-workflow oprettet' });
  const tasks = await generateWorkflowTasks(workflow.id, input.template_id, employee);
  return { employee, workflow, tasks };
};

export const getWorkflowDetail = async (workflowId) => {
  const supabase = await requireSupabase();
  const { data, error } = await supabase
    .from('workflows')
    .select('*, employee:employees(*), template:workflow_templates(*), tasks:workflow_tasks(*)')
    .eq('id', workflowId)
    .single();
  if (error) throw error;
  const { data: auditLog, error: auditError } = await supabase
    .from('audit_log')
    .select('*')
    .eq('workflow_id', workflowId)
    .order('created_at', { ascending: false });
  if (auditError) throw auditError;
  return { ...data, auditLog: auditLog ?? [], tasks: (data.tasks ?? []).sort((a, b) => a.sort_order - b.sort_order) };
};

export const getWorkflows = async (type) => {
  const supabase = await requireSupabase();
  let query = supabase
    .from('workflows')
    .select('*, employee:employees(*), template:workflow_templates(*)')
    .order('created_at', { ascending: false });
  if (type) query = query.eq('type', type);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
};
