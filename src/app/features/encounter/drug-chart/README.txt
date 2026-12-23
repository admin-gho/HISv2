Inpatient drug chart (MAR) — app-drug-chart
============================================
Files:  drug-chart.ts / .html / .scss   component
        drug-chart.rules.ts             pure scheduling helpers (frequency → times, due / overdue)
        drug-chart.sql                  tables + procedure dbo.IPDrugChartData

Place the folder at src/app/features/drug-chart (imports: ../../model/ghomodel, ../../services/ghosrvs).

Use:
  <app-drug-chart [admissionId]="adm.id" [patientId]="mrn" [patientName]="name" ageSex="54 F" bed="Ward 2 · Bed 14"
                  allergies="Penicillin" [userName]="currentUser" [doctors]="['Dr. Rao', 'Dr. Iyer']"
                  (changed)="refreshSomething()" />

API: getdata('ipdrugchart', tags) → route to dbo.IPDrugChartData(@Mode = c10, @dk1, @dk2, @c1)
  c10 1    dk1 admission, dk2 day yyyy-MM-dd → Data[0] medications, Data[1] doses on that day
  c10 1.1  record dose   (Given / Held / Refused, time, dose, InstructedBy required, reason required if held/refused)
  c10 1.2  continue      (InstructedBy required) — marks the drug reviewed today
  c10 1.3  stop          (InstructedBy + reason required) — no doses after the stop time
  c10 1.4  add medication
  Validation errors are THROW 50001 with a message for the user (shown in the dialog via r.Info).

Rules:
  Times: custom "06:00,18:00" or frequency defaults (OD 08, BD 08/20, TDS 08/14/20, QID 06/12/18/22, Q6H, Q8H, HS 22, …).
  Due = within 1 hour of the scheduled time; Overdue = more than 1 hour late; after a stop, missed doses show "Not given".
  PRN / STAT: listed separately with a "Give dose" button.
  Add medication: picking a frequency fills Times with its defaults (dashed buttons = defaults). Click a time to
  add it, click again to remove; typed times are kept. Instructions work the same way (Food / Checks / IV groups,
  edit INSTRUCTION_GROUPS / TIME_OPTIONS in drug-chart.rules.ts). A note warns when the count doesn't match the frequency.
  Continue shows only on today's chart; "Review" badge = not yet continued today.
