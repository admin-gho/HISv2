import { GhoMessageBox } from '../../../core/controls/reusable-dialog/message-box';
import { Component, OnDestroy, OnInit, TemplateRef, ViewContainerRef, computed, effect, inject, input, linkedSignal, model, output, signal, untracked, viewChild } from '@angular/core';
import { HttpClient, HttpEventType } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
 
import { tags } from '../../../model/ghomodel';
import { GHOService } from '../../../services/ghosrvs';
import { environment } from '../../../../environments/environment';
import { GhoIcon } from '../../../core/controls/ui/icon'; 
import { GhoDialog, GhoDialogRef } from '../../../core/controls/ui/dialog';
// ---------- API (same as scribe.service.ts) ----------
const SCRIBE_API = environment.scribe;
const SCRIBE_API_KEY = environment.scribek;
const SCRIBE_PRODUCT = environment.product;


const apiOptions = { headers: {  'X-Api-Key': SCRIBE_API_KEY, 'X-Product-Key': SCRIBE_PRODUCT} };

/** Sent when the scribe panel closes. */
export interface ScribeResult {
  completed: boolean;                    // true = recorded, saved and processed
  encounterId:  string|null;
  consentAt?: string | null;             // when the patient's consent was ticked
  result?: any;                          // response of the process call
}

/** Scribe detail: SELECT OriginalText lan, EnglishText eng, SoapSummary [soap] */
export interface ScribeDetail { lan: string; eng: string; soap: string; }

type Stage = 'off' | 'ready' | 'recording' | 'paused' | 'saving' | 'transcribing' | 'processing' | 'done' | 'error';

/** What each scribe mode fills (shown as the "Output plan"). Same fields as the screen and the API profile of that mode. */
export interface ScribeModeInfo { label: string; fields: string[]; tip: string; }

