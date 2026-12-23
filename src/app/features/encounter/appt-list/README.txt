Appointment list  <app-appt-list>   (standalone, signals)

Folder: next to doctor-home:  src/app/features/<area>/appt-list/
        (imports ../../../model/ghomodel and ../../../services/ghosrvs)

Use:
  <app-appt-list #list [(date)]="day" [(filter)]="status"
                 (apptClick)="open($event)" (create)="newAppt($event)" />

  [(date)]       Date     day to show; the list loads it by itself when it changes. "back to today" sets it.
  [(filter)]     status   'All' | 'Confirmed' | 'Checked In' | 'In Consultation' | 'Completed' | 'Cancelled' | 'No Show'
  [pageSize]     number   starting rows per page (default 15, 0 = All). The user can change it in the "Rows" dropdown: 15, 20, 30, 50, All.
                          The bottom bar shows when the list has more than 15 rows.
  [(view)]       'list' | 'calendar'   which tab is open (default 'list')
  (apptClick)    Appt     a row or calendar tile was clicked
  (create)       Date     "New appointment" clicked (gives the day shown)
  (slotClick)    { date, time: 'HH:mm' }   Calendar tab: + in a time slot clicked
  (loaded)       Appt[]   rows after each load
  reload()                refresh:  list.reload()

Data: getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1.1')
      result set found by column timeLabel:  Id, status, timeLabel, name, ageSex, visitType, patientId, reason
      Grid columns: Time | Patient | Age / Sex | Visit type | Reason for visit | Status
      (patientId is searchable, not shown). Narrower than 1000px hides Reason; under 760px Age / Sex and
      Visit type move under the name; under 620px rows become cards.
      Widths follow the component's own width (container queries), not the window.

Tabs: List (grid + pages) and Calendar (<app-appt-day>, same rows after chips/search, no extra API call).
      Needs the appt-day folder next to appt-list.

Scrolling: rows scroll inside the grid (6px scroll bar, only when needed); the header stays put.
           Optional height cap:  <app-appt-list style="--al-list-max: 520px" />

Colours: <app-appt-list style="--al-primary: #1d4ed8" />
         --al-card, --al-line, --al-text, --al-text-2 (reason), --al-muted (details), --al-primary, --al-primary-soft, --al-radius
         Status colours: .st-confirmed { --st; --st-bg; --st-fg } ... in appt-list.scss
