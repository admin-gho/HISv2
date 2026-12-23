import {
  ChangeDetectorRef,
  Component,
  inject,
  OnInit,
  OnChanges,
  SimpleChanges,
  ElementRef,
  ViewChild,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { catchError, throwError } from 'rxjs';
import { GHOService } from '../../services/ghosrvs';
import { ghoresult, tags } from '../../model/ghomodel';
import { FileUploadController } from '../../services/file-upload.controller';
import { GhoIcon } from '../../core/controls/ui/icon';

@Component({
  selector: 'app-message',
  standalone: true,
  imports: [CommonModule, FormsModule, GhoIcon],
  templateUrl: './message.html',
  styleUrl: './message.css'
})
export class MessageComponent implements OnInit, OnChanges {

  srv = inject(GHOService);
  private cdr = inject(ChangeDetectorRef);
  readonly patientid = input<number | string | null>(null);
  readonly patientname = input('');
  tv: tags[] = [];
  res: ghoresult = new ghoresult();
  searchText = '';
  selectedChat: any = null;
  newMessage = '';
  messages: any[] = [];
  loading = false;
  chatLoading = false;
  sending = false;
  doctorID = 0;
  confirmDeleteMessageId: number | null = null;
  deletingMessageId: number | null = null;
  uploadingFile = false;
  selectedFile: File | null = null;
  selectedFilePreview: string | null = null;
  isRecording = false;
  recordingSeconds = 0;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: BlobPart[] = [];
  private recordingTimer: ReturnType<typeof setInterval> | null = null;
  private fileUpload = inject(FileUploadController);

  @ViewChild('chatMessages') chatMessages!: ElementRef<HTMLDivElement>;

private scrollToLatestMessage(): void {
  setTimeout(() => {
    const container = this.chatMessages?.nativeElement;

    if (container) {
      container.scrollTop = container.scrollHeight;
    }
  }, 100);
}

  ngOnInit(): void {
    this.initializeMessaging();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['patientid'] && !changes['patientid'].firstChange) {
      this.initializeMessaging();
    }
    if (changes['patientname'] && this.selectedChat) {
      this.selectedChat.name = this.patientname() || 'Patient';
      this.cdr.detectChanges();
    }
  }

  initializeMessaging(): void {
    const patientid = this.patientid();
    if (patientid) {
      const patientChat = {
        id: Number(patientid),
        contactType: 'PATIENT',
        name: this.patientname() || 'Patient',
        image: '',
        messages: [],
        unread: 0
      };
      this.openChat(patientChat);
    } else {
      this.selectedChat = null;
      this.get();
    }
  }

  get(): void {

    this.loading = true;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: 'DOCTOR' });
    this.tv.push({ T: 'c10', V: '29' });
    this.srv.getdata('assist', this.tv)
      .pipe(
        catchError((err) => {
          this.loading = false;
          this.srv.openDialog(
            'Message Info',
            'e',
            err?.message ?? 'Failed to load messages.'
          );
          this.cdr.detectChanges();
          return throwError(() => err);

        })
      )
      .subscribe((r) => {
        this.res = r;
        this.loading = false;
        if (r.Status == 1) {
          const data = r.Data?.[0] ?? [];
          this.messages = data.map((item: any) => ({
            id: item.ContactID,
            contactType: item.ContactType,
            name: item.ContactName,
            image: item.ContactImage,
            message: item.LastMessage,
            time: this.formatTime(item.LastMessageAt),
            lastMessageID: item.LastMessageID,
            lastMessageFromID: item.LastMessageFromID,
            lastMessageBy: item.LastMessageBy,
            isSentByMe: item.IsSentByMe,
            unread: Number(item.UnreadCount ?? 0),
            messages: []
          }));
        } else {
          this.messages = [];
          this.srv.openDialog('Message Info', 'w', r.Info);
        }
        this.cdr.detectChanges();
      });
  }

  get filteredMessages(): any[] {
    const search = this.searchText.toLowerCase().trim();
    return this.messages.filter(item =>
      item.name?.toLowerCase().includes(search) ||
      item.message?.toLowerCase().includes(search)
    );
  }

  get unreadCount(): number {
    return this.messages.reduce(
      (total, item) => total + item.unread,
      0
    );
  }

  openChat(message: any): void {
    this.selectedChat = message;
    this.selectedChat.messages = [];
    this.chatLoading = true;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: 'DOCTOR' });
    this.tv.push({ T: 'c1', V: message.contactType });
    this.tv.push({ T: 'c2', V: String(message.id) });
    this.tv.push({ T: 'c10', V: '30' });
    this.srv.getdata('assist', this.tv).subscribe({
      next: (r) => {
        if (
          this.selectedChat?.id !== message.id ||
          this.selectedChat?.contactType !== message.contactType
        ) {
          return;
        }
        this.chatLoading = false;
        if (r.Status == 1) {
          const data = r.Data?.[0] ?? [];
          this.selectedChat.messages = data.map((item: any) => ({
            id: Number(item.MessageID),
            fromID: Number(item.FromID),
            fromType: item.FromType,
            toID: Number(item.ToID),
            toType: item.ToType,
            text: item.Message,
            type: item.Type || 'Text',
            fileURL: item.FileURL || null,
            sender: Number(item.IsSentByMe) === 1 ? 'doctor' : 'patient',
            time: this.formatMessageTime(item.CreatedAt),
            isOpened: item.IsOpened
          }));
          message.unread = 0;
        } else {
          this.srv.openDialog('Message Info', 'w', r.Info);
        }
        this.cdr.detectChanges();
        this.scrollToLatestMessage();
      },

      error: (err) => {
        this.chatLoading = false;
        this.srv.openDialog(
          'Message Info',
          'e',
          err?.message ?? 'Failed to load conversation.'
        );
        this.cdr.detectChanges();
      }
    });
  }

  backToMessages(): void {
    if (this.patientid()) {
      return;
    }
    this.selectedChat = null;
    this.newMessage = '';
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

  formatMessageTime(value: string): string {
    if (!value) return '';
    const date = new Date(value);
    if (isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
  }

  sendMessage(): void {
    const text = this.newMessage.trim();
    if (!text || !this.selectedChat || this.sending) {
      return;
    }
    this.sending = true;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: 'DOCTOR' });
    this.tv.push({ T: 'c1', V: this.selectedChat.contactType });
    this.tv.push({ T: 'c2', V: String(this.selectedChat.id) });
    this.tv.push({ T: 'c3', V: text });
    this.tv.push({ T: 'c4', V: 'Text' });
    this.tv.push({ T: 'c10', V: '28' });
    this.srv.getdata('assist', this.tv).subscribe({
      next: (r) => {
        this.sending = false;
        if (r.Status == 1) {
          this.newMessage = '';
          const currentChat = this.selectedChat;
          this.openChat(currentChat);
          if (!this.patientid()) {
            this.get();
          }
        } else {
          this.srv.openDialog(
            'Message Info',
            'w',
            r.Info || 'Failed to send message.'
          );
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.sending = false;
        this.srv.openDialog(
          'Message Info',
          'e',
          err?.message ?? 'Failed to send message.'
        );
        this.cdr.detectChanges();
      }
    });
  }


  canDeleteMessage(item: any): boolean {
    return String(item.fromType ?? '').trim().toUpperCase() === 'DOCTOR';
  }

  requestDeleteMessage(item: any, event: MouseEvent): void {
    event.stopPropagation();
    if (!this.canDeleteMessage(item) || this.deletingMessageId !== null) {
      return;
    }
    this.confirmDeleteMessageId = Number(item.id);
  }

  cancelDeleteMessage(event: MouseEvent): void {
    event.stopPropagation();
    this.confirmDeleteMessageId = null;
  }

  deleteMessage(item: any, event: MouseEvent): void {
    event.stopPropagation();
    if (
      !this.canDeleteMessage(item) ||
      this.deletingMessageId !== null ||
      this.confirmDeleteMessageId !== Number(item.id)
    ) {
      return;
    }

    this.deletingMessageId = Number(item.id);
    const currentChat = this.selectedChat;
    this.tv = [];
    this.tv.push({ T: 'dk1', V: 'DOCTOR' });
    this.tv.push({ T: 'dk2', V: String(item.id) });
    this.tv.push({ T: 'c10', V: '32' });
    this.srv.getdata('assist', this.tv).subscribe({
      next: (r) => {
        this.deletingMessageId = null;
        this.confirmDeleteMessageId = null;
        if (r.Status == 1) {
          this.srv.openDialog(
            'Message Info',
            's',
            'Message deleted successfully.'
          );
          this.openChat(currentChat);
          if (!this.patientid()) {
            this.get();
          }
        } else {
          this.srv.openDialog(
            'Message Info',
            'w',
            r.Info || 'Unable to delete message.'
          );
        }
      this.cdr.detectChanges();
      },
      error: (err) => {
        this.deletingMessageId = null;
        this.srv.openDialog(
          'Message Info',
          'e',
          err?.message ?? 'Failed to delete message.'
        );
        this.cdr.detectChanges();
      }
    });
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  onAttachmentSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) {
      return;
    }
    this.selectedFile = input.files[0];
    if (this.selectedFile.type.startsWith('image/')) {
      this.selectedFilePreview = URL.createObjectURL(this.selectedFile);
    } else {
      this.selectedFilePreview = null;
    }
    this.cdr.detectChanges();
  }

  removeSelectedFile(): void {
    if (this.selectedFilePreview) {
      URL.revokeObjectURL(this.selectedFilePreview);
    }
    this.selectedFile = null;
    this.selectedFilePreview = null;
  }

  private pendingFileMessageId: number | null = null;

  uploadFile(messageType: 'File' | 'Audio' = 'File'): void {
    if (!this.selectedFile || !this.selectedChat || this.sending) {
      return;
    }
    const file = this.selectedFile;
    this.sending = true;
    if (this.pendingFileMessageId) {
      void this.uploadSelectedFile(this.pendingFileMessageId, file);
      return;
    }
    this.tv = [];
    this.tv.push({ T: 'dk1', V: 'DOCTOR' });
    this.tv.push({ T: 'c1', V: this.selectedChat.contactType });
    this.tv.push({ T: 'c2', V: String(this.selectedChat.id) });
    this.tv.push({ T: 'c3', V: '' });
    this.tv.push({ T: 'c4', V: messageType });
    this.tv.push({ T: 'c10', V: '28' });
    this.srv.getdata('assist', this.tv).subscribe({
      next: async (r) => {
        if (r.Status == 1) {
          const messageID = Number(r.Data?.[0]?.[0]?.MessageID);
          if (!messageID) {
            this.sending = false;
            this.srv.openDialog(
              'Message Info',
              'e',
              'Message created, but MessageID was not returned.'
            );
            return;
          }
          this.pendingFileMessageId = messageID;
          await this.uploadSelectedFile(messageID, file);
        } else {
          this.sending = false;
          this.srv.openDialog(
            'Message Info',
            'w',
            r.Info || 'Failed to create file message.'
          );

        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        this.sending = false;
        this.srv.openDialog(
          'Message Info',
          'e',
          err?.message ?? 'Failed to create file message.'
        );
        this.cdr.detectChanges();
      }
    });
  }

  private async uploadSelectedFile(
    messageID: number,
    file: File
  ): Promise<void> {
    this.uploadingFile = true;
    try {
     const success = await this.fileUpload.upload(
        String(messageID),
        file,
        '61'
      );
      if (success) {
        this.srv.openDialog(
          'Message Info',
          's',
          'File uploaded successfully.'
        );
        this.pendingFileMessageId = null;
        this.removeSelectedFile();
        this.newMessage = '';
        const currentChat = this.selectedChat;
        this.openChat(currentChat);
        if (!this.patientid()) {
          this.get();
        }
      } else {
        this.srv.openDialog(
          'File Upload',
          'w',
          'File upload failed. Please try again.'
        );
      }
    } catch (err: any) {
      this.srv.openDialog(
        'File Upload',
        'e',
        err?.message ?? 'File upload failed.'
      );
    } finally {
      this.uploadingFile = false;
      this.sending = false;
      this.cdr.detectChanges();
    }
  }

  isImageFile(url: string): boolean {
    if (!url) return false;
    const extension = url
      .split('?')[0]
      .split('.')
      .pop()
      ?.toLowerCase();
    return ['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(extension || '');
  }

  async startRecording(): Promise<void> {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true
      });
      const mimeType = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4'
      ].find(type => MediaRecorder.isTypeSupported(type));
      this.audioChunks = [];
      this.mediaRecorder = new MediaRecorder(
        stream,
        mimeType ? { mimeType } : undefined
      );

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        const blob = new Blob(this.audioChunks, {
          type: this.mediaRecorder?.mimeType || 'audio/webm'
        });
        const extension = blob.type.includes('mp4') ? 'm4a' : 'webm';
        this.selectedFile = new File(
          [blob],
          `voice-message-${Date.now()}.${extension}`,
          { type: blob.type }
        );
        this.selectedFilePreview = URL.createObjectURL(blob);
        stream.getTracks().forEach(track => track.stop());
        this.cdr.detectChanges();
      };
      this.mediaRecorder.start();
      this.isRecording = true;
      this.recordingSeconds = 0;
      this.recordingTimer = setInterval(() => {
        this.recordingSeconds++;
        this.cdr.detectChanges();
      }, 1000);
    } catch (error) {
      this.srv.openDialog(
        'Audio Recording',
        'e',
        'Microphone access denied or unavailable.'
      );
    }
  }

  stopRecording(): void {
    if (this.mediaRecorder?.state === 'recording') {
      this.mediaRecorder.stop();
    }
    this.isRecording = false;
    if (this.recordingTimer) {
      clearInterval(this.recordingTimer);
      this.recordingTimer = null;
    }
  }

  formatRecordingTime(): string {
    const minutes = Math.floor(this.recordingSeconds / 60);
    const seconds = this.recordingSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

}
