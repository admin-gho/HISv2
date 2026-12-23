import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { buildGhoScribeUrl } from './ghoscribe-url';
import { GhoScribeLauncherService } from './ghoscribe-launcher.service';
import { GHOService } from '../../services/ghosrvs';


@Component({
    selector: 'prxscribe',
    standalone: true,
    imports: [],
    template: '<div class="hand">  <img (click)="openBrowserPopup()" src="prxscribe.png" alt="Scribe" class="logo" role="button" tabindex="0" (keydown.enter)="$any($event.currentTarget).click()" /></div>',
    styleUrl: './ghoscribe-viewer.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush
})
export class PrxScribe {
    private readonly scribe = inject(GhoScribeLauncherService);
    srv = inject(GHOService);
    readonly patalt = input<string>('0');
    readonly idAlt = { IDAlt: 'not-authorized' };
    openSheet(): void { this.scribe.open(this.idAlt.IDAlt, 'sheet'); }
    openModal(): void { this.scribe.open(this.idAlt.IDAlt, 'modal'); }
    openBrowserPopup(): void { 
        const patalt = this.patalt();
        if (patalt == null || patalt.trim() == '') {
            this.srv.openDialog('Scribe', 'w', 'Patient information is not available. Cannot open Scribe.');
            return;
        }
        let idAlt = String(patalt ?? '').trim()+"-~-~-"+ this.srv.getsession('t');
        this.idAlt.IDAlt = idAlt; 
        this.scribe.openPopup(this.idAlt.IDAlt); 
    }
}