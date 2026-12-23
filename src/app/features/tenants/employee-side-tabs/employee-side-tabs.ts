import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { WorkSchedulesComponent } from '../work-schedules/work-schedules';
import { RecordList } from '../shared/record-list';
import { GhoIcon } from '../../../core/controls/ui/icon';

export interface EditRequest {
  tag: string;
  title: string;
  key: any;
}

interface SideTab { tag: string; label: string; title: string; icon: string; empty: string; doctorOnly?: boolean; }

/** Schedule · Leave · Experience · Education · Specialty (doctors). Same inputs / outputs as before. */
@Component({
  standalone: true,
  selector: 'app-employee-side-tabs',
  imports: [GhoIcon, WorkSchedulesComponent, RecordList],
  templateUrl: './employee-side-tabs.html',
  styleUrls: ['../shared/gho-ui.css', './employee-side-tabs.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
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

  /** Index 0 = schedule; 1.. = these lists (same order as the old tabs). */
  readonly lists: SideTab[] = [
    { tag: 'empoutofoffice', label: 'Out of office', title: 'Leave', icon: 'event_busy', empty: 'No leave or out-of-office days' },
    { tag: 'empxperience', label: 'Experience', title: 'Experience', icon: 'work_history', empty: 'No work experience added' },
    { tag: 'empducation', label: 'Education', title: 'Education', icon: 'school', empty: 'No education added' },
    { tag: 'empspecialty', label: 'Specialty', title: 'Speciality', icon: 'medical_services', empty: 'No specialties added', doctorOnly: true },
  ];

  get visibleLists(): SideTab[] { return this.lists.filter(l => !l.doctorOnly || this.isDoctor); }
  get current(): SideTab | null { return this.sideTabIndex > 0 ? this.visibleLists[this.sideTabIndex - 1] ?? null : null; }

  handleOf(tag: string): number {
    return tag === 'empoutofoffice' ? this.leavehandle : tag === 'empxperience' ? this.experiencehandle
      : tag === 'empducation' ? this.educationhandle : this.specialityhandle;
  }

  onAddNew(tag: string, title: string) { this.edit.emit({ tag, title, key: 'xx' }); }
  onRowClicked(tag: string, title: string, key: any) { this.edit.emit({ tag, title, key }); }

  onIndexChange(index: number) {
    this.sideTabIndex = index;
    this.sideTabIndexChange.emit(index);
  }
}
