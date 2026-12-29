import { Component, computed, input } from '@angular/core';
import { SafeResourceUrlPipe } from './safe-resource-url.pipe';

@Component({
  selector: 'scribe-frame',
  standalone: true,
  imports: [SafeResourceUrlPipe],
  template: `
    @for (u of frames(); track u) {
      <iframe [src]="u | safeResourceUrl"
              style="width:100%; height:calc(100vh - 120px); border:0;"
              allow="clipboard-read; clipboard-write; microphone">
      </iframe>
    }`
})
export class ScribeFrame {
  readonly aptid = input<string | number | null>(null);
  readonly baseUrl = input('');

  readonly frames = computed(() => {
    const id = this.aptid() == null ? '' : String(this.aptid()).trim();
    return id ? [`${this.baseUrl() || 'https://scribe.ghoapps.com/'}?id=${encodeURIComponent(id)}`] : [];
  });
}
