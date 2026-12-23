Appointment day view  <app-appt-day>   (standalone, signals)

Folder: next to appt-list:  src/app/features/<area>/appt-day/
        Needs ../appt-list/appt-list.model.ts (shared Appt type and helpers)
        and ../../../model/ghomodel, ../../../services/ghosrvs

Use – parent gives the date and the data (component makes no API call):
  <app-appt-day [date]="day" [data]="rows" [busy]="loading"
                (dateChange)="loadRows($event)" (apptClick)="open($event)" (slotClick)="book($event)" />

  loadRows(day: Date) { this.day.set(day); /* load rows for that day, then */ this.rows.set(result); }

Use – component loads the data itself (leave [data] out):
  <app-appt-day [(date)]="day" (apptClick)="open($event)" (slotClick)="book($event)" />

  [date] / [(date)]  Date     day to show. Arrows and Today change it and fire (dateChange).
  [data]             any[]    appointment rows (DB rows or Appt). null / left out = load itself.
  [busy]             boolean  shows the progress bar while the parent loads [data]
  [slotMinutes]      number   15, 20, 30 (default) or 60. An appointment at 9:40 goes in the 9:30 slot.
  [startHour]        number   first slot (default 8)  - shown even when empty
  [endHour]          number   end of day (default 18) - appointments outside these hours still get their own slot
  (dateChange)       Date     arrows / Today clicked – load the new day when you give [data]
  (apptClick)        Appt     a tile was clicked
  (slotClick)        { date, time: 'HH:mm' }   the + in a slot was clicked (book a new appointment)
  (loaded)           Appt[]   rows after each self-load
  reload()                    refresh (self-load mode)

Each slot: time on the left, badge under it = number of appointments in the slot (dark when 2 or more),
tiles side by side on the right (name, age/sex, status). Many tiles scroll sideways.
Appointments without a time are shown in a "No time" row at the top.
"Booked slots only" switch hides empty slots. Today scrolls to the current slot.

Rows: Id, status, timeLabel, name, ageSex (other columns are kept, not shown)
Self-load: getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1.1'), result set found by column timeLabel

Colours/sizes: <app-appt-day style="--ad-primary: #1d4ed8; --ad-tile-w: 230px; --ad-max: 640px" />
