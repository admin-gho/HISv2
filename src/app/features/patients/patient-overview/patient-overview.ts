import { ChangeDetectionStrategy, Component, computed, inject, OnChanges, Output, EventEmitter, signal, SimpleChanges, input } from '@angular/core';
import { CurrencyPipe, NgTemplateOutlet } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { PatientInvoices } from '../../accounts/patient-invoices/patient-invoices';
import { AppointmentSummary } from '../../appointments/consultation/components/appointment-summary/appointment-summary';
import { ReusableDialogComponent } from '../../../core/controls/reusable-dialog/reusable-dialog';
import { AddNoteDialog } from '../../../core/controls/add-note-dialog/add-note-dialog';
import { GHOLabAppointmentDetails } from '../../laboratory/patient-lab-order-details/lab-appointment-details';
import { GhoIcon } from '../../../core/controls/ui/icon';
import { GhoDialog } from '../../../core/controls/ui/dialog';
import { GhoLoadError } from '../../../core/controls/ui/load-error';

type Tab = 'overview' | 'appointments' | 'labs' | 'billing';
type Row = Record<string, any>;

/** Columns never shown in tables (ids / flags). */
const HIDDEN = /^(id|appointmentid|appointment id|apptid|orderid|laborderid|nextapt|patientid|mrn|_.*)$/i;

