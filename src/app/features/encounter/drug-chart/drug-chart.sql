/* =====================================================================
   Inpatient drug chart (MAR) — tables + procedure for getdata('ipdrugchart')
   Tags:  dk1 = admission / encounter id,  dk2 = chart day (yyyy-MM-dd) for mode 1, patient id for writes
          c1  = JSON body,  c10 = mode
   Modes: 1    list: medications (Data[0]) + doses on dk2 (Data[1])
          1.1  record dose   {DrugChartId, AdminDate, ScheduledTime, Status, AdministeredAt, Dose, InstructedBy, GivenBy, Notes}
          1.2  continue      {DrugChartId, InstructedBy, Notes, By}
          1.3  stop          {DrugChartId, InstructedBy, StopReason, By}
          1.4  add           {DrugName, Dose, Route, Frequency, Times, StartDate, Instructions, IsPRN, PrescribedBy, By}
   Validation errors are raised with THROW 50001 (message = text for the user).
   Every table has an IDENTITY primary key; no foreign key constraints (links are checked in the procedure).
   ===================================================================== */

IF OBJECT_ID('dbo.IPDrugChart', 'U') IS NULL
CREATE TABLE dbo.IPDrugChart (
    DrugChartId      INT IDENTITY(1,1) CONSTRAINT PK_IPDrugChart PRIMARY KEY,
    AdmissionId      VARCHAR(50)    NOT NULL,
    PatientId        VARCHAR(50)    NULL,
    DrugName         NVARCHAR(200)  NOT NULL,
    Dose             NVARCHAR(100)  NOT NULL,
    Route            NVARCHAR(30)   NOT NULL,
    Frequency        VARCHAR(20)    NOT NULL,
    Times            VARCHAR(100)   NULL,          -- "06:00,18:00" overrides the frequency's default times
    StartDate        DATETIME2(0)   NOT NULL,
    Instructions     NVARCHAR(500)  NULL,
    IsPRN            BIT            NOT NULL CONSTRAINT DF_IPDrugChart_IsPRN DEFAULT (0),
    PrescribedBy     NVARCHAR(150)  NOT NULL,
    Status           VARCHAR(10)    NOT NULL CONSTRAINT DF_IPDrugChart_Status DEFAULT ('Active')
                                    CONSTRAINT CK_IPDrugChart_Status CHECK (Status IN ('Active', 'Stopped')),
    StoppedAt        DATETIME2(0)   NULL,
    StoppedBy        NVARCHAR(150)  NULL,
    StopReason       NVARCHAR(300)  NULL,
    LastContinuedAt  DATETIME2(0)   NULL,
    LastContinuedBy  NVARCHAR(150)  NULL,
    CreatedBy        NVARCHAR(150)  NULL,
    CreatedAt        DATETIME2(0)   NOT NULL CONSTRAINT DF_IPDrugChart_CreatedAt DEFAULT (SYSDATETIME()),
    ModifiedAt       DATETIME2(0)   NULL
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_IPDrugChart_Admission')
    CREATE INDEX IX_IPDrugChart_Admission ON dbo.IPDrugChart (AdmissionId, Status);
GO

IF OBJECT_ID('dbo.IPDrugChartAdmin', 'U') IS NULL
CREATE TABLE dbo.IPDrugChartAdmin (
    AdminId          INT IDENTITY(1,1) CONSTRAINT PK_IPDrugChartAdmin PRIMARY KEY,
    DrugChartId      INT            NOT NULL,      -- IPDrugChart.DrugChartId (no FK)
    AdminDate        DATE           NOT NULL,
    ScheduledTime    VARCHAR(5)     NOT NULL CONSTRAINT DF_IPDrugChartAdmin_Time DEFAULT (''),   -- '' = PRN / STAT
    Status           VARCHAR(10)    NOT NULL CONSTRAINT CK_IPDrugChartAdmin_Status CHECK (Status IN ('Given', 'Held', 'Refused')),
    AdministeredAt   DATETIME2(0)   NOT NULL,
    Dose             NVARCHAR(100)  NULL,
    GivenBy          NVARCHAR(150)  NULL,
    InstructedBy     NVARCHAR(150)  NOT NULL,
    Notes            NVARCHAR(500)  NULL,
    CreatedAt        DATETIME2(0)   NOT NULL CONSTRAINT DF_IPDrugChartAdmin_CreatedAt DEFAULT (SYSDATETIME())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'UX_IPDrugChartAdmin_Slot')
    CREATE UNIQUE INDEX UX_IPDrugChartAdmin_Slot ON dbo.IPDrugChartAdmin (DrugChartId, AdminDate, ScheduledTime) WHERE ScheduledTime <> '';
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_IPDrugChartAdmin_Day')
    CREATE INDEX IX_IPDrugChartAdmin_Day ON dbo.IPDrugChartAdmin (AdminDate, DrugChartId);
GO

/* Continue / stop history (who instructed, when, why) */
IF OBJECT_ID('dbo.IPDrugChartReview', 'U') IS NULL
CREATE TABLE dbo.IPDrugChartReview (
    ReviewId         INT IDENTITY(1,1) CONSTRAINT PK_IPDrugChartReview PRIMARY KEY,
    DrugChartId      INT            NOT NULL,      -- IPDrugChart.DrugChartId (no FK)
    Action           VARCHAR(10)    NOT NULL CONSTRAINT CK_IPDrugChartReview_Action CHECK (Action IN ('Continue', 'Stop')),
    InstructedBy     NVARCHAR(150)  NOT NULL,
    Notes            NVARCHAR(500)  NULL,
    RecordedBy       NVARCHAR(150)  NULL,
    RecordedAt       DATETIME2(0)   NOT NULL CONSTRAINT DF_IPDrugChartReview_At DEFAULT (SYSDATETIME())
);
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = 'IX_IPDrugChartReview_Chart')
    CREATE INDEX IX_IPDrugChartReview_Chart ON dbo.IPDrugChartReview (DrugChartId);
