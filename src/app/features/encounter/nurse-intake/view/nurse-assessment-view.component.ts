import { Component, input } from '@angular/core';
import { DatePipe } from '@angular/common';
import { GhoIcon } from '../../../../core/controls/ui/icon';

/**
 * Read-only nurse assessment: plain text, no fields. Used when the assessment is signed off.
 * <app-nurse-assessment-view [data]="data()" />
 */
@Component({
  selector: 'nurse-assessment-view',
  standalone: true,
  imports: [DatePipe, GhoIcon],
  templateUrl: './nurse-assessment-view.component.html',
  styleUrl: './nurse-assessment-view.component.scss',
})
export class NurseAssessmentView {
  readonly data = input<any>({});
  readonly vital = input<any>({});

  /** Text or "Not recorded". */
  text(value: any): string {
    const t = (value ?? '').toString().trim();
    return t && t !== 'Not Assessed' ? t : '';
  }

  /** Vitals list: works with an array (old) or the vitals component object { Vitals: [...] }. */
  vitalsList(): any[] {
    const v = this.data()?.Vitals;
    if (Array.isArray(v)) return v;
    if (v && Array.isArray(v.Vitals)) return v.Vitals;
    return [];
  }

  /** When the vitals were recorded (vitals component object only). */
  vitalsTime(): string | null {
    const v = this.data()?.Vitals;
    return v && !Array.isArray(v) ? v.RecordedAt ?? null : null;
  }

  /** Vitals that have a value, as "BP 120/80 mmHg", "Heart rate 82 bpm"… */
  vitalsText(): { label: string; value: string; flag: string }[] {
    const list = this.vitalsList();
    const num = (x: any) => (x === null || x === undefined || x === '' || !Number.isFinite(Number(x)) ? null : Number(x));
    const label = (v: any) => (v.Label ?? v.Key ?? '').replace(/\s*\(.*\)\s*$/, '');
    const flag = (v: any) => {
      const n = num(v.Value);
      if (n == null) return '';
      if (v.Low != null && n < v.Low) return 'Low';
      if (v.High != null && n > v.High) return 'High';
      return '';
    };

    const out: { label: string; value: string; flag: string }[] = [];
    const sys = list.find(v => v.Key === 'Systolic'), dia = list.find(v => v.Key === 'Diastolic');
    const s = num(sys?.Value), d = num(dia?.Value);
    if (s != null || d != null) {
      out.push({ label: 'BP', value: `${s ?? '—'}/${d ?? '—'} ${sys?.Unit ?? 'mmHg'}`, flag: flag(sys ?? {}) || flag(dia ?? {}) });
    }
    for (const v of list) {
      if (v.Key === 'Systolic' || v.Key === 'Diastolic') continue;
      const n = num(v.Value);
      if (n != null) out.push({ label: label(v), value: `${n} ${v.Unit ?? ''}`.trim(), flag: flag(v) });
    }
    const bmi = num(this.data()?.Vitals?.Bmi);
    if (bmi != null) out.push({ label: 'BMI', value: `${bmi}`, flag: '' });
    return out;
  }
}
