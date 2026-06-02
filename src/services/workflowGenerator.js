export const generateOnboardingTasks = (form) => [
  {
    title: `Opret onboardingplan for ${form.employeeName || 'ny medarbejder'}`,
    owner: 'HR',
    dueOffsetDays: -14,
  },
  {
    title: `Klargør udstyr og adgang til rollen ${form.role || 'ukendt rolle'}`,
    owner: 'IT',
    dueOffsetDays: -7,
    automationLogEvent: 'it_access_request_prepared',
  },
  {
    title: `Send velkomstmail til ${form.employeeName || 'medarbejderen'}`,
    owner: 'Manager',
    dueOffsetDays: -3,
    automationLogEvent: 'welcome_email_queued',
  },
  {
    title: `Planlæg første 1:1 med leder (${form.managerEmail || 'mangler email'})`,
    owner: 'Manager',
    dueOffsetDays: 1,
    automationLogEvent: 'manager_reminder_queued',
  },
  {
    title: 'Indsaml feedback efter første uge',
    owner: 'HR',
    dueOffsetDays: 7,
    automationLogEvent: 'feedback_reminder_queued',
  },
];
