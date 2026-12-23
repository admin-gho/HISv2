Appointment calendar  <app-appt-calendar>   (standalone, signals)

Folder: next to doctor-home:  src/app/features/<area>/appt-calendar/
        (imports ../../../model/ghomodel and ../../../services/ghosrvs)

Use:
  <app-appt-calendar #cal [(selected)]="day" (dateSelected)="onDate($event)" />

  [(selected)]     Date   selected day; two-way. Setting it from the parent moves the calendar to that month.
  (dateSelected)   Date   fires when a day or "Today" is clicked (time is 00:00)
  (monthChanged)   Date   fires when the month changes (1st of the month)
  loadMonth()             refresh counts:  cal.loadMonth()

Data: getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1')  ->  rows { ApptDate: 'MM/dd/yyyy', count: n }

Colours: <app-appt-calendar style="--ac-primary: #1d4ed8" />
