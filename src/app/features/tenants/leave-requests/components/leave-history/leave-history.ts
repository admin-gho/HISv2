import { ChangeDetectionStrategy, Component, computed, inject, OnInit, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GHOService } from '../../../../../services/ghosrvs';
import { tags } from '../../../../../model/ghomodel';
import { colLabel, initials, mmddyyyy, tone } from '../../../shared/gho-ui';
import { ROLES, leaveDays, roleLabel } from '../../leave-shared';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

export interface LeaveRequest {
  ID: number;
  EmployeeName: string;
  EmpRole: string;
  StartDate: string;
  EndDate?: string;
  Reason?: string;
  LeaveStatus?: string;
  ApprovalRemarks?: string;
}

type Range = '7' | '30' | '90' | 'month' | 'custom';

/** Leave history with quick date ranges, employee / role / status filters. Same API: appadmin c10 3. */
@Component({
  standalone: true,
  selector: 'app-leave-history',
  imports: [GhoIcon],
  templateUrl: './leave-history.html',
  styleUrls: ['../../../shared/gho-ui.css', './leave-history.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeaveHistory implements OnInit {
  private srv = inject(GHOService);

  readonly roles = Object.entries(ROLES).map(([v, label]) => ({ v, label }));
  readonly ranges: { key: Range; label: string }[] = [
    { key: '7', label: 'Last 7 days' }, { key: '30', label: 'Last 30 days' }, { key: '90', label: 'Last 90 days' },
    { key: 'month', label: 'This month' }, { key: 'custom', label: 'Custom' },
  ];
  readonly statuses = [{ v: '', label: 'All' }, { v: '1', label: 'Approved' }, { v: '2', label: 'Rejected' }];

  readonly range = signal<Range>('30');
  readonly fromDate = signal(this.daysAgo(29));
  readonly toDate = signal(this.today());
  readonly employeeName = signal('');
  readonly selectedRole = signal('');
  readonly selectedLeaveStatus = signal('');

  readonly rows = signal<LeaveRequest[]>([]);
  readonly loading = signal(false);
  readonly loaded = signal(false);

  /** Table columns: SQL columns minus ids; employee first. */
  readonly cols = computed(() => Object.keys(this.rows()[0] ?? {}).filter(k => !/^id$|^_|id$/i.test(k)));
  readonly summary = computed(() => {
    let approved = 0, rejected = 0, days = 0;
    for (const r of this.rows()) {
      const s = this.statusOf(r);
      if (/approv/i.test(s)) approved++; else if (/reject/i.test(s)) rejected++;
      days += leaveDays(r.StartDate, r.EndDate) ?? 0;
    }
    return { total: this.rows().length, approved, rejected, days };
  });

  ngOnInit(): void { this.getLeaveHistory(); }

  setRange(r: Range) {
    this.range.set(r);
    const t = this.today();
    if (r === 'month') { this.fromDate.set(new Date(t.getFullYear(), t.getMonth(), 1)); this.toDate.set(t); }
    else if (r !== 'custom') { this.fromDate.set(this.daysAgo(Number(r) - 1)); this.toDate.set(t); }
    if (r !== 'custom') this.getLeaveHistory();
  }
  onFromDateSelected(v: string) { const d = this.parseIso(v); if (d) { this.fromDate.set(d); this.range.set('custom'); } }
  onToDateSelected(v: string) { const d = this.parseIso(v); if (d) { this.toDate.set(d); this.range.set('custom'); } }
  setStatus(v: string) { this.selectedLeaveStatus.set(v); this.getLeaveHistory(); }

  async getLeaveHistory() {
    if (this.fromDate() > this.toDate()) { this.srv.openDialog('Leave History', 'w', 'The From date is after the To date.'); return; }
    const tv: tags[] = [
      { T: 'dk1', V: mmddyyyy(this.fromDate()) },
      { T: 'dk2', V: mmddyyyy(this.toDate()) },
      { T: 'c1', V: this.employeeName().trim() },
      { T: 'c2', V: this.selectedRole() },
      { T: 'c3', V: this.selectedLeaveStatus() },
      { T: 'c10', V: '3' },
    ];
    this.loading.set(true);
    try {
      const r: any = await firstValueFrom(this.srv.getdata('appadmin', tv));
      this.rows.set(Array.isArray(r?.Data?.[0]) ? r.Data[0] : []);
    } catch (err: any) {
      this.srv.openDialog('Leave History', 'e', err?.message ?? 'Failed to load leave history.');
    } finally {
      this.loading.set(false);
      this.loaded.set(true);
    }
  }

  searchLeaveHistory(): void { this.getLeaveHistory(); }

  clearFilters(): void {
    this.employeeName.set('');
    this.selectedRole.set('');
    this.selectedLeaveStatus.set('');
    this.setRange('30');
  }

  get anyFilter(): boolean { return !!(this.employeeName() || this.selectedRole() || this.selectedLeaveStatus() || this.range() !== '30'); }

  // helpers
  iso(d: Date) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
  statusOf(r: any): string { return String(r?.LeaveStatus ?? r?.Status ?? ''); }
  isStatus(k: string) { return /status/i.test(k); }
  isName(k: string) { return /employee\s*name|^name$/i.test(k); }
  isRole(k: string) { return /role/i.test(k); }
  isText(k: string) { return /reason|remark|note/i.test(k); }
  label = colLabel;
  tone = tone;
  initials = initials;
  role = roleLabel;
  days = leaveDays;
  private today() { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  private daysAgo(n: number) { const t = this.today(); return new Date(t.getFullYear(), t.getMonth(), t.getDate() - n); }
  private parseIso(v: string): Date | null {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v ?? '');
    return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
  }
}
