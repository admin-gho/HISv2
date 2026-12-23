# PRx.Care Angular 22 Doctor Week Calendar

Standalone Angular 22 component with Monday-Sunday columns and 30-minute slots from 8 AM to 5 PM.

## Install

Copy these 3 files into `src/app/doctor-week-calendar/`, then import `DoctorWeekCalendar` into your parent standalone component's `imports` array.

```html
<app-doctor-week-calendar
  [doctorId]="1"
  (weekChange)="loadWeek($event)"
  (slotClick)="newAppointment($event)"
  (appointmentClick)="editAppointment($event)" />
```

Load appointments via a ViewChild reference or pass a service response to `setAppointments(data)`:

```typescript
@ViewChild(DoctorWeekCalendar) calendar!: DoctorWeekCalendar;

loadWeek(event: {startDate: Date; endDate: Date; doctorId: number}) {
  // Fetch GET /api/appointments/doctor-week?doctorId=...&startDate=...&endDate=...
  // this.calendar.setAppointments(result);
}
```

Sample appointment:

```typescript
{
  id: 101, patientId: 24926, patientName: 'John Mathew', doctorId: 1,
  start: '2026-11-25T08:00:00', end: '2026-11-25T08:30:00', type: 'Follow-up'
}
```

Notes: Replace sample `doctors` with your API data. This lightweight implementation paints longer bookings in each 30-minute cell; it does not merge them into a single vertically-spanning card or handle overlapping appointments. It uses local-time ISO strings without timezone offsets.