GO

CREATE OR ALTER PROCEDURE dbo.IPDrugChartData
    @Mode VARCHAR(10),
    @dk1  VARCHAR(50),             -- admission id
    @dk2  VARCHAR(50) = NULL,      -- mode 1: day (yyyy-MM-dd); writes: patient id
    @c1   NVARCHAR(MAX) = NULL     -- JSON body
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    /* ---------- 1: list ---------- */
    IF @Mode = '1'
    BEGIN
        DECLARE @Day DATE = TRY_CONVERT(DATE, @dk2, 23);
        IF @Day IS NULL SET @Day = CAST(SYSDATETIME() AS DATE);

        SELECT c.DrugChartId, c.DrugName, c.Dose, c.Route, c.Frequency, c.Times, c.StartDate, c.Instructions, c.IsPRN,
               c.PrescribedBy, c.Status, c.StoppedAt, c.StoppedBy, c.StopReason, c.LastContinuedAt, c.LastContinuedBy
        FROM dbo.IPDrugChart c
        WHERE c.AdmissionId = @dk1
          AND CAST(c.StartDate AS DATE) <= @Day
          AND (c.Status = 'Active' OR CAST(c.StoppedAt AS DATE) >= DATEADD(DAY, -7, @Day))   -- stopped in the last week stay visible
        ORDER BY c.Status, c.DrugName;

        SELECT a.AdminId, a.DrugChartId, a.ScheduledTime, a.Status, a.AdministeredAt, a.Dose, a.GivenBy, a.InstructedBy, a.Notes
        FROM dbo.IPDrugChartAdmin a
        JOIN dbo.IPDrugChart c ON c.DrugChartId = a.DrugChartId
        WHERE c.AdmissionId = @dk1 AND a.AdminDate = @Day
        ORDER BY a.AdministeredAt;
        RETURN;
    END;

    /* ---------- 1.1: record dose ---------- */
    IF @Mode = '1.1'
    BEGIN
        ;WITH j AS (
            SELECT * FROM OPENJSON(@c1) WITH (
                DrugChartId INT, AdminDate DATE, ScheduledTime VARCHAR(5), Status VARCHAR(10), AdministeredAt DATETIME2(0),
                Dose NVARCHAR(100), InstructedBy NVARCHAR(150), GivenBy NVARCHAR(150), Notes NVARCHAR(500))
        )
        SELECT * INTO #give FROM j;

        IF NOT EXISTS (SELECT 1 FROM #give g JOIN dbo.IPDrugChart c ON c.DrugChartId = g.DrugChartId AND c.AdmissionId = @dk1)
            THROW 50001, 'Medication not found on this admission.', 1;
        IF EXISTS (SELECT 1 FROM #give WHERE NULLIF(LTRIM(InstructedBy), '') IS NULL)
            THROW 50001, 'Instructed by is required.', 1;
        IF EXISTS (SELECT 1 FROM #give WHERE Status NOT IN ('Given', 'Held', 'Refused'))
            THROW 50001, 'Outcome must be Given, Held or Refused.', 1;
        IF EXISTS (SELECT 1 FROM #give WHERE Status = 'Given' AND NULLIF(LTRIM(Dose), '') IS NULL)
            THROW 50001, 'Dose given is required.', 1;
        IF EXISTS (SELECT 1 FROM #give WHERE Status <> 'Given' AND NULLIF(LTRIM(Notes), '') IS NULL)
            THROW 50001, 'A reason is required when a dose is held or refused.', 1;
        IF EXISTS (SELECT 1 FROM #give WHERE AdministeredAt > DATEADD(MINUTE, 5, SYSDATETIME()))
            THROW 50001, 'Time given cannot be in the future.', 1;
        IF EXISTS (SELECT 1 FROM #give g JOIN dbo.IPDrugChart c ON c.DrugChartId = g.DrugChartId
                   WHERE c.Status = 'Stopped' AND g.AdministeredAt >= c.StoppedAt)
            THROW 50001, 'This medication was stopped before that time.', 1;
        IF EXISTS (SELECT 1 FROM #give g JOIN dbo.IPDrugChartAdmin a
                     ON a.DrugChartId = g.DrugChartId AND a.AdminDate = g.AdminDate AND a.ScheduledTime = ISNULL(g.ScheduledTime, '')
                   WHERE ISNULL(g.ScheduledTime, '') <> '')
            THROW 50001, 'This dose has already been recorded.', 1;

        INSERT dbo.IPDrugChartAdmin (DrugChartId, AdminDate, ScheduledTime, Status, AdministeredAt, Dose, GivenBy, InstructedBy, Notes)
        SELECT DrugChartId, AdminDate, ISNULL(ScheduledTime, ''), Status, AdministeredAt, NULLIF(Dose, ''), GivenBy, LTRIM(RTRIM(InstructedBy)), NULLIF(Notes, '')
        FROM #give;

        SELECT SCOPE_IDENTITY() AS AdminId;
        RETURN;
    END;

    /* ---------- 1.2 continue / 1.3 stop ---------- */
    IF @Mode IN ('1.2', '1.3')
    BEGIN
        DECLARE @Id INT, @By NVARCHAR(150), @Instr NVARCHAR(150), @Note NVARCHAR(500);
        SELECT @Id = DrugChartId, @Instr = LTRIM(RTRIM(InstructedBy)), @By = [By],
               @Note = NULLIF(LTRIM(RTRIM(COALESCE(StopReason, Notes))), '')
        FROM OPENJSON(@c1) WITH (DrugChartId INT, InstructedBy NVARCHAR(150), [By] NVARCHAR(150), StopReason NVARCHAR(300), Notes NVARCHAR(500));

        IF NOT EXISTS (SELECT 1 FROM dbo.IPDrugChart WHERE DrugChartId = @Id AND AdmissionId = @dk1)
            THROW 50001, 'Medication not found on this admission.', 1;
        IF NULLIF(@Instr, '') IS NULL
            THROW 50001, 'Instructed by is required.', 1;
        IF EXISTS (SELECT 1 FROM dbo.IPDrugChart WHERE DrugChartId = @Id AND Status = 'Stopped')
            THROW 50001, 'This medication is already stopped.', 1;
        IF @Mode = '1.3' AND @Note IS NULL
            THROW 50001, 'A reason is required to stop a medication.', 1;

        BEGIN TRAN;
            IF @Mode = '1.2'
                UPDATE dbo.IPDrugChart SET LastContinuedAt = SYSDATETIME(), LastContinuedBy = @Instr, ModifiedAt = SYSDATETIME()
                WHERE DrugChartId = @Id;
            ELSE
                UPDATE dbo.IPDrugChart SET Status = 'Stopped', StoppedAt = SYSDATETIME(), StoppedBy = @Instr, StopReason = @Note, ModifiedAt = SYSDATETIME()
                WHERE DrugChartId = @Id;

            INSERT dbo.IPDrugChartReview (DrugChartId, Action, InstructedBy, Notes, RecordedBy)
            VALUES (@Id, IIF(@Mode = '1.2', 'Continue', 'Stop'), @Instr, @Note, @By);
        COMMIT;

        SELECT @Id AS DrugChartId;
        RETURN;
    END;

    /* ---------- 1.4: add medication ---------- */
    IF @Mode = '1.4'
    BEGIN
        ;WITH j AS (
            SELECT * FROM OPENJSON(@c1) WITH (
                DrugName NVARCHAR(200), Dose NVARCHAR(100), Route NVARCHAR(30), Frequency VARCHAR(20), Times VARCHAR(100),
                StartDate DATETIME2(0), Instructions NVARCHAR(500), IsPRN BIT, PrescribedBy NVARCHAR(150), [By] NVARCHAR(150))
        )
        SELECT * INTO #add FROM j;

        IF EXISTS (SELECT 1 FROM #add WHERE NULLIF(LTRIM(DrugName), '') IS NULL OR NULLIF(LTRIM(Dose), '') IS NULL)
            THROW 50001, 'Drug and dose are required.', 1;
        IF EXISTS (SELECT 1 FROM #add WHERE NULLIF(LTRIM(PrescribedBy), '') IS NULL)
            THROW 50001, 'Prescribed by is required.', 1;

        INSERT dbo.IPDrugChart (AdmissionId, PatientId, DrugName, Dose, Route, Frequency, Times, StartDate, Instructions, IsPRN, PrescribedBy, CreatedBy)
        SELECT @dk1, @dk2, LTRIM(RTRIM(DrugName)), LTRIM(RTRIM(Dose)), ISNULL(Route, 'PO'), ISNULL(Frequency, 'OD'), NULLIF(Times, ''),
               ISNULL(StartDate, SYSDATETIME()), NULLIF(Instructions, ''), ISNULL(IsPRN, 0), LTRIM(RTRIM(PrescribedBy)), [By]
        FROM #add;

        SELECT SCOPE_IDENTITY() AS DrugChartId;
        RETURN;
    END;

    THROW 50001, 'Unknown mode.', 1;
END;
GO
