import {
  Component,
  Output,
  EventEmitter,
  inject,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  ViewChild,
  ElementRef,
  ChangeDetectorRef,
  input
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FileUploadController } from '../../../services/file-upload.controller';
import { GHOService } from '../../../services/ghosrvs';
import { GhoIcon } from '../ui/icon';
import { ghoToast } from '../ui/toast';
import { GhoMenu } from '../ui/menu';

export type UploadMode = 'avatar' | 'document' | 'both' | 'action-buttons' | 'all';

interface UploadedFile {
  name: string;
  size: number;
  type: string;
  previewUrl?: string | null;
  fileUrl?: string;
}

@Component({
  selector: 'app-file-upload',
  standalone: true,
  imports: [CommonModule, GhoIcon, GhoMenu],
  templateUrl: './file-upload.html',
  styleUrls: ['./file-upload.scss'],
})
export class FileUpload implements OnDestroy, OnChanges {
  private fileUpload = inject(FileUploadController);
  private cdr = inject(ChangeDetectorRef);
  private srv = inject(GHOService);

  readonly mode = input<UploadMode>('avatar');
  readonly detailKey = input<string | null>(null);
  readonly documentTypeId = input<string>('57');
  readonly isMulti = input<boolean>(false);
  readonly imageUrl = input<string | null>(null);
  readonly showCameraIcon = input<boolean>(true);
  readonly allowedTypes = input<string>('.pdf,.doc,.docx,.jpg,.png');
  readonly existingFileUrl = input<string | null>(null);
  readonly existingFileName = input<string>('Uploaded File');
  readonly compact = input<boolean>(false); // small Upload button instead of the large drop box

  @Output() uploadCompleted = new EventEmitter<boolean>();
  @Output() previewChanged = new EventEmitter<string | null>();

  @ViewChild('videoElement') videoElement?: ElementRef<HTMLVideoElement>;
  @ViewChild('imageInput') imageInput?: ElementRef<HTMLInputElement>;

  isUploading: boolean = false;
  isDragOver: boolean = false;
  captureMode: string | null = null;
  uploadedFiles: UploadedFile[] = [];
  previewImageUrl: string | null = null;

  showCameraModal: boolean = false;
  cameraError: string | null = null;
  private cameraStream: MediaStream | null = null;
  private currentFacingMode: 'environment' | 'user' = 'user';

  private localPreview: string | null = null;
  private objectUrls: string[] = [];

  get previewUrl(): string | null {
    return this.localPreview || this.imageUrl() || null;
  }

  get allowedTypesHint(): string {
    return this.allowedTypes()
      .split(',')
      .map((t) => t.trim().replace('.', '').toUpperCase())
      .filter(Boolean)
      .join(', ');
  }

