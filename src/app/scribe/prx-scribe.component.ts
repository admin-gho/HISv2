import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectorRef, Component, DestroyRef, OnChanges, OnInit, SimpleChanges, computed, inject, signal, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { async } from 'rxjs';
import { GHOService } from '../services/ghosrvs';

export interface ScribeConsultation {
  patientId: number | string;
  patientName: string;
  mrn?: string;
  patientImage?: string | null;
  doctorId: number | string;
  doctorName: string;
  doctorImage?: string | null;
  specialty?: string | null;
}

type ScribeTab = 'transcript' | 'soap' | 'summary';

@Component({
  selector: 'prx-scribe',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './prx-scribe.component.html',
  styleUrl: './prx-scribe.component.scss'
})
export class PrxScribe implements OnInit, OnChanges {
  private readonly http = inject(HttpClient);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  // Same-origin backend proxy; NEVER expose the Scribe shared secret to Angular.
  private readonly apiBase = '/api/prxscribe';
  readonly patinetid = input<string>('0');
  readonly isinp = input<string>('0');


  readonly consultation = signal<ScribeConsultation | null>(null);
  readonly loading = signal(false);
  readonly error = signal('');
  readonly tab = signal<ScribeTab>('transcript');
  readonly transcript = signal('');
  readonly soapNote = signal('');
  readonly summary = signal('');
  readonly recording = signal(false);
  readonly paused = signal(false);
  readonly elapsedSeconds = signal(0);
  readonly recordedAudio = signal<Blob | null>(null);
  readonly timeLabel = computed(() => {
    const value = this.elapsedSeconds();
    const h = Math.floor(value / 3600).toString().padStart(2, '0');
    const m = Math.floor((value % 3600) / 60).toString().padStart(2, '0');
    const s = Math.floor(value % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  });

  private mediaRecorder?: MediaRecorder;
  private mediaStream?: MediaStream;
  private chunks: Blob[] = [];
  private timerId?: ReturnType<typeof setInterval>;

  private cdr = inject(ChangeDetectorRef);
  srv = inject(GHOService);
  constructor() {
    this.destroyRef.onDestroy(() => this.cleanup());
  }
  pat: [] = [];
  dr: [] = [];


  ngOnChanges(changes: SimpleChanges): void {
    if (changes['patid']) {
      const id = String(this.patinetid() ?? '').trim();
      if (id && id !== '0') {
      }
    }
  }
  getp(): void {
    
    const patinetid = this.patinetid();
    if (!patinetid || patinetid === '0') {
      this.cdr.detectChanges();
      return;
    }
    const tv = [
      { T: 'dk1', V: patinetid },
      { T: 'c10', V: '25' },
    ];
    this.srv.getdata('helper', tv).subscribe({
      next: (r: any) => {
        if (r?.Status == 1 && r.Data?.[0]?.[0]) {
          this.consultation.set( r.Data[0][0])
        } else {
          
          this.dr = []
          console.warn(
            'Unable to load patient information:',
            r?.Info
          );
        }
        this.cdr.detectChanges();
      },
      error: (err: any) => {
        this.pat = []
        this.dr = []
        console.error('Patient information loading error:', err);
        this.srv.openDialog(
          'Patient',
          'e',
          'Unable to load patient information.'
        );
        this.cdr.detectChanges();
      }
    });
  }
  ngOnInit(): void {
/*     this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const launchId = params.get('id');
      this.consultation.set(null);
      if (!launchId) {
        this.error.set('Missing consultation launch ID. Open this page with ?id=...');
        return;
      }
      this.fetchConsultation(launchId);
    }); */
    this.getp();
  }

  fetchConsultation(launchId: string): void {
    this.loading.set(true);
    this.getp();
    this.error.set('');
    /* this.http.get<ScribeConsultation>(`${this.apiBase}/patient-doctor`, { params: { id: launchId } })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: result => { this.consultation.set(result); this.loading.set(false); },
        error: (err: HttpErrorResponse) => {
          this.loading.set(false);
          this.error.set(err.status === 401 || err.status === 403
            ? 'Your session is not authorized for this consultation.'
            : 'Unable to load the patient and doctor. Check the API connection.');
        }
      }); */
  }

  setTab(value: ScribeTab): void { this.tab.set(value); }

  async startRecording(): Promise<void> {
    if (this.recording()) return;
    this.error.set('');
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('Browser recording is unavailable. Use HTTPS and a supported browser.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      this.mediaStream = stream;
      const recorder = new MediaRecorder(stream);
      this.mediaRecorder = recorder;
      this.chunks = [];
      this.recordedAudio.set(null);
      recorder.ondataavailable = event => { if (event.data.size) this.chunks.push(event.data); };
      recorder.onstop = () => {
        this.recordedAudio.set(new Blob(this.chunks, { type: recorder.mimeType || 'audio/webm' }));
        this.mediaStream?.getTracks().forEach(track => track.stop());
        this.mediaStream = undefined;
      };
      recorder.start(1000);
      this.elapsedSeconds.set(0);
      this.recording.set(true);
      this.paused.set(false);
      this.startTimer();
    } catch (error) {
      this.mediaStream?.getTracks().forEach(track => track.stop());
      this.mediaStream = undefined;
      this.error.set(error instanceof Error ? error.message : 'Microphone permission was denied.');
    }
  }

  togglePause(): void {
    if (!this.mediaRecorder || !this.recording()) return;
    if (this.mediaRecorder.state === 'recording') {
      this.mediaRecorder.pause(); this.paused.set(true); this.stopTimer();
    } else if (this.mediaRecorder.state === 'paused') {
      this.mediaRecorder.resume(); this.paused.set(false); this.startTimer();
    }
  }

  stopRecording(): void {
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
    this.recording.set(false);
    this.paused.set(false);
    this.stopTimer();
  }

  downloadAudio(): void {
    const blob = this.recordedAudio();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `prxscribe-recording-${new Date().toISOString().replace(/[:.]/g, '-')}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private startTimer(): void {
    this.stopTimer();
    this.timerId = setInterval(() => this.elapsedSeconds.update(n => n + 1), 1000);
  }
  private stopTimer(): void { if (this.timerId) clearInterval(this.timerId); this.timerId = undefined; }
  private cleanup(): void {
    this.stopTimer();
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') this.mediaRecorder.stop();
    this.mediaStream?.getTracks().forEach(track => track.stop());
  }
}