export const SCRIBE_MODES: Record<string, ScribeModeInfo> = {
  DoctorConsultation: {
    label: 'Doctor consultation',
    fields: ['Chief complaint', 'History of present illness', 'Onset and duration', 'Symptoms and associated symptoms',
      'Past medical history', 'Family history', 'Allergies', 'Current medications', 'Vitals', 'Examination findings',
      'Investigations / results', 'Assessment / diagnosis', 'Medications and treatment plan', 'Follow-up / patient instructions'],
    tip: 'chief complaint and history · examination findings · diagnosis · medications and follow-up.',
  },
  ClinicConsultation: {
    label: 'Clinic consultation',
    fields: ['Chief complaint', 'Clinical summary', 'History of present illness', 'Review of systems', 'Past medical history',
      'Past surgical history', 'Family history', 'Social history', 'Current medications', 'Allergies', 'Physical examination',
      'Results reviewed', 'Assessment', 'Diagnoses', 'ICD-10 codes (suggested)', 'Plan', 'Prescriptions', 'Lab orders',
      'Imaging orders', 'Procedures', 'Referrals', 'Patient instructions', 'Follow-up', 'CPT codes (suggested)'],
    tip: 'reason for visit and history · examination · diagnosis · prescriptions and orders · follow-up.',
  },
  WardRound: {
    label: 'Ward round',
    fields: ['Intake / output', 'Overnight events', 'Current complaints', 'General examination', 'Systemic examination',
      'Results reviewed', 'Investigations ordered', 'Assessment', 'Plan', 'Medication changes', 'Diet', 'IV fluids',
      'Nursing instructions', 'Disposition', 'Next review'],
    tip: 'overnight events · today\'s complaints and examination · results · plan and medication changes · disposition.',
  },
  ProgressNote: {
    label: 'Progress note',
    fields: ['Interval history', 'Current symptoms', 'Patient / family concerns', 'Examination', 'Results', 'Assessment',
      'Active problems', 'Clinical status', 'Plan', 'Medication changes', 'Orders & consults', 'Patient education',
      'Follow-up', 'Goals / discharge criteria'],
    tip: 'what changed since the last note · today\'s findings and results · assessment · plan and follow-up.',
  },
  IntakeAssessment: {
    label: 'Intake assessment',
    fields: ['Reason for visit', 'Arrived by', 'Accompanied by', 'History of presenting complaint', 'Past medical history',
      'Past surgical history', 'Current medications', 'Allergies', 'Pain location', 'Pain description', 'Mobility', 'Fall risk',
      'Skin integrity', 'Lines & devices', 'Diet', 'Appetite', 'Bladder & bowel', 'Mental status', 'Communication',
      'Social history', 'Patient / family concerns', 'Nursing assessment', 'Nursing plan', 'Education given', 'Referrals'],
    tip: 'reason for visit · history, medicines and allergies · pain, mobility, skin and falls · diet and elimination · nursing plan.',
  },
  FollowupVisit: {
    label: 'Follow-up visit',
    fields: ['Reason for follow-up', 'Visit mode', 'Known conditions / previous diagnosis', 'Since last visit', 'Interval history', 'New symptoms', 'Hospital visits / admissions', 'Patient concerns', 'Current medications', 'Adherence', 'Side effects', 'Results reviewed', 'Examination', 'Progress', 'Assessment', 'Treatment goals', 'ICD-10 codes', 'Plan', 'Medication changes', 'Orders', 'Referrals', 'Patient education', 'Return precautions', 'Next visit in', 'Purpose of next visit', 'Tests before next visit'],
    tip: 'what is being followed up · how the patient has been since the last visit · medicines and adherence · results and examination · progress, plan changes and next visit.',
  },
  Triage: {
    label: 'Triage',
    fields: ['Chief complaint', 'Arrived by', 'Accompanied by', 'History', 'Pain score (0–10)', 'Onset', 'GCS', 'Red flags', 'Resources expected', 'Allergies', 'Current medications', 'Pregnancy', 'Infection screen', 'Fall risk', 'Safeguarding', 'Interventions at triage', 'Notes', 'Acuity (ESI)', 'Send to', 'Reason / override reason', 'Doctor notified', 'Reassess in', 'Disposition notes'],
    tip: 'chief complaint and how the patient arrived · onset and history · red flags · allergies, medicines, pregnancy, infection · what was done · ESI level and where to send.',
  },
  NurseNote: {
    label: 'Nurse note',
    fields: ['Shift', 'Consciousness (AVPU)', 'General condition', 'Patient complaints', 'Pain', 'Neuro', 'Respiratory', 'Cardiovascular', 'Gastrointestinal / nutrition', 'Genitourinary', 'Skin / pressure areas', 'Mobility', 'Lines & drains', 'Wounds & dressings', 'Oral intake', 'IV fluids', 'Urine output', 'Other output', 'Fluid balance', 'Medications given', 'Nursing care', 'Samples & procedures', 'Response to care', 'Fall risk', 'Pressure injury risk', 'Safety measures', 'Doctor informed', 'Family communication', 'Patient education', 'Handover / pending for next shift'],
    tip: 'how the patient is this shift · system-by-system nursing assessment · lines, wounds, intake and output · medicines and care given and the response · safety risks · who was informed and what is handed over.',
  },
  DischargeSummary: {
    label: 'Discharge summary',
    fields: ['Reason for admission', 'Admission diagnosis', 'Hospital course', 'Procedures', 'Key results', 'Final diagnosis',
      'Secondary diagnoses', 'Condition at discharge', 'Discharged to', 'Discharge medications', 'Medication changes',
      'Diet', 'Activity', 'Patient instructions', 'Return if (warning signs)', 'Follow-up', 'Pending results'],
    tip: 'why admitted and hospital course · final diagnosis · discharge medications · instructions, warning signs and follow-up.',
  },
};

/** Mode info, matched without letter case; unknown modes use the doctor consultation plan. */
export function scribeModeInfo(mode: string | null | undefined): ScribeModeInfo {
  const key = Object.keys(SCRIBE_MODES).find(k => k.toLowerCase() === (mode ?? '').trim().toLowerCase());
  return SCRIBE_MODES[key ?? 'DoctorConsultation'];
}

/**
 * Scribe button. Click opens the scribe panel as a menu under the button.
 * The panel ignores Esc and outside clicks: it closes only with its Close button,
 * or by itself when the note has been created.
 *
 *   <gs-scribe-menu [encounterId]="encounterId()" mode="DoctorConsultation" title="Doctor consultation"
 *                   (completed)="reload()" />
 */
