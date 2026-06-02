import { requireSupabase } from './supabase.js';
import { ACTIVE_TASK_STATUSES, TASK_STATUSES } from './types.js';

const dateOnly = (date) => date.toISOString().slice(0, 10);
const addDays = (days) => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return dateOnly(date);
};

export const getDashboardData = async () => {
  const supabase = await requireSupabase();
  const [workflowsResult, tasksResult, employeesResult] = await Promise.all([
    supabase.from('workflows').select('*, employee:employees(*), template:workflow_templates(*)'),
    supabase.from('workflow_tasks').select('*, employee:employees(*), workflow:workflows(*)'),
    supabase.from('employees').select('*'),
  ]);

  if (workflowsResult.error) throw workflowsResult.error;
  if (tasksResult.error) throw tasksResult.error;
  if (employeesResult.error) throw employeesResult.error;

  const workflows = workflowsResult.data ?? [];
  const tasks = tasksResult.data ?? [];
  const employees = employeesResult.data ?? [];
  const today = dateOnly(new Date());
  const in30 = addDays(30);

  const activeWorkflows = workflows.filter((workflow) => ['active', 'blocked'].includes(workflow.status));
  const statusCounts = Object.fromEntries(TASK_STATUSES.map((status) => [status, tasks.filter((task) => task.status === status).length]));

  return {
    activeOnboardings: activeWorkflows.filter((workflow) => workflow.type === 'onboarding').length,
    activeOffboardings: activeWorkflows.filter((workflow) => workflow.type === 'offboarding').length,
    overdueTasks: tasks.filter((task) => ACTIVE_TASK_STATUSES.includes(task.status) && task.due_date && task.due_date < today),
    statusCounts,
    upcomingStarters: employees.filter((employee) => employee.start_date && employee.start_date >= today && employee.start_date <= in30),
    upcomingLeavers: employees.filter((employee) => employee.end_date && employee.end_date >= today && employee.end_date <= in30),
    criticalTasks: tasks.filter((task) => ACTIVE_TASK_STATUSES.includes(task.status) && (task.priority === 'critical' || task.blocking)),
    workflows: activeWorkflows,
  };
};
