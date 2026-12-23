import { Component, Input } from '@angular/core';
import { SafeResourceUrlPipe } from './safe-resource-url.pipe';

@Component({
  selector: 'scribe-frame',
  standalone: true,
  imports: [SafeResourceUrlPipe],
  template: `
    @for (u of frames; track u) {
      <iframe [src]="u | safeResourceUrl"
              style="width:100%; height:calc(100vh - 120px); border:0;"
              allow="clipboard-read; clipboard-write; microphone">
      </iframe>
    }`
})
export class ScribeFrame {
  protected baseUrlValue = 'https://scribe.ghoapps.com/';
  private _aptid: string | null = null;
  frames: string[] = [];

  @Input() set aptid(v: string | number | null) {
    this._aptid = v == null ? null : String(v).trim();
    this.reload();
  }
  get aptid() { return this._aptid; }

  @Input() set baseUrl(v: string) {
    if (v) this.baseUrlValue = v;
    this.reload();
  }

  reload(): void {
    this.frames = this._aptid
      ? [`${this.baseUrlValue}?id=${encodeURIComponent(this._aptid)}`]
      : [];
  }
}