@Component({
  selector: 'gs-scribe-menu',
  imports: [FormsModule, GhoIcon],
  templateUrl: './scribe-menu.html',
  styleUrl: './scribe-menu.scss',
})
export class ScribeMenu implements OnInit, OnDestroy {
  private http = inject(HttpClient);
  private srv = inject(GHOService);
  private messageBox = inject(GhoMessageBox);
  
  private vcr = inject(ViewContainerRef);
  private panel = viewChild.required<TemplateRef<unknown>>('panel');
  private readonly dialog = inject(GhoDialog);
  private panelRef: GhoDialogRef | null = null;
  tv: tags[] = [];
  /** Encounter id, sent as the scribe sessionId. '0' = a new encounter is created on Start.
   *  model(): writable here, and [(encounterId)] sends the new id back to the parent. */
  readonly encounterId = model<string>('0');
  readonly mrn = input<string>('0');
  /** DoctorConsultation (default) | NurseNote | DischargeSummary */
  readonly mode = input<string>('DoctorConsultation');
  readonly title = input<string>('Scribe');
  readonly disabled = input<boolean>(false);
  /** True when the encounter has a saved recording → shows the listen button. */
  readonly isvoiceexists = input<boolean>(false);
  /** isvoiceexists, also set to true here once a recording is saved. */
  readonly hasVoice = linkedSignal(() => this.isvoiceexists());

  /** Note created (panel closes by itself). */
  readonly completed = output<ScribeResult>();
  /** Panel closed (completed or not). */
  readonly closed = output<ScribeResult>();
  /** A new encounter was created (Start pressed with no encounter). */
  readonly encounterCreated = output<string>();

  /** Output plan for the current mode (fields, tip, label). */
  readonly modeInfo = computed(() => scribeModeInfo(this.mode()));
  readonly outputFields = computed(() => this.modeInfo().fields);
  readonly open = signal(false);

  // ---------- scribe detail popup (original text · English text · SOAP) ----------
  private readonly detailPanel = viewChild.required<TemplateRef<unknown>>('detailPanel');
  private detailRef: GhoDialogRef | null = null;
  readonly detailOpen = signal(false);
  readonly detailLoading = signal(false);
  readonly detailError = signal('');
  readonly detail = signal<ScribeDetail>({ lan: '', eng: '', soap: '' });
  readonly detailTab = signal<keyof ScribeDetail>('lan');
  readonly copied = signal(false);
  readonly detailTabs: { key: keyof ScribeDetail; label: string; icon: string }[] = [
    { key: 'lan', label: 'Original text', icon: 'translate' },
    { key: 'eng', label: 'English text', icon: 'notes' },
    { key: 'soap', label: 'SOAP', icon: 'assignment' },
  ];
  readonly detailText = computed(() => this.detail()[this.detailTab()]);
  readonly detailLabel = computed(() => { const l = this.detailTabs.find(t => t.key === this.detailTab())!.label; return l === 'SOAP' ? 'SOAP data' : l.toLowerCase(); });


  // ---------- state ----------
  readonly stage = signal<Stage>('off');
  readonly seconds = signal(0);
  readonly level = signal(0);            // 0–100 input level
  readonly bytes = signal(0);
  readonly error = signal('');
  readonly showSetup = signal(true);
  readonly showPlan = signal(true);
  readonly meetingOn = signal(false);
  /** Overall progress 0–100 while saving / transcribing / processing. */
  readonly percent = signal(0);
  /** Live status from the server (GET status/{id}), e.g. "Transcribing". */
  readonly serverStatus = signal('');
  private progressTimer: ReturnType<typeof setInterval> | undefined;
  private pollTimer: ReturnType<typeof setInterval> | undefined;

  /** Patient consent: nothing else works until it is ticked. */
  readonly consent = signal(false);
  private consentAt: string | null = null;

  devices: MediaDeviceInfo[] = [];
  deviceId = '';
  noiseSuppression = true;
  echoCancellation = true;
  autoGainControl = true;