@Component({
  selector: 'patient-overview',
  standalone: true,
  imports: [
    CurrencyPipe, NgTemplateOutlet, GhoIcon, PatientInvoices, AppointmentSummary,
    GHOLabAppointmentDetails, GhoLoadError],
  templateUrl: './patient-overview.html',
  styleUrl: './patient-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PatientDashboardComponent implements OnChanges {
  readonly patID = input<string>('0');
  @Output() editPatientEvent = new EventEmitter<void>();
  @Output() addInsuranceEvent = new EventEmitter<void>();
  @Output() editInsuranceEvent = new EventEmitter<any>();
  @Output() addContactEvent = new EventEmitter<void>();
  @Output() editContactEvent = new EventEmitter<any>();

  private srv = inject(GHOService);
  private dialog = inject(GhoDialog);

  // ---------- data (helper c10 22) ----------
  readonly pat = signal<Row>({});
  readonly lab = signal<Row[]>([]);           // Data[1]
  readonly apts = signal<Row[]>([]);          // Data[2]
  readonly invs = signal<Row[]>([]);          // Data[3]
  readonly notes = signal<Row[]>([]);         // patientnotes c10 2
  readonly loading = signal(false);
  /** Why the last load failed; '' = it worked. */
  readonly loadError = signal('');

  // ---------- UI ----------
  readonly tab = signal<Tab>('overview');
  readonly apptQuery = signal('');
  readonly labQuery = signal('');
  readonly checkingIn = signal(false);

  // blades
  isSummary = signal(false);
  aptid = signal('');
  isLabResult = signal(false);
  labOrderID = signal('0');

  // ---------- derived ----------
  readonly upcoming = computed(() => this.apts().filter(a => Number(a['nextapt']) === 1));
  readonly past = computed(() => this.apts().filter(a => Number(a['nextapt']) !== 1));
  readonly recentLabs = computed(() => this.lab().slice(0, 3));
  readonly recentVisits = computed(() => this.past().slice(0, 5));

  readonly paymentDue = computed(() => Number(this.pat()['due'] ?? 0));
  readonly canCheckIn = computed(() => !!this.pat()['NextAppointmentID'] && !!this.pat()['nextdt'] && this.pat()['AptStatus'] === 'Confirmed');

  /** Notes column is not shown in the tables. */
  readonly upcomingCols = computed(() => this.cols(this.upcoming(), ['Notes']));
  readonly pastCols = computed(() => this.cols(this.past(), ['Notes']));
  readonly labCols = computed(() => this.cols(this.lab(), []));

  readonly pastFiltered = computed(() => this.filter(this.past(), this.apptQuery()));
  readonly upcomingFiltered = computed(() => this.filter(this.upcoming(), this.apptQuery()));
  readonly labFiltered = computed(() => this.filter(this.lab(), this.labQuery()));

  /** Notes: text / date / author columns found by name; anything else shows as tags. */
  readonly noteView = computed(() => {
    const rows = this.notes();
    const keys = Object.keys(rows[0] ?? {});
    const usable = keys.filter(k => !HIDDEN.test(k) && !/id$/i.test(k));
    const dateKey = usable.find(k => /date|time|on$|when/i.test(k) && !/by$/i.test(k));
    const byKey = usable.find(k => k !== dateKey && /by$|author|user|doctor|staff|provider/i.test(k));
    const catKey = usable.find(k => ![dateKey, byKey].includes(k) && /cat|type|tag/i.test(k));
    // note text: a column named like a note, else the column with the longest text
    const rest = usable.filter(k => ![dateKey, byKey, catKey].includes(k));
    const avg = (k: string) => rows.reduce((n, r) => n + String(r[k] ?? '').length, 0) / (rows.length || 1);
    const textKey = rest.find(k => /note|text|comment|remark|desc/i.test(k)) ?? [...rest].sort((x, y) => avg(y) - avg(x))[0];
    return rows.map(r => ({
      text: textKey ? r[textKey] : '', date: dateKey ? r[dateKey] : '', by: byKey ? r[byKey] : '', cat: catKey ? r[catKey] : '',
    }));
  });

  readonly tabs = computed(() => [
    { key: 'overview' as Tab, label: 'Overview', icon: 'dashboard', count: null as string | number | null },
    { key: 'appointments' as Tab, label: 'Appointments', icon: 'event', count: this.apts().length || null },
    { key: 'labs' as Tab, label: 'Labs', icon: 'biotech', count: this.lab().length || null },
    { key: 'billing' as Tab, label: 'Billing', icon: 'receipt_long', count: this.invs().length || null },
  ]);

  get patientName(): string { return this.pat()['Patient'] ?? ''; }
  get patientMrn(): string { return this.pat()['MRN'] ?? this.pat()['ID'] ?? ''; }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['patID']) {
      this.tab.set('overview');
      this.get();
    }
  }

  // ================= API =================
  async get(): Promise<void> {
    const id = String(this.patID() ?? '').trim();
    if (!id || id === '0') {
      this.pat.set({}); this.lab.set([]); this.apts.set([]); this.invs.set([]); this.notes.set([]);
      return;
    }
    this.loading.set(true);
    this.loadError.set('');
    try {
      const r: any = await firstValueFrom(this.srv.getdata('helper', [{ T: 'dk1', V: id }, { T: 'c10', V: '22' }] as tags[]));
      if (id !== String(this.patID()).trim()) return;           // patient changed meanwhile
      if (r.Status == 1) {
        this.pat.set(r.Data?.[0]?.[0] ?? {});
        this.lab.set(r.Data?.[1] ?? []);
        this.apts.set(r.Data?.[2] ?? []);
        this.invs.set(r.Data?.[3] ?? []);
        this.getNotes();
      } else {
        this.loadError.set(r.Info || 'The server did not return this patient.');
        this.srv.openDialog('Patient overview', 'w', r.Info);
      }
    } catch {
      this.loadError.set('Check the connection and try again.');
      this.srv.openDialog('Patient overview', 'e', 'Unable to load Patient overview Information.');
    } finally {
      this.loading.set(false);
    }
  }

  async getNotes(): Promise<void> {
    try {
      const r: any = await firstValueFrom(this.srv.getdata('patientnotes', [{ T: 'dk1', V: this.patID() }, { T: 'c10', V: '2' }] as tags[]));
      this.notes.set(r.Status == 1 && r.Data?.length ? r.Data[0] ?? [] : []);
    } catch {
      this.notes.set([]);
    }
  }

  // ================= actions =================
  openAddNoteDialog(): void {
    this.dialog.open(AddNoteDialog, {
      bare: true,
      width: '480px', maxWidth: '100%', disableClose: true, panelClass: 'patient-note-dialog',
      data: { patientName: this.patientName, patientMrn: this.patID() },
    }).afterClosed().subscribe(result => { if (result === true) this.getNotes(); });
  }

  checkInNextAppointment(): void {
    const appointmentId = this.pat()['NextAppointmentID'];
    if (!appointmentId) {
      this.srv.openDialog('Appointment', 'w', 'No upcoming appointment available for check-in.');
      return;
    }
    this.dialog.open(ReusableDialogComponent, {
      bare: true,
      width: '480px', maxWidth: '100%', disableClose: true,
      data: {
        title: 'Patient Check-in',
        message: 'Do you want to check in this patient?',
        type: 'question',
        confirmText: 'Confirm Check-in',
        cancelText: 'Cancel',
        onConfirm: async () => await this.checkInAppointment(appointmentId),
      },
    });
  }

  async checkInAppointment(appointmentId: number | string): Promise<boolean> {
    this.checkingIn.set(true);
    try {
      const r: any = await firstValueFrom(this.srv.getdata('assist', [{ T: 'dk1', V: String(appointmentId) }, { T: 'c10', V: '26' }] as tags[]));
      if (r.Status === 1) {
        this.srv.openDialog('Appointment', 's', 'Patient successfully checked in.');
        this.get();
        return true;
      }
      this.srv.openDialog('Appointment', 'w', r.Info || 'Unable to check in patient.');
      return false;
    } catch (err: any) {
      this.srv.openDialog('Appointment', 'e', err?.message ?? 'Unable to check in patient. Please try again.');
      return false;
    } finally {
      this.checkingIn.set(false);
    }
  }

  openAppointmentSummary(row: any): void {
    if (!row) return;
    const id = typeof row === 'object' ? row['ID'] ?? row['AppointmentID'] ?? row['Appointment ID'] ?? row['ApptID'] : row;
    if (!id) { console.error('Appointment ID not found:', row); return; }
    this.aptid.set(String(id).trim());
    this.isSummary.set(true);
  }

  openLabResult(row: any): void {
    if (!row) return;
    const id = typeof row === 'object' ? row['ID'] ?? row['OrderID'] ?? row['LabOrderID'] : row;
    if (!id) { console.error('Lab report ID not found:', row); return; }
    this.labOrderID.set(String(id));
    this.isLabResult.set(true);
  }

  editPatient(): void { this.editPatientEvent.emit(); }
  addInsurance(): void { this.addInsuranceEvent.emit(); }
  editInsurance(tab: any): void { this.editInsuranceEvent.emit(tab); }
  onPatientPreviewChanged(url: string | null): void { this.pat.update(p => ({ ...p, Img: url })); }
  onPatientImageUploaded(_success: boolean): void {}

  // ================= helpers =================
  private cols(rows: Row[], drop: string[]): string[] {
    return Object.keys(rows[0] ?? {}).filter(k => !HIDDEN.test(k) && !drop.includes(k));
  }
  private filter(rows: Row[], q: string): Row[] {
    const s = q.trim().toLowerCase();
    return s ? rows.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(s))) : rows;
  }
  /** "OrderDate" / "Order Date" / "order_date" → "Order date" */
  label(k: string): string {
    const s = k.replace(/_/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  isStatus(k: string): boolean { return /status/i.test(k); }
  tone(v: any): string {
    const s = String(v ?? '').toLowerCase();
    if (/cancel|no.?show|reject|abnormal|critical/.test(s)) return 'red';
    if (/complete|done|paid|normal|final|result/.test(s)) return 'green';
    if (/check|progress|pending|waiting|partial|collected/.test(s)) return 'amber';
    return 'blue';
  }
  /** Upcoming list row: values found by column name (SQL aliases vary). */
  when(r: Row) { return this.pick(r, /date|time|dt$/i); }
  who(r: Row) { return this.pick(r, /doctor|dr$|provider/i); }
  dept(r: Row) { return this.pick(r, /special|dept|depart|sp$/i); }
  status(r: Row) { return this.pick(r, /status/i); }
  private pick(r: Row, re: RegExp): string {
    const k = Object.keys(r).find(k => re.test(k));
    return k ? String(r[k] ?? '') : '';
  }
}
