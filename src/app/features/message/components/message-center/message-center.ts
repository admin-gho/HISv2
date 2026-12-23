
import {
  ChangeDetectorRef,
  Component,
  OnDestroy,
  OnInit,
  TemplateRef,
  ViewChild,
  ViewContainerRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';


import { MessageComponent } from '../../message';
import { GHOService } from '../../../../services/ghosrvs';
import { ghoresult, tags } from '../../../../model/ghomodel';

import { Subject, EMPTY, timer } from 'rxjs';
import {
  catchError,
  exhaustMap,
  filter,
  takeUntil,
  tap
} from 'rxjs/operators';
import { GhoIcon } from '../../../../core/controls/ui/icon';
import { GhoPop } from '../../../../core/controls/ui/pop';
import { GhoDialog, GhoDialogRef } from '../../../../core/controls/ui/dialog';

@Component({
  selector: 'app-message-center',
  standalone: true,
  imports: [CommonModule, GhoIcon, MessageComponent, GhoPop],
  templateUrl: './message-center.html',
  styleUrl: './message-center.css'
})
export class MessageCenterComponent implements OnInit, OnDestroy {

  @ViewChild('chatSheetTemplate')
  chatSheetTemplate!: TemplateRef<any>;
  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  isMessageDropdown = false;
  selectedMessage: any = null;
  unreadCount = 0;
  messages: any[] = [];
  loading = false;
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  private readonly dialog = inject(GhoDialog);
  private chatRef: GhoDialogRef | null = null;
  private destroy$ = new Subject<void>();
  private readonly pollingInterval = 30000;

  private readonly viewContainerRef = inject(ViewContainerRef);

    ngOnInit(): void {
    this.fetchNotifications()
      .pipe(takeUntil(this.destroy$))
      .subscribe();
  }

  private fetchNotifications() {

    this.tv = [];
    this.tv.push({ T: 'c10', V: '31' });
    this.tv.push({ T: 'dk1', V: 'DOCTOR' });
    return this.srv.getdata('assist', this.tv).pipe(
      tap((r) => {
        this.res = r;
        if (r.Status == 1) {
          const countData = r.Data?.[0] ?? [];
          const notificationData = r.Data?.[1] ?? [];
          this.unreadCount = Number(
            countData?.[0]?.UnreadCount ?? 0
          );

          this.messages = notificationData.map((item: any) => ({
            id: `${item.ContactType}_${item.ContactID}`,
            contactID: Number(item.ContactID),
            contactType: item.ContactType,
            name: item.ContactName || 'Unknown',
            image: item.ContactImage || '',
            message: item.Message || '',
            time: this.formatTime(item.CreatedAt),
            createdAt: item.CreatedAt,
            messageID: item.MessageID,
            unread: Number(item.UnreadCount ?? 0)
          }));

        }
        this.cdr.detectChanges();
      }),

      catchError((err) => {
        console.error('Notification refresh failed:', err);
        return EMPTY;
      })
    );

  }

  toggleMessages(): void {
    this.isMessageDropdown = !this.isMessageDropdown;
  }

  closeMessageDropdown(): void {
    this.isMessageDropdown = false;
  }

  openChat(message?: any): void {
    this.selectedMessage = message || null;
    this.isMessageDropdown = false;
    this.openChatOverlay();
  }

  openChatOverlay(): void {
    this.chatRef?.close();
    this.chatRef = this.dialog.openTemplate(this.chatSheetTemplate, this.viewContainerRef, { bare: true, panelClass: 'gho-side-sheet', width: '550px' });
    this.chatRef.afterClosed().subscribe(() => { this.chatRef = null; this.selectedMessage = null; });
  }

  closeChat(): void {
    this.chatRef?.close();
  }

  formatTime(value: string): string {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';
    const today = new Date();
    if (date.toDateString() === today.toDateString()) {
      return date.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      });

    }

    return date.toLocaleDateString([], {
      day: '2-digit',
      month: 'short'
    });

  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.chatRef?.close();
  }

}
