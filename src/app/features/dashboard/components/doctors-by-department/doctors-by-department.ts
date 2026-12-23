import { Component, SimpleChanges, input } from '@angular/core';
import { CommonModule } from '@angular/common';

interface DepartmentDoctor {
  name: string;
  present: number;
  onLeave: number;
  notCheckedIn: number;
  total: number;
  color: string;
}

@Component({
  selector: 'doctors-by-department',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './doctors-by-department.html',
  styleUrl: './doctors-by-department.css'
})
export class DoctorsByDepartmentComponent {

  readonly doctorsByDepartment = input<any[]>([]);

   ngOnChanges(changes: SimpleChanges): void {

    if (changes['doctorsByDepartment']) {

    }
  }


  departments: DepartmentDoctor[] = [

    {
      name: 'Anaesthesiology',
      present: 2,
      onLeave: 0,
      notCheckedIn: 0,
      total: 2,
      color: '#0caf1a'
    },

    {
      name: 'Cardiology',
      present: 3,
      onLeave: 1,
      notCheckedIn: 0,
      total: 4,
      color: '#ff0000'
    },

    {
      name: 'Dermatology',
      present: 0,
      onLeave: 0,
      notCheckedIn: 1,
      total: 1,
      color: '#ffd21c'
    },

    {
      name: 'Gastroenterology',
      present: 2,
      onLeave: 0,
      notCheckedIn: 0,
      total: 2,
      color: '#c77dff'
    },

    {
      name: 'General & Laparoscopic Surgeries',
      present: 2,
      onLeave: 0,
      notCheckedIn: 0,
      total: 2,
      color: '#ff8a70'
    },

    {
      name: 'General Medicine',
      present: 4,
      onLeave: 1,
      notCheckedIn: 1,
      total: 6,
      color: '#4dabf7'
    },

    {
      name: 'Neurology',
      present: 2,
      onLeave: 0,
      notCheckedIn: 1,
      total: 3,
      color: '#845ef7'
    },

    {
      name: 'Nephrology',
      present: 1,
      onLeave: 1,
      notCheckedIn: 0,
      total: 2,
      color: '#20c997'
    },

    {
      name: 'Oncology',
      present: 3,
      onLeave: 0,
      notCheckedIn: 1,
      total: 4,
      color: '#f06595'
    },

    {
      name: 'Orthopaedics',
      present: 3,
      onLeave: 1,
      notCheckedIn: 0,
      total: 4,
      color: '#fab005'
    },

    {
      name: 'Paediatrics',
      present: 2,
      onLeave: 0,
      notCheckedIn: 0,
      total: 2,
      color: '#15aabf'
    },

    {
      name: 'Psychiatry',
      present: 1,
      onLeave: 0,
      notCheckedIn: 1,
      total: 2,
      color: '#ae3ec9'
    }

  ];

}