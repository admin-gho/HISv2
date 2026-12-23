Doctor home dashboard  (Angular 22, standalone, signals)
=========================================================
Files:   doctor-home.ts / .html / .scss / .model.ts
Use:     <app-doctor-home [doctorName]="name" />
Folder:  src/app/features/<area>/doctor-home/
         (imports ../../../model/ghomodel and ../../../services/ghosrvs — adjust if your folder depth differs)
Layout:  set --dh-offset on the host to your app header height (default 64px)

API: GHOService.getdata('doctorappointments', tags)
Result sets are found by one column name, so their order in Data[] does not matter.
Components: appt-calendar (c10 '1'), appt-list / appt-day (c10 '1.1'), lab-list (c10 '1.2').

---------------------------------------------------------------
1) Day   dk1 = MM/dd/yyyy, c10 = '1.1'
---------------------------------------------------------------
IF @Mode = '1.1'
BEGIN
    SELECT @DateFrom = CONVERT(date, @Key1, 101);
    SELECT @DateTo   = DATEADD(DAY, 1, @DateFrom);

    -- stats for the tiles (found by: opd)  -- optional; tiles fall back to counting the list
    SELECT
        (SELECT COUNT(*) FROM vPatientAppointments WITH (NOLOCK)
          WHERE DoctorID = @UserID AND AppointmentDate >= @DateFrom AND AppointmentDate < @DateTo
            AND AppointmentStatus <> 'Cancelled') AS opd,
        (SELECT COUNT(*) FROM vPatientAppointments WITH (NOLOCK)
          WHERE DoctorID = @UserID AND AppointmentDate >= DATEADD(DAY, -1, @DateFrom) AND AppointmentDate < @DateFrom
            AND AppointmentStatus <> 'Cancelled') AS prvapts;
        -- add ips, prvips (inpatients today / yesterday) for the Inpatients tile

    -- appointments (found by: timeLabel)
    SELECT  ID AS Id, AppointmentStatus AS [status], AptTime AS timeLabel, Patient AS [name],
            LTRIM(CONCAT(Age, ' ', Gender)) AS ageSex, VisitType AS visitType,
            PatientIDAlt AS patientId, Reason AS reason
    FROM vPatientAppointments WITH (NOLOCK)
    WHERE DoctorID = @UserID AND AppointmentDate >= @DateFrom AND AppointmentDate < @DateTo
    ORDER BY AppointmentDate;

    -- labs moved to mode '1.2' (loaded by <app-lab-list>, see lab-list/README.txt)

    RETURN;
END

Status values: Confirmed, Checked In, In Consultation, Completed, Cancelled, No Show (case ignored).

---------------------------------------------------------------
2) Month  dk1 = MM/dd/yyyy, c10 = '1'   (found by: count) — loaded by appt-calendar
---------------------------------------------------------------
DECLARE @d date          = CONVERT(date, @Key1, 101);
DECLARE @MonthStart date = DATEFROMPARTS(YEAR(@d), MONTH(@d), 1);
DECLARE @MonthEnd   date = DATEADD(MONTH, 1, @MonthStart);

SELECT CONVERT(varchar(10), CAST(AppointmentTime AS date), 101) AS ApptDate,   -- MM/dd/yyyy
       COUNT(*) AS [count]
FROM Appointments WITH (NOLOCK)
WHERE DoctorID = @UserID AND AppointmentTime >= @MonthStart AND AppointmentTime < @MonthEnd
GROUP BY CAST(AppointmentTime AS date);

Index:  CREATE INDEX IX_Appointments_Doctor_Date ON Appointments (DoctorID, AppointmentTime);

---------------------------------------------------------------
Clicks
---------------------------------------------------------------
Appointment row -> /appointments?appointmentId=Id
Lab row         -> /laboratory?orderId=Id&patientId=...
Tiles Completed / Checked in / Confirmed filter today's list; Appointments / Labs / Inpatients open pages (ROUTES in doctor-home.ts)