  // ---------- recording internals ----------
  private micStream: MediaStream | null = null;
  private meetingStream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private micSource: MediaStreamAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private audio: Blob | null = null;
  private raf = 0;
  private timer: ReturnType<typeof setInterval> | undefined;
  private startedAt = 0;
  private elapsedBefore = 0;
  private saved = false;                 // scrplus done (for Retry)
  private transcribed = false;           // transcribe done (for Retry)

  private beforeUnload = (e: BeforeUnloadEvent) => { if (this.isBusy() || this.hasAudio()) e.preventDefault(); };

  /** Creates a draft encounter and returns its id ('' if it failed). */
  async addEnc(): Promise<string> {
    this.tv = [];
    this.tv.push({ T: 'dk1', V: this.mrn().toString() });
    this.tv.push({ T: 'dk2', V: this.encounterId().toString() });
    this.tv.push({ T: 'c1', V: '' });
    this.tv.push({ T: 'c2', V: this.mode() });
    this.tv.push({ T: 'c3', V: "Scribe"});
    this.tv.push({ T: 'c9', V: 'draft' });
    this.tv.push({ T: 'c8', V: '0' });
    this.tv.push({ T: 'c10', V: '1.1' });

    try {
      const r = await firstValueFrom(this.srv.getdata('encounter', this.tv));
      if (r.Status != 1) {
        this.error.set(r.Info || 'Could not create the encounter.');
        return '';
      }
      const row = r.Data?.[0]?.[0];
      const newId = String(row?.EncounterIDAlt ?? row?.id ?? row?.Id ?? '');   // API looks encounters up by EncounterIDAlt
      if (!newId || newId === '0' || newId === 'undefined') {
        this.error.set('The encounter was created but no id came back.');
        return '';
      }
      this.encounterId.set(newId);
      this.encounterCreated.emit(newId);
      return newId;
    } catch (err: any) {
      this.error.set(err?.message ?? 'Error creating encounter.');
      return '';
    }
  }

    // ================= API: save → transcribe → process =================

  private sessionId(): string { return String(this.encounterId()); }

  async runPipeline() {
    if (this.encounterId() === '0') {
      const id = await this.addEnc();
      if (!id) return;                    // error message already shown
    }

    if (!this.audio) return;
    this.error.set('');
    const id = this.sessionId();
    let stageName = 'save the audio';
    try {
      if (!this.saved) {
        this.stage.set('saving');
        this.percent.set(0);
        const ext = (this.audio.type.includes('mp4') ? 'm4a' : 'webm');
        const f = new FormData();
        f.append('file', this.audio, `encounter-${id}.${ext}`);
        f.append('sessionId', id);
        f.append('duration', String(this.seconds()));
        f.append('consent', 'true');
        if (this.consentAt) f.append('consentAt', this.consentAt);
        await this.uploadWithProgress(`${SCRIBE_API}/scrplus`, f); 
        this.saved = true;
        this.hasVoice.set(true);                 // recording now exists → listen button
      }
      if (!this.transcribed) {
        stageName = 'transcribe';
        this.stage.set('transcribing');
        // 30–65 %: longer recordings take longer to transcribe
        this.startEstimate(30, 65, Math.max(10, this.seconds() * 0.15));
        await firstValueFrom(this.http.post<any>(`${SCRIBE_API}/transcribe/${id}`, null,
          { ...apiOptions, params: { profile: 'production' } }));

/*         await firstValueFrom(this.http.post<any>(`${SCRIBE_API}/transcribe/${id}`,
        { headers: { 'X-Api-Key': SCRIBE_API_KEY, 'X-Product-Key': SCRIBE_PRODUCT }})); */


        this.transcribed = true;
      }
      stageName = 'create the clinical note';
      this.stage.set('processing');
      this.startEstimate(65, 98, 25);                                 // 65–98 %
      const result = await firstValueFrom(this.http.post<any>(`${SCRIBE_API}/process/${id}`, null,
        { ...apiOptions, params: { mode: this.mode(), aiProfile: 'balanced', tier: 'default' } }));

      this.stopProgress();
      this.percent.set(100);
      this.serverStatus.set('');
      this.stage.set('done');
      const r: ScribeResult = { completed: true, encounterId: this.encounterId(), consentAt: this.consentAt, result };
      this.completed.emit(r);
      setTimeout(() => this.finishClose(r), 1200);
    } catch (e: any) {
      this.stopProgress();
      const detail = e?.error?.detail || e?.error?.message || (e?.status === 401 ? 'API key was rejected.' : e?.status === 0 ? 'The scribe server could not be reached.' : '');
      this.error.set(`Could not ${stageName}. ${detail} The recording is kept, press Retry.`.replace(/\s+/g, ' '));
      this.stage.set('error');
    }
  }

