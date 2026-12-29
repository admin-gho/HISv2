import { Component, EventEmitter, Output, input, linkedSignal } from '@angular/core';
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
  readonly employeeId = input<string | null>(null);
  readonly isDoctor = input<boolean>(false);

  readonly leavehandle = input<number>(0);
  readonly shifthandle = input<number>(0);
  readonly experiencehandle = input<number>(0);
  readonly educationhandle = input<number>(0);
  readonly specialityhandle = input<number>(0);

  readonly sideTabIndexInput = input<number>(0, { alias: 'sideTabIndex' });
  /** Starts from the input; this component can change it. */
  readonly sideTabIndex = linkedSignal(() => this.sideTabIndexInput());
  @Output() sideTabIndexChange = new EventEmitter<number>();

  @Output() edit = new EventEmitter<EditRequest>();

  onAddNew(tag: string, title: string) {
    this.edit.emit({ tag, title, key: 'xx' });
  }

  onRowClicked(tag: string, title: string, key: any) {
    this.edit.emit({ tag, title, key });
  }

  onIndexChange(index: number) {
    this.sideTabIndex.set(index);
    this.sideTabIndexChange.emit(index);
  }
}