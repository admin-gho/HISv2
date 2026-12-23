Inpatients  <app-inpatients>   (standalone, signals)

Folder: next to clinic-consultation:  src/app/features/enc/inpatients/
Imports ../clinic-consultation/clinic-consultation.component (ClinicConsultationComponent)
        ../patient-info-vertical/patient-info-vertical       (PatientInfoVertical)  <- check path/class name
        ../../../model/ghomodel, ../../../services/ghosrvs

Tab 1 "Inpatients": a tile per admitted patient – name, age/sex, ward/bed, admitted date,
       days in hospital (New today / 1–6 grey / 7–13 amber / 14+ red), diagnosis.
       Search (name, MRN, ward, bed), sort (Longest stay, Name, Ward / bed), refresh.
Tab 2 (patient name): opens on tile click.
       Column 1: <app-patient-info-vertical [patientId]="…" />   <- change the input name if yours differs
       Column 2: <app-clinic-consultation [encounterId] [patientId] [patientName] [ageSex] (saved) />
       Stacks into one column below 1024px.

Data: getdata('doctorappointments', dk1 = today MM/dd/yyyy, c10 = '1.3')
      result set found by column admittedOn. [days] is taken from SQL; if a row has none it is counted from admittedOn.
      Do NOT return a column named [admitted] – the code uses that name for the parsed admission date.

IF @Mode = '1.3'
BEGIN
    SELECT  ID                                   AS Id,
            EncounterIDAlt                       AS encounterId,   -- encounter shown in the consultation (use your column)
            PatientIDAlt                         AS patientId,     -- MRN for patient info + consultation (use your column)
            Patient                              AS [name],
            LTRIM(CONCAT(Age, ' ', Gender))      AS ageSex,
            BedNo                                AS ward,          -- use the ward name column if the view has one
            BedID                                AS bed,
            DATEDIFF(DAY, CAST(AdmissionDate AS date), CAST(ISNULL(DischargeDate, GETDATE()) AS date)) AS [days],
            dbo.GetDateMH12(AdmissionDate)       AS admittedOn,
            Diagnosis                            AS diagnosis
    FROM vPatientAdmissions WITH (NOLOCK)
    WHERE Discharged = 0
      AND DoctorID = @UserID;                                        -- only this doctor's patients (if wanted)
    RETURN;
END


---------------------------------------------------------------
Top bar (first tab) – which admissions to show
---------------------------------------------------------------
Each option reloads: getdata('inpatientAdmission', dk1, c1, c10 = '1.1')
  c1 = current           dk1 = today          still in hospital
  c1 = admittedToday     dk1 = today          admitted today
  c1 = dischargedToday   dk1 = today          discharged today
  c1 = admissionDate     dk1 = picked date    admitted on that date

Example WHERE (use your parameter name for c1, e.g. @C1, and your column names):

    DECLARE @d date = CONVERT(date, @Key1, 101);
    ...
    WHERE (@C1 = 'current'          AND Discharged = 0)
       OR (@C1 = 'admittedToday'    AND CAST(AdmissionDate AS date) = @d)
       OR (@C1 = 'dischargedToday'  AND CAST(DischargeDate AS date) = @d)
       OR (@C1 = 'admissionDate'    AND CAST(AdmissionDate AS date) = @d)
