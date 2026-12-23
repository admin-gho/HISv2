import { Component, OnChanges, OnInit, SimpleChanges, inject, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { GHOUtitity } from '../../../../../services/utilities';
import { GhoIcon } from '../../../../../core/controls/ui/icon';

@Component({
  selector: 'app-vitals',
  standalone: true,
  imports: [CommonModule, GhoIcon],
  templateUrl: './vitals.html',
  styleUrls: ['./vitals.css']
})
export class VitalsComponent implements OnInit, OnChanges {
  readonly patientid = input<string>('');
  readonly data = input<any>([]);

  utl = inject(GHOUtitity);

  currentTime = new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit'
  });

  vitals: any[] = [];

  ngOnInit(): void {
    const data = this.data();
    if (data?.length || (!Array.isArray(data) && data)) {
      this.bindVitals(data);
    } else if (this.patientid()) {
      this.loadVitals();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['data']) {
      const data = this.data();

      if (data?.length || (!Array.isArray(data) && data)) {
        this.bindVitals(data);
      } else if (this.patientid()) {
        this.loadVitals();
      }
    }

    if (changes['patientid'] && this.patientid() && !this.hasVitalsData()) {
      this.loadVitals();
    }
  }

  async loadVitals(): Promise<void> {
    if (!this.patientid()) return;

    try {
      const obs = await this.utl.view(this.patientid(), 'vitals');

      obs.subscribe({
        next: (res: any) => {
          const apiVitals = res?.[0]?.[0];

          if (apiVitals) {
            this.bindVitals(apiVitals);
          } else {
            this.vitals = [];
          }
        },
        error: (err: any) => {
          console.error('Failed to load vitals:', err);
          this.vitals = [];
        }
      });
    } catch (err) {
      console.error('Failed to load vitals:', err);
      this.vitals = [];
    }
  }

  hasVitalsData(): boolean {
    const data = this.data();
    return Array.isArray(data)
      ? data.length > 0
      : !!data;
  }

  bindVitals(data: any): void {
    const v = Array.isArray(data) ? data[0] : data;

    if (!v) {
      this.vitals = [];
      return;
    }

    this.vitals = [
      {
        label: 'BP',
        icon: 'favorite_border',
        value: v.Systolic != null || v.Diastolic != null
          ? `${v.Systolic ?? '--'}/${v.Diastolic ?? '--'}`
          : '--',
        unit: 'mmHg'
      },
      {
        label: 'Pulse',
        icon: 'monitor_heart',
        value: v.HeartRate ?? '--',
        unit: '/min'
      },
      {
        label: 'Temperature',
        icon: 'thermostat',
        value: v.BodyTemperature ?? '--',
        unit: '°F'
      },
      {
        label: 'Respiratory Rate',
        icon: 'air',
        value: v.RespiratoryRate ?? '--',
        unit: '/min'
      },
      {
        label: 'SpO₂',
        icon: 'water_drop',
        value: v.OxygenSaturation ?? '--',
        unit: '%'
      },
      {
        label: 'Height',
        icon: 'height',
        value: v.Height ?? '--',
        unit: 'cm'
      },
      {
        label: 'Weight',
        icon: 'monitor_weight',
        value: v.PatientWeight ?? '--',
        unit: 'kg'
      },
      {
        label: 'BMI',
        icon: 'accessibility',
        value: v.BMI ?? '--',
        unit: 'kg/m²'
      }
    ];
  }
}