  // ---------- listen (play the saved recording) ----------
  readonly playing = signal(false);
  readonly voiceLoading = signal(false);
  private player: HTMLAudioElement | null = null;
  private playerUrl: string | null = null;
  private playerFor = '';                  // encounter the loaded recording belongs to

  constructor() {
    // encounter changed → stop and forget the previous recording
    effect(() => {
      const id = this.sessionId();
      untracked(() => { if (this.playerFor && this.playerFor !== id) this.stopVoice(true); });
    });
  }

  ngOnInit() {
    window.addEventListener('beforeunload', this.beforeUnload);
  }

  /** Listen button: play / stop the encounter's recording (GET audio/{id}). */
  async toggleVoice() {
    if (this.playing()) { this.stopVoice(); return; }
    if (this.voiceLoading() || !this.hasEncounter()) return;

    const id = this.sessionId();
    try {
      if (!this.player || this.playerFor !== id) {
        this.voiceLoading.set(true);
        const blob = await firstValueFrom(this.http.get(`${SCRIBE_API}/audio/${encodeURIComponent(id)}`,
          { ...apiOptions, responseType: 'blob' }));
        if (id !== this.sessionId()) return;               // encounter changed while loading
        this.stopVoice(true);
        this.playerUrl = URL.createObjectURL(blob);
        this.player = new Audio(this.playerUrl);
        this.player.onended = () => this.playing.set(false);
        this.player.onpause = () => this.playing.set(false);
        this.playerFor = id;
      }
      this.player.currentTime = 0;
      await this.player.play();
      this.playing.set(true);
    } catch {
      this.playing.set(false);
      this.messageBox.show({ title: 'Recording', type: 'error', message: 'Could not play the recording.' });
    } finally {
      this.voiceLoading.set(false);
    }
  }

  /** Stops playback; release = also free the loaded recording. */
  stopVoice(release = false) {
    this.player?.pause();
    this.playing.set(false);
    if (release) {
      if (this.playerUrl) URL.revokeObjectURL(this.playerUrl);
      this.player = null;
      this.playerUrl = null;
      this.playerFor = '';
    }
  }

  /** The button is enabled unless [disabled] is set. */
  canOpen(): boolean {
    return !this.disabled();
  }

  /** True when an encounter id exists (otherwise Start creates one). */
  hasEncounter(): boolean {
    const id = String(this.encounterId() ?? '').trim();
    return !!id && id !== '0';
  }

  /** Consent checkbox changed. It cannot be unticked once recording has started. */
  setConsent(on: boolean) {
    if (!on && (this.isRecording() || this.hasAudio())) return;
    this.consent.set(on);
    this.consentAt = on ? new Date().toISOString() : null;
    if (!on) this.stopInputs();
    if (!on) this.stage.set('off');
  }

  /** Consent locked once audio exists. */
  consentLocked(): boolean {
    return this.isRecording() || this.hasAudio() || this.isBusy() || this.stage() === 'done';
  }

  /** Detail icon: loads OriginalText / EnglishText / SoapSummary (encounter c10 1.7) and opens the popup. */
  async showDetail() {
    if (this.detailOpen() || this.detailLoading() || !this.hasEncounter()) return;
    this.detailLoading.set(true);
    this.detailError.set('');
    this.copied.set(false);
    const tv: tags[] = [
      { T: 'dk1', V: String(this.mrn()) },
      { T: 'dk2', V: this.sessionId() },
      { T: 'c10', V: '1.4' },
    ];
    try {
      const r = await firstValueFrom(this.srv.getdata('encounter', tv));
      const row = r?.Status == 1 ? r.Data?.[0]?.[0] : null;
      if (r?.Status != 1) this.detailError.set(r?.Info || 'Could not load the scribe detail.');
      const d: ScribeDetail = { lan: String(row?.lan ?? '').trim(), eng: String(row?.eng ?? '').trim(), soap: String(row?.soap ?? '').trim() };
      this.detail.set(d);
      this.detailTab.set(d.lan ? 'lan' : d.eng ? 'eng' : 'soap');
    } catch (err: any) {
      this.detail.set({ lan: '', eng: '', soap: '' });
      this.detailError.set(err?.message ?? 'Could not load the scribe detail.');
    } finally {
      this.detailLoading.set(false);
    }
    // a click outside or Esc closes it
    this.detailRef = this.dialog.openTemplate(this.detailPanel(), this.vcr, { bare: true, closeOnNavigation: false });
    this.detailRef.afterClosed().subscribe(() => { this.detailRef = null; this.detailOpen.set(false); });
    this.detailOpen.set(true);
  }

