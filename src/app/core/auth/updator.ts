import {
    Component,
    inject,
    Input,
    SimpleChanges,
    NgZone,
    OnDestroy,
    ChangeDetectorRef
} from '@angular/core';

import { CommonModule } from '@angular/common';

import {
    UpdateInfo,
    UpdateProgress,
    ElectronAPI
} from '../../electron';

@Component({
    selector: 'electorn-update',
    standalone: true,

    imports: [CommonModule],

    template: `

    @if (updating) {

      <div class="update-box">

        <div class="update-title">
          Application Update
        </div>

        <progress class="gho-bar" aria-label="Update progress" max="100"
          [attr.value]="stage === 'downloading' ? percent : null"></progress>

        <div class="update-status">

          <span>
            {{ statusLabel }}
          </span>

          @if (stage === 'downloading') {
            <strong>
              {{ percent }}%
            </strong>
          }

        </div>

      </div>

    }

    @if (stage === 'error') {

      <div class="update-error">
        {{ message }}
      </div>

    }

  `,

    styles: [`

    .update-box {
      width: 100%;
      margin-top: 20px;
      padding: 16px;
      border-radius: 10px;
      background: #f8fafc;
    }

    .update-title {
      font-size: 14px;
      font-weight: 600;
      margin-bottom: 12px;
    }

    .update-status {
      margin-top: 10px;
      display: flex;
      justify-content: space-between;
      font-size: 13px;
    }

    .update-error {
      margin-top: 10px;
      font-size: 13px;
      color: #b91c1c;
    }

  `]
})
export class UpdateButtonComponent
    implements OnDestroy {

    private cdr = inject(ChangeDetectorRef);
    updating = false;

    stage: UpdateProgress['stage'] =
        'downloading';

    percent = 0;

    message = '';

    @Input()
    update: UpdateInfo | null = null;

    private zone =
        inject(NgZone);

    private removeProgressListener?:
        () => void;
    get statusLabel(): string {

        switch (this.stage) {

            case 'downloading':
                this.cdr.detectChanges();
                return 'Downloading update...';

            case 'verifying':
                this.cdr.detectChanges();
                return 'Verifying update...';

            case 'installing':
                this.cdr.detectChanges();
                return 'Installing update — application will restart...';

            case 'error':
                this.cdr.detectChanges();
                return `Update failed: ${this.message}`;
        }
    }


    ngOnChanges(
        changes: SimpleChanges
    ): void {

        if (
            changes['update'] &&
            this.update
        ) {

            this.startUpdate();

        }
    }


    private async startUpdate() {
        this.cdr.detectChanges();
        if (!this.update) {
            this.cdr.detectChanges();
            return;
        }
        this.updating = true;
        this.percent = 0;
        this.stage = 'downloading';
        this.message = '';


        this.removeProgressListener?.();

        this.removeProgressListener =
            window.electronAPI
                .onUpdateProgress(
                    (data) => {

                        this.zone.run(() => {

                            this.stage =
                                data.stage;

                            this.percent =
                                data.percent;

                            this.message =
                                data.message ?? '';

                        });
                    }
                );
        try {

            await window.electronAPI
                .forceUpdate(
                    this.update
                );
            this.cdr.detectChanges();

        }
        catch (err: any) {
            this.cdr.detectChanges();
            this.zone.run(() => {

                this.stage =
                    'error';

                this.message =
                    err?.message ??
                    'Update failed';

                this.updating =
                    false;

            });

        }
    }
    ngOnDestroy(): void {
         this.cdr.detectChanges();
        this.removeProgressListener?.();
    }
}