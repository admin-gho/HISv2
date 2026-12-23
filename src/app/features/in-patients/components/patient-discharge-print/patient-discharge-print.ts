import { DatePipe } from '@angular/common';
import { Component, ElementRef, inject, input } from '@angular/core';

interface Detail {
  label: string;
  value: string;
}

interface Section {
  title: string;
  text?: string;
  items?: string[];
}

@Component({
  selector: 'app-patient-discharge-print',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './patient-discharge-print.html',
  styleUrl: './patient-discharge-print.scss',
})
export class PatientDischargePrint {
  private host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly admissionDetails = input<any>(null);
  readonly summaryData = input<any>(null);
  readonly patientDetails = input<any>(null);

  readonly hospital = {
    name: 'AABIND HOSPITAL',
    address: 'Pollachi Road, Kollengode, Kerala 678506',
    phones: ['+91 49232 62662', '+91 96333 70456'],
    logo: 'assets/logo.png',
  };

  readonly printedOn = new Date();

  get patient(): Detail[] {
    const p = this.patientDetails() ?? {};
    const d = this.admissionDetails() ?? {};
    const address = [p.Address1, p.Address2].filter(v => !!v).join(', ');

    return [
      { label: 'Patient Name', value: this.display(p.Patient) },
      { label: 'MRN No', value: this.display(p.MRN) },
      { label: 'Age / Gender', value: `${this.display(p.Age)} / ${this.display(p.Gender)}` },
      { label: 'Contact No.', value: this.display(p.Phone) },
      { label: 'Address', value: this.display(address) },
      { label: 'Bystander', value: this.display(d.BystanderName) },
    ];
  }

  get admission(): Detail[] {
    const d = this.admissionDetails() ?? {};
    const s = this.summaryData() ?? {};

    return [
      { label: 'Doctor', value: this.display(d.Doctor) },
      { label: 'Department', value: this.display(d.Specialty) },
      { label: 'Admitted By', value: this.display(d.AdmittedBy) },
      { label: 'Room No', value: this.display(d.BedNo) },
      { label: 'Admission Date', value: this.display(d.AdmissionDate) },
      { label: 'Discharge Date', value: this.display(s.DischargeDate ?? d.DisChargeDate) },
      { label: 'Discharge Type', value: this.getDischargeType(s.DischargeType) },
      { label: 'Condition', value: this.display(s.DischargeCondition) },
    ];
  }

  get sections(): Section[] {
    const s = this.summaryData() ?? {};

    return [
      { title: 'Discharge Diagnosis', text: this.display(s.DischargeDiagnosis) },
      { title: 'Summary', text: this.display(s.Summary) },
      { title: 'Hospital Course', text: this.display(s.HospitalCourse) },
      { title: 'Treatment Given', text: this.display(s.TreatmentGiven) },
      { title: 'Procedures', items: this.toList(s.Procedures) },
      { title: 'Discharge Medications', items: this.toList(s.DischargeMedications) },
      { title: 'Follow-up Instructions', items: this.toList(s.FollowUpInstructions) },
    ];
  }

  print(): void {
    const hostEl = this.host.nativeElement;

    // Angular's scoped-style attributes (_nghost-xxx / _ngcontent-xxx) identify this component's CSS
    const scopeAttrs = Array.from(hostEl.attributes)
      .map(a => a.name)
      .filter(n => n.startsWith('_nghost-') || n.startsWith('_ngcontent-'))
      .map(n => n.replace('_nghost-', '').replace('_ngcontent-', ''));

    // Copy ONLY this component's styles. Copying all app styles also copies global
    // @media print rules (e.g. "body * { visibility: hidden }") that blank the page.
    const styles = Array.from(document.querySelectorAll('style'))
      .filter(el => scopeAttrs.some(id => (el.textContent ?? '').includes(id)))
      .map(el => el.outerHTML)
      .join('');

    const iframe = document.createElement('iframe');
    iframe.style.cssText =
      'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden;';
    document.body.appendChild(iframe);

    const doc = iframe.contentDocument!;
    const win = iframe.contentWindow!;

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
  <head>
    <base href="${document.baseURI}">
    <title>Discharge Summary</title>
    ${styles}
    <style>
      @page { size: A4; margin: 12mm; }
      html, body { margin: 0; padding: 0; background: #fff; height: auto; overflow: visible;
                   font-family: Inter, system-ui, -apple-system, 'Segoe UI', Arial, sans-serif;
                   color: #1f2937; }
      app-patient-discharge-print { display: block; height: auto; overflow: visible; padding: 0; }
    </style>
  </head>
  <body>${hostEl.outerHTML}</body>
</html>`);
    doc.close();

    const cleanup = () => setTimeout(() => iframe.remove(), 1000);
    const doPrint = () => {
      win.focus();
      win.print();
      cleanup();
    };

    const pending = Array.from(doc.images).filter(img => !img.complete);
    if (pending.length === 0) {
      setTimeout(doPrint, 300);
    } else {
      let left = pending.length;
      const done = () => {
        if (--left === 0) doPrint();
      };
      pending.forEach(img => {
        img.addEventListener('load', done);
        img.addEventListener('error', done);
      });
    }
  }

  private display(value: any): string {
    if (value === null || value === undefined || value === '') {
      return '-';
    }
    return String(value);
  }

  private toList(value: any): string[] {
    return String(value ?? '')
      .split(/\r?\n|\\n/)
      .map(item => item.trim())
      .filter(item => item.length > 0);
  }

  private getDischargeType(id: any): string {
    const options: { [key: number]: string } = {
      1: 'Normal Discharge',
      2: 'Transfer',
      3: 'Referred to Another Hospital',
      4: 'LAMA / DAMA',
      5: 'Absconded',
      6: 'Expired',
      7: 'Other',
    };
    return options[Number(id)] ?? '-';
  }
}