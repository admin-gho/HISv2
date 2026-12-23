import { Component } from '@angular/core';
import { DicomStudy } from '../../model/dicom-study-model';


@Component({
  selector: 'app-dicom-viewer-container',
  imports: [],
  templateUrl: './dicom-viewer-container.html',
})
export class DicomViewerContainer {
  selectedStudy: DicomStudy | null = null;

}
