Lab list  <app-lab-list>   (standalone, signals)

Folder: next to doctor-home:  src/app/features/<area>/lab-list/
        (imports ../../../model/ghomodel and ../../../services/ghosrvs)

Use – component loads the labs itself:
  <app-lab-list #labList [date]="today" (labClick)="openLab($event)" (loaded)="labs.set($event)" />

Use – parent gives the rows:
  <app-lab-list [data]="rows" (labClick)="openLab($event)" />

  [date]      Date      day sent as dk1 (default today). A different day reloads.
  [data]      any[]     lab rows from the parent (an array). Left out, null or undefined = load itself.
                        Do NOT bind [data] to the same signal you fill from (loaded) – it would never load.
  [(tab)]     'ready' | 'pending'   open tab (default 'ready' = To review)
  [title]     string    heading (default 'Labs')
  (labClick)  LabItem   a row was clicked
  (loaded)    LabItem[] rows after each self-load (e.g. for a tile)
  reload()              refresh:  labList.reload()

Self-load: getdata('doctorappointments', dk1 = MM/dd/yyyy, c10 = '1.2')   (result set found by column testName)

IF @Mode = '1.2'
BEGIN
    SELECT @DateFrom = CONVERT(date, @Key1, 101);
    SELECT  LabOrderID AS Id, ServiceType AS testName, Patient AS [name], PatientIDAlt AS patientId,
            FORMAT(OrderDate, 'MMM d') AS orderedAt,
            1 AS ready,        -- 1 = result back (To review), 0 = Pending
            0 AS critical      -- 1 = red Critical label, sorted first
    FROM vLabOrders WITH (NOLOCK)
    WHERE DoctorID = @UserID AND OrderDate >= DATEADD(DAY, -7, @DateFrom) AND OrderDate < DATEADD(DAY, 1, @DateFrom)
    ORDER BY OrderDate DESC;
    RETURN;
END

Colours/height: <app-lab-list style="--ll-primary: #1d4ed8; --ll-max: 320px" />
