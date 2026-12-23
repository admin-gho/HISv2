import { Component } from '@angular/core';
import { ColumnField } from './column-field.model';
import { NgClass } from '@angular/common';

interface GridItem {
  id: number;
  label: string;
  weight: number; // used to derive flex-basis
}

@Component({
  selector: 'dynamic-f',
  templateUrl: './dynamic-form-fields.component.html',
  styleUrls: ['./dynamic-form-fields.component.css'],
   imports: [NgClass,
  ],
})
export class DynamicFormFieldsComponent { 
  items: GridItem[] = [
    { id: 1, label: 'Short', weight: 1 },
    { id: 2, label: 'A medium length item', weight: 2 },
    { id: 3, label: 'This one is quite a bit longer than the rest', weight: 3 },
    { id: 4, label: 'Tiny', weight: 1 },
    { id: 5, label: 'Another medium one here', weight: 2 },
    { id: 6, label: 'X', weight: 1 },
  ];
  basisFor(item: GridItem): string {
    const base = 120; 
    return `${base + item.weight * 80}px`;
  }
}
