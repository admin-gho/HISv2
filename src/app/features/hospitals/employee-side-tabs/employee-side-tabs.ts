import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHODataTable } from '../../../core/controls/table/table';
import { WorkSchedulesComponent } from '../work-schedules/work-schedules';
import { GhoTabs, GhoTab, GhoTabLabel } from '../../../core/controls/ui/tabs';

export interface EditRequest {
  tag: string;
  title: string;
  key: any;
}

@Component({
  standalone: true,
  selector: 'app-employee-side-tabs',
  imports: [CommonModule, GhoTabs, GhoTab, GhoTabLabel, GHODataTable, WorkSchedulesComponent],
  templateUrl: './employee-side-tabs.html',
})
export class EmployeeSideTabs {
  @Input() employeeId: string | null = null;
  @Input() isDoctor: boolean = false;

  @Input() leavehandle: number = 0;
  @Input() shifthandle: number = 0;
  @Input() experiencehandle: number = 0;
  @Input() educationhandle: number = 0;
  @Input() specialityhandle: number = 0;

  @Input() sideTabIndex: number = 0;
  @Output() sideTabIndexChange = new EventEmitter<number>();

  @Output() edit = new EventEmitter<EditRequest>();

  onAddNew(tag: string, title: string) {
    this.edit.emit({ tag, title, key: 'xx' });
  }

  onRowClicked(tag: string, title: string, key: any) {
    this.edit.emit({ tag, title, key });
  }

  onIndexChange(index: number) {
    this.sideTabIndex = index;
    this.sideTabIndexChange.emit(index);
  }
}