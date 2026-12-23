import {
  ChangeDetectorRef,
  Component,
  inject,
  input
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { GHOService } from '../../../services/ghosrvs';
import { GHOUtitity } from '../../../services/utilities';
import {
  ghoresult,
  tags
} from '../../../model/ghomodel';

import { GhoIcon } from '../../../core/controls/ui/icon';


@Component({
  standalone: true,
  selector: 'lab-result-entery',
  imports: [CommonModule, FormsModule, GhoIcon],

  templateUrl: './lab-result-entery.html',

  styleUrls: ['./lab-result-entery.css']
})
export class LabResultEntery {

  constructor(
    private cdr: ChangeDetectorRef
  ) {}

  readonly labOrderID = input<string>();
  patientid: string = '0';
  srv = inject(GHOService);
  utl = inject(GHOUtitity);
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  visitDate = new Date();
  idx: number = 0;

  editingRow: number | null = null;

  labResults = [

    {
      sampleNo: 'S001',
      testName: 'Hemoglobin',
      result: '13.5',
      unit: 'g/dL'
    },

    {
      sampleNo: 'S001',
      testName: 'White Blood Cell Count',
      result: '7,500',
      unit: 'cells/µL'
    },

    {
      sampleNo: 'S001',
      testName: 'Platelet Count',
      result: '250,000',
      unit: 'cells/µL'
    },

    {
      sampleNo: 'S002',
      testName: 'Total Cholesterol',
      result: '185',
      unit: 'mg/dL'
    },

    {
      sampleNo: 'S002',
      testName: 'Triglycerides',
      result: '160',
      unit: 'mg/dL'
    },

    {
      sampleNo: 'S003',
      testName: 'Urine Protein',
      result: 'Negative',
      unit: '-'
    }

  ];



  toggleEdit(index: number): void {

    if (this.editingRow === index) {

      const updatedRow = this.labResults[index];

      this.editingRow = null;

    }


    else {

      this.editingRow = index;

    }

    this.cdr.detectChanges();
  }




  addTest(): void {

    const newTest = {
      sampleNo: this.getNextSampleNumber(),
      testName: '',
      result: '',
      unit: ''
    };


    this.labResults.push(newTest);
    const newRowIndex = this.labResults.length - 1;
    this.editingRow = newRowIndex;
    this.cdr.detectChanges();
  }


  deleteRow(index: number): void {

    const deletedRow = this.labResults[index];
    this.labResults.splice(index, 1);

    if (this.editingRow === index) {

      this.editingRow = null;

    }

    else if (
      this.editingRow !== null &&
      this.editingRow > index
    ) {

      // Adjust editing index because array shifted
      this.editingRow--;

    }


    // Update UI
    this.cdr.detectChanges();
  }



  private getNextSampleNumber(): string {

    let maxSampleNumber = 0;


    for (const row of this.labResults) {

      const match = row.sampleNo.match(/^S(\d+)$/);

      if (match) {

        const number = Number(match[1]);

        if (number > maxSampleNumber) {
          maxSampleNumber = number;
        }

      }

    }


    const nextNumber = maxSampleNumber + 1;


    return `S${nextNumber.toString().padStart(3, '0')}`;
  }

}

