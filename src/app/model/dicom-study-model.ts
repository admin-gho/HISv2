export interface DicomInstance {
  file: File;
  sopInstanceUID: string;
  instanceNumber: number;
}

export interface DicomSeries {
  seriesInstanceUID: string;
  seriesDescription: string;
  modality: string;
  instances: DicomInstance[];
}

export interface DicomStudy {
  studyInstanceUID: string;
  patientName: string;
  patientId: string;
  studyDate: string;
  studyDescription: string;
  series: Map<string, DicomSeries>;
}