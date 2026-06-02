with templates(name, type, description, country) as (
  values
    ('Onboarding — Standard DK', 'onboarding', 'Standard dansk onboarding for HR, IT, leder, økonomi og medarbejder.', 'DK'),
    ('Onboarding — IT/administration', 'onboarding', 'Udvidet onboarding med ekstra system- og administrationsopgaver.', 'DK'),
    ('Offboarding — Standard', 'offboarding', 'Standard offboarding med overdragelse, adgangslukning, udstyr og exit-interview.', 'DK'),
    ('Offboarding — Kritisk / straks-lukning', 'offboarding', 'Akut offboarding med straks-deadlines for kritiske IT-adgange.', 'DK')
)
insert into public.workflow_templates (name, type, description, country)
select name, type, description, country from templates
on conflict (name, type) do update set description = excluded.description, country = excluded.country, is_active = true;

with task_seed(template_name, template_type, sort_order, title, description, owner_role, due_offset_days, due_anchor, priority, is_required, category, blocking) as (
  values
    ('Onboarding — Standard DK','onboarding',10,'Kontrakt underskrevet','Sørg for at ansættelseskontrakten er underskrevet og arkiveret.','HR',-14,'start_date','high',true,'HR',true),
    ('Onboarding — Standard DK','onboarding',20,'Send velkomstmail med første dags program','Send velkomstmail med praktisk information og program for første dag.','HR',-7,'start_date','normal',true,'HR',false),
    ('Onboarding — Standard DK','onboarding',30,'Opret Microsoft 365-bruger','Opret bruger, licenser og basisgrupper i Microsoft 365.','IT',-7,'start_date','critical',true,'IT',true),
    ('Onboarding — Standard DK','onboarding',40,'Klargør laptop','Klargør laptop, basissoftware og sikkerhedspolitikker.','IT',-3,'start_date','high',true,'IT',true),
    ('Onboarding — Standard DK','onboarding',50,'Opsæt MFA og basal sikkerhed','Sørg for MFA, password policy og basal sikkerhedsintroduktion.','IT',0,'start_date','high',true,'IT',false),
    ('Onboarding — Standard DK','onboarding',60,'Lav introduktionsplan','Lav praktisk introduktionsplan for første uge.','MANAGER',-7,'start_date','high',true,'MANAGER',false),
    ('Onboarding — Standard DK','onboarding',70,'Udpeg buddy','Udpeg buddy og informer begge parter.','MANAGER',-5,'start_date','normal',true,'MANAGER',false),
    ('Onboarding — Standard DK','onboarding',80,'Planlæg 30-dages check-in','Planlæg check-in efter første måned.','MANAGER',30,'start_date','normal',true,'MANAGER',false),
    ('Onboarding — Standard DK','onboarding',90,'Opret medarbejder i lønsystem','Opret medarbejderen i løn- og økonomisystem.','FINANCE',-7,'start_date','high',true,'FINANCE',true),
    ('Onboarding — Standard DK','onboarding',100,'Udfyld personlige oplysninger','Medarbejderen udfylder nødvendige personlige oplysninger.','EMPLOYEE',-3,'start_date','normal',true,'EMPLOYEE',false),

    ('Onboarding — IT/administration','onboarding',10,'Kontrakt underskrevet','Sørg for at ansættelseskontrakten er underskrevet og arkiveret.','HR',-14,'start_date','high',true,'HR',true),
    ('Onboarding — IT/administration','onboarding',20,'Send velkomstmail med første dags program','Send velkomstmail med praktisk information og program for første dag.','HR',-7,'start_date','normal',true,'HR',false),
    ('Onboarding — IT/administration','onboarding',30,'Opret Microsoft 365-bruger','Opret bruger, licenser og basisgrupper i Microsoft 365.','IT',-7,'start_date','critical',true,'IT',true),
    ('Onboarding — IT/administration','onboarding',40,'Klargør laptop','Klargør laptop, basissoftware og sikkerhedspolitikker.','IT',-3,'start_date','high',true,'IT',true),
    ('Onboarding — IT/administration','onboarding',50,'Opsæt MFA og basal sikkerhed','Sørg for MFA, password policy og basal sikkerhedsintroduktion.','IT',0,'start_date','high',true,'IT',false),
    ('Onboarding — IT/administration','onboarding',60,'Lav introduktionsplan','Lav praktisk introduktionsplan for første uge.','MANAGER',-7,'start_date','high',true,'MANAGER',false),
    ('Onboarding — IT/administration','onboarding',70,'Udpeg buddy','Udpeg buddy og informer begge parter.','MANAGER',-5,'start_date','normal',true,'MANAGER',false),
    ('Onboarding — IT/administration','onboarding',80,'Planlæg 30-dages check-in','Planlæg check-in efter første måned.','MANAGER',30,'start_date','normal',true,'MANAGER',false),
    ('Onboarding — IT/administration','onboarding',90,'Opret medarbejder i lønsystem','Opret medarbejderen i løn- og økonomisystem.','FINANCE',-7,'start_date','high',true,'FINANCE',true),
    ('Onboarding — IT/administration','onboarding',100,'Udfyld personlige oplysninger','Medarbejderen udfylder nødvendige personlige oplysninger.','EMPLOYEE',-3,'start_date','normal',true,'EMPLOYEE',false),
    ('Onboarding — IT/administration','onboarding',110,'Tildel adgang til relevante SharePoint-sites','Giv adgang til relevante SharePoint-sites og Teams.','IT',-3,'start_date','high',true,'IT',false),
    ('Onboarding — IT/administration','onboarding',120,'Tildel adgang til ERP/CRM/fagsystemer','Klargør ERP, CRM og øvrige fagsystemer.','IT',-3,'start_date','high',true,'IT',false),
    ('Onboarding — IT/administration','onboarding',130,'Installer relevant software','Installer rolle- og afdelingsspecifik software.','IT',-2,'start_date','normal',true,'IT',false),
    ('Onboarding — IT/administration','onboarding',140,'Definér første 30/60/90-dages mål','Definér mål og forventninger for de første 90 dage.','MANAGER',7,'start_date','normal',true,'MANAGER',false),

    ('Offboarding — Standard','offboarding',10,'Bekræft sidste arbejdsdag','Bekræft sidste arbejdsdag og fratrædelsesvilkår.','HR',-14,'end_date','high',true,'HR',true),
    ('Offboarding — Standard','offboarding',20,'Lav overdragelsesplan','Planlæg overdragelse af opgaver, kunder og viden.','MANAGER',-10,'end_date','high',true,'MANAGER',true),
    ('Offboarding — Standard','offboarding',30,'Informér relevante interne interessenter','Informer relevante teams og interessenter.','MANAGER',-7,'end_date','normal',true,'MANAGER',false),
    ('Offboarding — Standard','offboarding',40,'Identificér systemadgange','Kortlæg systemer og rettigheder, som skal lukkes.','IT',-7,'end_date','high',true,'IT',false),
    ('Offboarding — Standard','offboarding',50,'Planlæg deaktivering af konti','Planlæg deaktivering af konti på sidste arbejdsdag.','IT',0,'end_date','critical',true,'IT',true),
    ('Offboarding — Standard','offboarding',60,'Håndtér mailbox, videresendelse og autosvar','Opsæt aftalt videresendelse, autosvar og mailbox-ejerskab.','IT',0,'end_date','high',true,'IT',false),
    ('Offboarding — Standard','offboarding',70,'Modtag og registrér udstyr retur','Modtag laptop, telefon, nøgler og andet udstyr retur.','IT',0,'end_date','high',true,'IT',true),
    ('Offboarding — Standard','offboarding',80,'Håndtér slutafregning','Håndtér løn, ferie, bonus og udlæg.','FINANCE',3,'end_date','high',true,'FINANCE',false),
    ('Offboarding — Standard','offboarding',90,'Gennemfør exit-interview','Gennemfør og dokumentér exit-interview.','HR',-3,'end_date','normal',true,'HR',false),
    ('Offboarding — Standard','offboarding',100,'Arkivér fratrædelsesdokumentation','Arkivér dokumentation i HR-systemet.','HR',5,'end_date','normal',true,'HR',false),

    ('Offboarding — Kritisk / straks-lukning','offboarding',10,'Deaktivér alle konti straks','Deaktivér alle primære brugerkonti straks.','IT',0,'workflow_start','critical',true,'IT',true),
    ('Offboarding — Kritisk / straks-lukning','offboarding',20,'Fjern VPN og MFA-enheder','Fjern VPN-adgang og nulstil MFA-enheder.','IT',0,'workflow_start','critical',true,'IT',true),
    ('Offboarding — Kritisk / straks-lukning','offboarding',30,'Fjern adgang til M365, SharePoint og Teams','Fjern adgang til M365, SharePoint, Teams og grupper.','IT',0,'workflow_start','critical',true,'IT',true),
    ('Offboarding — Kritisk / straks-lukning','offboarding',40,'Sikr mailbox og dataejerskab','Sikr mailbox, dataejerskab og bevaringskrav.','IT',0,'workflow_start','critical',true,'IT',true),
    ('Offboarding — Kritisk / straks-lukning','offboarding',50,'Sikr akut overdragelse af kritiske opgaver','Sikr hurtig overdragelse af kritiske kunde- og driftsopgaver.','MANAGER',0,'workflow_start','critical',true,'MANAGER',false),
    ('Offboarding — Kritisk / straks-lukning','offboarding',60,'Dokumentér beslutning og proces','Dokumentér beslutning, proces og godkendelser.','HR',0,'workflow_start','high',true,'HR',false)
)
insert into public.task_templates (template_id, sort_order, title, description, owner_role, due_offset_days, due_anchor, priority, is_required, category, blocking)
select wt.id, ts.sort_order, ts.title, ts.description, ts.owner_role, ts.due_offset_days, ts.due_anchor, ts.priority, ts.is_required, ts.category, ts.blocking
from task_seed ts
join public.workflow_templates wt on wt.name = ts.template_name and wt.type = ts.template_type
on conflict (template_id, title) do update set
  description = excluded.description,
  owner_role = excluded.owner_role,
  due_offset_days = excluded.due_offset_days,
  due_anchor = excluded.due_anchor,
  priority = excluded.priority,
  is_required = excluded.is_required,
  category = excluded.category,
  blocking = excluded.blocking,
  sort_order = excluded.sort_order;