  private loadExistingFile(): void {
    this.uploadedFiles.forEach(file => {
      if (file.fileUrl && file.fileUrl.startsWith('blob:')) {
        URL.revokeObjectURL(file.fileUrl);
      }
    });

    this.uploadedFiles = [];
    const existingFileUrl = this.existingFileUrl();
    if (!existingFileUrl) {
      this.cdr.detectChanges();
      return;
    }

    const fileName =
      this.existingFileName() ||
      existingFileUrl.split('/').pop()?.split('?')[0] ||
      'Uploaded File';

    const extension =
      fileName.split('.').pop()?.toLowerCase() || '';
    const imageExtensions = [
      'jpg',
      'jpeg',
      'png',
      'gif',
      'webp'
    ];

    const isImage = imageExtensions.includes(extension);
    this.uploadedFiles = [
      {
        name: fileName,
        size: 0,
        type: isImage
          ? `image/${extension === 'jpg' ? 'jpeg' : extension}`
          : '',
        previewUrl: isImage ? existingFileUrl : null,
        fileUrl: existingFileUrl
      }
    ];
    this.cdr.detectChanges();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['existingFileUrl']) {
      this.loadExistingFile();
    }
  }

  async triggerCapture(
    mode: 'environment' | 'user' | null,
    inputElement?: HTMLInputElement
  ): Promise<void> {
    if (mode && this.isGetUserMediaSupported()) {
      const opened = await this.openLiveCamera(mode);
      if (opened) {
        return;
      }
      return;
    }

    if (!inputElement) {
      return;
    }
    this.captureMode = mode;
    setTimeout(() => {
      inputElement.click();
    }, 0);
  }

  private isGetUserMediaSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  private async openLiveCamera(
    facingMode: 'environment' | 'user'
  ): Promise<boolean> {
    this.cameraError = null;
    this.currentFacingMode = facingMode;
    this.cameraStream?.getTracks().forEach((track) => track.stop());
    this.cameraStream = null;
    const constraints: MediaStreamConstraints = {
      video: {
        facingMode: { ideal: facingMode },
      },
      audio: false,
    };

    try {
      this.cameraStream =
        await navigator.mediaDevices.getUserMedia(constraints);
      return this.attachCameraStream();
    } catch (err: any) {
      console.warn('Camera with facingMode failed:', err);
      try {
        this.cameraStream =
          await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        return this.attachCameraStream();
      } catch (fallbackErr: any) {
        this.cameraStream = null;
        this.showCameraModal = false;
        const message =
          fallbackErr?.name === 'NotAllowedError'
            ? 'Camera permission was denied.'
            : fallbackErr?.name === 'NotFoundError'
              ? 'No camera was found on this device.'
              : 'Unable to access the camera.';
        this.srv.openDialog('Camera', 'w', message);
        return false;
      }
    }
  }

  private attachCameraStream(): boolean {
    this.showCameraModal = true;
    this.cdr.detectChanges();
    setTimeout(() => {
      const video = this.videoElement?.nativeElement;
      if (!video || !this.cameraStream) {
        return;
      }
      video.srcObject = this.cameraStream;
      video.onloadedmetadata = () => {
        video.play().catch((err) => {
          console.error('Unable to play camera stream:', err);
        });
      };
    }, 0);
    return true;
  }

  replaceFile(inputElement: HTMLInputElement): void {
    if (this.isUploading) {
      return;
    }
    setTimeout(() => {
      inputElement.click();
    }, 0);
  }

  async onReplaceSelected(event: Event, index: number): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length || this.isUploading) {
      return;
    }
    const file = input.files[0];
    await this.handleFiles([file]);
    input.value = '';
  }

  async switchCamera(): Promise<void> {
    const nextFacing: 'environment' | 'user' =
      this.currentFacingMode === 'environment' ? 'user' : 'environment';
    this.cameraStream?.getTracks().forEach((t) => t.stop());
    this.cameraStream = null;
    await this.openLiveCamera(nextFacing);
  }

  capturePhoto(): void {
    const video = this.videoElement?.nativeElement;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      return;
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      async (blob) => {
        if (!blob) {
          return;
        }
        const file = new File([blob], `photo-${Date.now()}.jpg`, { type: 'image/jpeg' });
        this.closeCameraModal();
        await this.handleFiles([file]);
      },
      'image/jpeg',
      0.92
    );
  }

  closeCameraModal(): void {
    this.cameraStream?.getTracks().forEach((t) => t.stop());
    this.cameraStream = null;
    this.showCameraModal = false;
    this.cameraError = null;
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.isUploading) {
      this.isDragOver = true;
    }
  }

  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver = false;

    if (this.isUploading || !event.dataTransfer?.files?.length) {
      return;
    }
    void this.handleFiles(Array.from(event.dataTransfer.files));
  }

  async onFileSelected(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    if (!input.files?.length) {
      return;
    }
    const files = Array.from(input.files);
    await this.handleFiles(files);
    input.value = '';
  }

  private async handleFiles(files: File[]): Promise<void> {
    if (!this.detailKey()) {
      this.srv.openDialog(
        'File Upload',
        'w',
        'Missing record key for upload operation.'
      );
      return;
    }

    if (!this.isMulti()) {
      files = files.slice(0, 1);
    }
    const previousLocalPreview = this.localPreview;
    this.isUploading = true;
    try {
      let allUploaded = true;
      let uploadCount = 0;
      for (const file of files) {

        if (!this.isMulti() &&
          file.type.startsWith('image/') &&
          this.mode() !== 'document') {

          await this.setLocalPreview(file);
        }

        const success = await this.fileUpload.upload(
          this.detailKey(),
          file,
          this.documentTypeId()
        );

        if (success) {
          const uploadedFile = this.buildUploadedFile(file);
          if (!this.isMulti()) {
            this.uploadedFiles.forEach(oldFile => {
              if (oldFile.fileUrl?.startsWith('blob:')) {
                URL.revokeObjectURL(oldFile.fileUrl);
                this.objectUrls = this.objectUrls.filter(
                  url => url !== oldFile.fileUrl
                );
              }
            });
            this.uploadedFiles = [uploadedFile];
          } else {
            this.uploadedFiles.push(uploadedFile);
          }
          uploadCount++;
        } else {
          allUploaded = false;
        }
      }

      if (!allUploaded) {

        this.localPreview = previousLocalPreview;

        this.previewChanged.emit(previousLocalPreview);

        this.srv.openDialog(
          'File Upload',
          'w',
          'One or more files failed to upload.'
        );
      } else if (uploadCount > 0) {

        ghoToast('File uploaded successfully.', 'success', 3000);

      }

      this.uploadCompleted.emit(allUploaded);

    } catch (err: any) {

      this.localPreview = null;

      this.srv.openDialog(
        'File Upload',
        'e',
        err?.message ?? 'Upload failed. Please try again.'
      );

      this.uploadCompleted.emit(false);

    } finally {

      this.isUploading = false;

    }
  }

  private buildUploadedFile(file: File): UploadedFile {
    const objectUrl = URL.createObjectURL(file);
    this.objectUrls.push(objectUrl);

    return {
      name: file.name,
      size: file.size,
      type: file.type,
      previewUrl: file.type.startsWith('image/') ? objectUrl : null,
      fileUrl: objectUrl,
    };
  }

  removeFile(index: number, event: Event): void {
    event.stopPropagation();
    const [removed] = this.uploadedFiles.splice(index, 1);

    if (removed?.fileUrl) {
      URL.revokeObjectURL(removed.fileUrl);
      this.objectUrls = this.objectUrls.filter((u) => u !== removed.fileUrl);
    }
  }

  previewFile(file: UploadedFile): void {
    if (file.previewUrl) {
      this.previewImageUrl = file.previewUrl;
    } else if (file.fileUrl) {
      window.open(file.fileUrl, '_blank');
    }
  }

  closePreview(): void {
    this.previewImageUrl = null;
  }

  getFileIcon(fileName: string): string {
    const ext = fileName.split('.').pop()?.toLowerCase() ?? '';

    switch (ext) {
      case 'pdf':
        return 'picture_as_pdf';
      case 'doc':
      case 'docx':
        return 'description';
      case 'xls':
      case 'xlsx':
      case 'csv':
        return 'grid_on';
      case 'ppt':
      case 'pptx':
        return 'slideshow';
      case 'zip':
      case 'rar':
        return 'folder_zip';
      case 'jpg':
      case 'jpeg':
      case 'png':
      case 'gif':
      case 'webp':
        return 'image';
      default:
        return 'insert_drive_file';
    }
  }

  async openCameraFromMenu(): Promise<void> {
    await this.triggerCapture('user', this.imageInput?.nativeElement);
  }

  formatFileSize(bytes: number): string {
    if (bytes < 1024) {
      return `${bytes} B`;
    }
    if (bytes < 1024 * 1024) {
      return `${(bytes / 1024).toFixed(1)} KB`;
    }
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  private setLocalPreview(file: File): Promise<void> {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => {
        this.localPreview = reader.result as string;

        this.previewChanged.emit(this.localPreview);

        resolve();
      };
      reader.readAsDataURL(file);
    });
  }

  ngOnDestroy(): void {
    this.objectUrls.forEach((url) => URL.revokeObjectURL(url));
    this.closeCameraModal();
  }
}