  closeDetail() {
    this.detailRef?.close();
  }

  async copyDetail() {
    try {
      await navigator.clipboard.writeText(this.detailText());
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 1500);
    } catch { /* clipboard blocked */ }
  }

  /** Scribe button: opens the panel (a second click does nothing; use Close). */
  async show() {
    if (this.open() || !this.canOpen()) return;
    this.stopVoice();
    this.reset();
    // clicks outside and Esc do nothing (only Close or completion closes it), so a recording is never lost
    this.panelRef = this.dialog.openTemplate(this.panel(), this.vcr, { bare: true, disableClose: true, closeOnNavigation: false });
    this.open.set(true);
    await this.loadDevices();
  }

  ngOnDestroy() {
    window.removeEventListener('beforeunload', this.beforeUnload);
    this.stopVoice(true);
    this.cleanup();
    this.disposePanel();
    this.closeDetail();
  }

  // ================= labels =================

  statusText(): string {
    switch (this.stage()) {
      case 'off': return 'Mic off';
      case 'ready': return 'Ready';
      case 'recording': return 'Recording';
      case 'paused': return 'Paused';
      case 'saving': return 'Saving audio…';
      case 'transcribing': return 'Transcribing…';
      case 'processing': return 'Creating clinical note…';
      case 'done': return 'Complete';
      case 'error': return 'Needs attention';
    }
  }

  hint(): string {
    switch (this.stage()) {
      case 'off': return this.consent() ? 'Enable your microphone and check the input level.' : 'Ask the patient for consent to record, then tick the box.';
      case 'ready': return 'Microphone is on. Press Start when the conversation begins.';
      case 'recording': return 'Recording. Press Finish when the visit is over.';
      case 'paused': return 'Paused. Resume to continue, or Finish to create the note.';
      case 'done': return 'The note was created. This window will close.';
      default: return 'Please keep this window open until it finishes.';
    }
  }

  time(): string {
    const s = this.seconds(), m = Math.floor(s / 60);
    return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  }

  size(): string {
    const b = this.bytes();
    return b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${(b / 1024).toFixed(1)} KB`;
  }

  isBusy(): boolean { return ['saving', 'transcribing', 'processing'].includes(this.stage()); }
  isRecording(): boolean { return this.stage() === 'recording' || this.stage() === 'paused'; }
  hasAudio(): boolean { return this.chunks.length > 0 || !!this.audio; }

  /** Step index for the progress row: 1 save, 2 transcribe, 3 process, 4 done. */
  step(): number {
    return { saving: 1, transcribing: 2, processing: 3, done: 4 }[this.stage() as string] ?? 0;
  }

  // ================= microphone =================

  async loadDevices() {
    try {
      const all = await navigator.mediaDevices.enumerateDevices();
      this.devices = all.filter(d => d.kind === 'audioinput');
    } catch { this.devices = []; }
  }

  async enableMic() {
    
    if (!this.consent()) { this.error.set('Tick patient consent first.'); return; }
    this.error.set('');
    try {
      this.micStream?.getTracks().forEach(t => t.stop());
      this.micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          deviceId: this.deviceId ? { exact: this.deviceId } : undefined,
          noiseSuppression: this.noiseSuppression,
          echoCancellation: this.echoCancellation,
          autoGainControl: this.autoGainControl,
        },
      });
      await this.loadDevices();               // labels appear after permission
      this.buildGraph();
      if (this.stage() === 'off' || this.stage() === 'error') this.stage.set('ready');
    } catch (e: any) {
      this.error.set(e?.name === 'NotAllowedError'
        ? 'Microphone permission was blocked. Allow it in the browser address bar and try again.'
        : 'Could not start the microphone. Check that one is connected.');
    }
  }

  /** Mic settings changed while the mic is on: re-open it (not while recording). */
  async settingsChanged() {
    if (this.micStream && !this.isRecording()) await this.enableMic();
  }

  /** Mic (and meeting audio) → mixer → recorder; analyser for the level meter. */
  private buildGraph() {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.dest = this.ctx.createMediaStreamDestination();
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 512;
      this.analyser.connect(this.dest);
    }
    this.ctx.resume().catch(() => undefined);     // browsers may create it suspended
    this.micSource?.disconnect();
    this.micSource = this.ctx.createMediaStreamSource(this.micStream!);
    this.micSource.connect(this.analyser!);
    cancelAnimationFrame(this.raf);
    this.meter();
  }

  private meter() {
    const a = this.analyser;
    if (!a) return;
    const buf = new Uint8Array(a.fftSize);
    const tick = () => {
      a.getByteTimeDomainData(buf);
      let peak = 0;
      for (const v of buf) peak = Math.max(peak, Math.abs(v - 128));
      this.level.set(Math.min(100, Math.round((peak / 128) * 160)));
      this.raf = requestAnimationFrame(tick);
    };
    tick();
  }

  /** Adds audio from a Meet / Teams / telehealth tab (video is ignored). */
  async addMeetingAudio() {
    if (!this.ctx) { this.error.set('Enable the microphone first.'); return; }
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: true });
      s.getVideoTracks().forEach(t => t.stop());
      if (!s.getAudioTracks().length) {
        this.error.set('No audio was shared. Choose the meeting tab and tick "Share tab audio".');
        return;
      }
      this.meetingStream = s;
      this.ctx.createMediaStreamSource(s).connect(this.analyser!);
      this.meetingOn.set(true);
      s.getAudioTracks()[0].addEventListener('ended', () => this.meetingOn.set(false));
    } catch {
      /* user cancelled the share picker */
    }
  }

  // ================= recording =================

  readonly creating = signal(false);

  async start() {
    if (!this.consent()) { this.error.set('Tick patient consent first.'); return; }
    if (!this.dest || this.creating()) return;

    // no encounter yet → create a draft one first
/*     if (!this.hasEncounter()) {
      this.creating.set(true);
      const id = await this.addEnc();
      this.creating.set(false);
      if (!id) return;                    // error message already shown
    } */

    this.ctx?.resume().catch(() => undefined);
    this.error.set('');
    this.chunks = [];
    this.audio = null;
    this.saved = this.transcribed = false;
    this.bytes.set(0);
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported(t)) ?? '';
    this.recorder = new MediaRecorder(this.dest.stream, type ? { mimeType: type } : undefined);
    this.recorder.ondataavailable = e => {
      if (e.data.size) { this.chunks.push(e.data); this.bytes.update(b => b + e.data.size); }
    };
    this.recorder.start(1000);
    this.elapsedBefore = 0;
    this.startedAt = Date.now();
    this.runTimer();
    this.stage.set('recording');
  }

  pause() {
    this.recorder?.pause();
    this.elapsedBefore += Date.now() - this.startedAt;
    clearInterval(this.timer);
    this.stage.set('paused');
  }

  resume() {
    this.recorder?.resume();
    this.startedAt = Date.now();
    this.runTimer();
    this.stage.set('recording');
  }

  private runTimer() {
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      this.seconds.set(Math.floor((this.elapsedBefore + Date.now() - this.startedAt) / 1000));
    }, 250);
  }

  /** Stop recording, then save → transcribe → process. */
  async finish() {
    if (this.seconds() < 5) { this.error.set('Record at least 5 seconds before finishing.'); return; }
    this.audio = await this.stopRecorder();
    this.stopInputs();
    await this.runPipeline();
  }

  private stopRecorder(): Promise<Blob> {
    return new Promise(resolve => {
      const r = this.recorder;
      clearInterval(this.timer);
      if (!r || r.state === 'inactive') { resolve(new Blob(this.chunks, { type: 'audio/webm' })); return; }
      r.onstop = () => resolve(new Blob(this.chunks, { type: r.mimeType || 'audio/webm' }));
      r.stop();
    });
  }



  // ================= progress =================

  /** POST with real upload progress (0–30 %). Resolves with the response body. */
  private uploadWithProgress(url: string, body: FormData): Promise<any> {
    return new Promise((resolve, reject) => {
      this.http.post<any>(url, body, { ...apiOptions, reportProgress: true, observe: 'events' }).subscribe({
        next: e => {
          if (e.type === HttpEventType.UploadProgress && e.total) {
            this.percent.set(Math.round((e.loaded / e.total) * 30));
          } else if (e.type === HttpEventType.Response) {
            this.percent.set(30);
            resolve(e.body);
          }
        },
        error: reject,
      });
    });
  }

  /**
   * Moves the bar from `from` toward `to` while a server step runs (no exact % is available).
   * Fast at first, then slower; it never reaches `to` until the step really finishes.
   * Also polls GET status/{id} every 2.5 s to show what the server is doing.
   */
  private startEstimate(from: number, to: number, expectedSeconds: number) {
    this.stopProgress();
    const started = Date.now();
    this.percent.set(from);
    this.progressTimer = setInterval(() => {
      const t = (Date.now() - started) / 1000;
      const share = 1 - Math.exp(-t / expectedSeconds);            // 0 → 1
      this.percent.set(Math.min(to - 1, Math.round(from + (to - from) * share)));
    }, 400);

    const poll = () => this.http.get<any>(`${SCRIBE_API}/status/${this.sessionId()}`, apiOptions).subscribe({
      next: r => this.serverStatus.set(r?.message || r?.status || ''),
      error: () => { /* status is only extra information */ },
    });
    poll();
    this.pollTimer = setInterval(poll, 2500);
  }

  private stopProgress() {
    clearInterval(this.progressTimer);
    clearInterval(this.pollTimer);
    this.progressTimer = this.pollTimer = undefined;
  }

  /** Download the recording (backup if the server keeps failing). */
  downloadAudio() {
    if (!this.audio) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(this.audio);
    a.download = `encounter-${this.sessionId()}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  // ================= close =================

  /** Close button: the only way to close before the note is created. */
  async close() {
    if (this.isBusy()) return;
    if ((this.isRecording() || (this.hasAudio() && this.stage() === 'error')) &&
        !(await this.messageBox.confirm('Close Scribe?', 'The recording has not been processed and will be lost.', 'Close anyway', 'Keep recording'))) return;
    this.finishClose({ completed: false, encounterId: this.encounterId(), consentAt: this.consentAt });
  }

  private finishClose(r: ScribeResult) {
    if (!this.open()) return;
    this.cleanup();
    this.disposePanel();
    this.closed.emit(r);
  }

  private disposePanel() {
    this.panelRef?.close();
    this.panelRef = null;
    this.open.set(false);
  }

  /** Fresh state each time the panel opens. */
  private reset() {
    this.cleanup();
    this.stage.set('off');
    this.consent.set(false);
    this.consentAt = null;
    this.seconds.set(0);
    this.level.set(0);
    this.bytes.set(0);
    this.percent.set(0);
    this.serverStatus.set('');
    this.error.set('');
    this.chunks = [];
    this.audio = null;
    this.saved = this.transcribed = false;
    this.elapsedBefore = 0;
    this.recorder = null;
    this.analyser = null;
    this.dest = null;
    this.micSource = null;
  }

  // ================= cleanup =================

  private stopInputs() {
    cancelAnimationFrame(this.raf);
    this.level.set(0);
    this.micStream?.getTracks().forEach(t => t.stop());
    this.meetingStream?.getTracks().forEach(t => t.stop());
    this.micStream = this.meetingStream = null;
    this.meetingOn.set(false);
  }

  private cleanup() {
    clearInterval(this.timer);
    this.stopProgress();
    try { if (this.recorder && this.recorder.state !== 'inactive') this.recorder.stop(); } catch { /* ignore */ }
    this.stopInputs();
    this.ctx?.close().catch(() => undefined);
    this.ctx = null;
  }
}
