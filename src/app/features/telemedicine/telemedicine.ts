import {
  Component,
  ElementRef,
  EventEmitter,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  ChangeDetectorRef,
  inject,
  input
} from '@angular/core';

import { CommonModule } from '@angular/common';
import {
    IAgoraRTCRemoteUser,
    ILocalAudioTrack,
    ILocalVideoTrack
} from 'agora-rtc-sdk-ng';
import { TelemedicineService } from '../../core/services/telemedicine.service';
import { AgoraService } from '../../core/services/agora.service';
import { GHOService } from '../../services/ghosrvs';
import { GHOUtitity } from '../../services/utilities';
import { ghoresult, tags } from '../../model/ghomodel';
import { catchError, firstValueFrom } from 'rxjs';
import { ReusableDialogComponent } from '../../core/controls/reusable-dialog/reusable-dialog';
import { GhoDialog } from '../../core/controls/ui/dialog';

@Component({
    selector: 'app-telemedicine',
    standalone: true,
    imports: [
        CommonModule
    ],
    templateUrl: './telemedicine.html',
    styleUrl: './telemedicine.css'
})
export class TelemedicineComponent
    implements OnChanges, OnDestroy {
    readonly appointmentId = input<any>(undefined);
    @Output() callEnded = new EventEmitter<void>();
    @Output() minimized = new EventEmitter<void>();

    @ViewChild('localVideo', { static: false })
    localVideo?: ElementRef<HTMLDivElement>;
    @ViewChild('remoteVideo', { static: false })
    remoteVideo?: ElementRef<HTMLDivElement>;

    private readonly telemedicineService =
        inject(TelemedicineService);

    private readonly agoraService =
        inject(AgoraService);

    private readonly cdr =
        inject(ChangeDetectorRef);

    srv = inject(GHOService);
    utl = inject(GHOUtitity);

    private readonly appId = '2283542d575441ffb46f291f3970352e';

    sessionId = '';
    token = '';
    isJoining = false;
    isJoined = false;
    isMuted = false;
    isCameraOff = false;
    isPiPActive = false;
    errorMessage = '';
    appointmentInfo: any = null;
    appointmentStartTime?: Date;
    consultationEndTime?: Date;
    isTelemedicine = false;
    isConsultationEnded = false;
    isAppointmentInfoLoading = false;
    isAppointmentInfoLoaded = false;
    remainingTime = '00:00:00';
    consultationEndTimeDisplay = '';
    localAudioTrack?: ILocalAudioTrack;
    localVideoTrack?: ILocalVideoTrack;
    tv: tags[] = [];
    res: ghoresult = new ghoresult();

    private readonly dialog = inject(GhoDialog);
    consentGiven = false;
    consentDialogOpened = false;
    isScribeRecording = false;
    isEndingScribe = false;
    scribeId: number | null = null;
    private mediaRecorder?: MediaRecorder;
    private recordedAudioChunks: Blob[] = [];
    private recordedAudio?: Blob;
    private recordingStream?: MediaStream;

    private startCallPromise?: Promise<void>;
    private consultationTimer?:
        ReturnType<typeof setInterval>;
    private automaticEndInProgress = false;
    private remoteVideoRetryTimer?: ReturnType<typeof setTimeout>;

    getAppointmentInfo(): void {
        const appointmentId = this.appointmentId();
        if (!appointmentId) {
            console.warn('Cannot get appointment information without appointment ID.');
            this.isAppointmentInfoLoading = false;
            this.isAppointmentInfoLoaded = false;
            this.errorMessage = 'Appointment ID is missing.';
            this.cdr.detectChanges();
            return;
        }
        this.isAppointmentInfoLoading = true;
        this.isAppointmentInfoLoaded = false;
        this.errorMessage = '';
        this.appointmentInfo = null;
        this.appointmentStartTime = undefined;
        this.consultationEndTime = undefined;
        this.isTelemedicine = false;
        this.isConsultationEnded = false;
        this.remainingTime = '00:00:00';
        this.consultationEndTimeDisplay = '';
        this.stopConsultationTimer();
        this.tv = [
            { T: 'dk1', V: appointmentId },
            { T: 'c10', V: '3' }
        ];
        this.srv
            .getdata('assist', this.tv)
            .pipe(
                catchError((err) => {
                    console.error('Appointment information error:', err);
                    this.isAppointmentInfoLoading = false;
                    this.isAppointmentInfoLoaded = false;
                    this.errorMessage = 'Unable to load appointment information. Please try again.';
                    this.cdr.detectChanges();
                    this.srv.openDialog(
                        'Appointment Info',
                        'e',
                        this.errorMessage
                    );

                    throw err;
                })
            )
            .subscribe((r) => {
                this.res = r;
                this.isAppointmentInfoLoading = false;

                if (r.Status == 1) {
                    const appointment = r?.Data?.[0]?.[0];

                    if (!appointment) {
                        this.isAppointmentInfoLoaded = false;
                        this.errorMessage = 'Appointment information not found.';
                        this.cdr.detectChanges();
                        return;
                    }

                    this.appointmentInfo = appointment;
                    this.isTelemedicine = Number(appointment.TeleMedicine) === 1;

                    this.appointmentStartTime = this.parseAppointmentDate(
                        appointment.AppointmentTime
                    );

                    this.consultationEndTime = this.parseAppointmentDate(
                        appointment.TmEndTime
                    );

                    if (!this.consultationEndTime) {
                        this.isAppointmentInfoLoaded = false;
                        this.errorMessage = 'Unable to determine consultation end time.';
                        this.cdr.detectChanges();
                        return;
                    }

                    this.consultationEndTimeDisplay = this.formatTime(
                        this.consultationEndTime
                    );

                    this.isAppointmentInfoLoaded = true;

                    this.updateConsultationTime();

                    if (!this.isConsultationEnded) {
                        this.startConsultationTimer();
                    }

                    this.cdr.detectChanges();
                } else {
                    this.isAppointmentInfoLoaded = false;
                    this.errorMessage = r.Info || 'Unable to load appointment information.';

                    this.srv.openDialog(
                        'Appointment Info',
                        'w',
                        this.errorMessage
                    );

                    this.cdr.detectChanges();
                }
            });
    }

    openScribeConsentDialog(): void {
        if (
            this.isConsultationEnded ||
            this.isJoining ||
            this.isJoined ||
            this.isAppointmentInfoLoading ||
            !this.isAppointmentInfoLoaded ||
            !this.isTelemedicine ||
            this.consentDialogOpened
        ) {
            return;
        }
        this.consentDialogOpened = true;
        const dialogRef = this.dialog.open(ReusableDialogComponent, {
            bare: true,
            width: '500px',
            maxWidth: '100%',
            disableClose: true,
            data: {
                title: 'Give Consent & Start Scribe',
                message: 'The Scribe will listen to this consultation and prepare clinical notes for the doctor.\nBy continuing, you confirm that the patient has given consent for the consultation to be recorded and transcribed.',
                type: 'question',
                confirmText: 'Give Consent',
                cancelText: 'No',

                onConfirm: async () => {
                    return await this.handleScribeConsent(true);
                }
            }
        });
        dialogRef.afterClosed().subscribe((result) => {
            this.consentDialogOpened = false;
            if (result === false) {
                void this.handleScribeConsent(false);
            }
        });
    }




    private async handleScribeConsent(
        consent: boolean
    ): Promise<boolean> {
        try {
            const patientId = this.appointmentInfo?.PatientIDAlt
            if (!patientId) {
                this.srv.openDialog(
                    'Scribe Consent',
                    'e',
                    'Patient ID is missing from appointment information.'
                );
                return false;
            }

            this.tv = [
                { T: 'dk1', V: patientId },
                { T: 'c1', V: 'Telemedicine' },
                { T: 'c2', V: consent ? '1' : '0' },
                { T: 'c10', V: 2 }
            ];
            const r: any = await firstValueFrom(
                this.srv.getdata('scribe', this.tv)
            );
            this.res = r;
            if (r.Status !== 1) {
                this.srv.openDialog(
                    'Scribe Consent',
                    'w',
                    r.Info || 'Unable to process consent.'
                );

                return false;
            }
            this.consentGiven = consent;
            if (consent) {
                this.scribeId = Number(r.Data?.[0]?.[0]?.id);
                if (!this.scribeId || isNaN(this.scribeId)) {
                    this.srv.openDialog(
                        'Scribe Consent',
                        'e',
                        'Consent was recorded, but the Scribe ID was not returned.'
                    );
                    return false;
                }
            } else {
                this.scribeId = null;
            }
            await this.performStartCall();
            return true;
        } catch (error: any) {
            console.error('Scribe consent error:', error);
            this.srv.openDialog(
                'Scribe Consent',
                'e',
                error?.message || 'Unable to process consent.'
            );
            return false;
        }
    }


    private startScribeRecording(): void {
        if (!this.consentGiven || !this.scribeId || !this.localAudioTrack) {
            return;
        }
        try {
            this.recordedAudioChunks = [];
            this.recordedAudio = undefined;
            const audioTrack = this.localAudioTrack.getMediaStreamTrack();
            this.recordingStream = new MediaStream([audioTrack]);
            const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
                ? 'audio/webm;codecs=opus'
                : 'audio/webm';
            this.mediaRecorder = new MediaRecorder(this.recordingStream, {
                mimeType
            });
            this.mediaRecorder.ondataavailable = (event: BlobEvent) => {
                if (event.data.size > 0) {
                    this.recordedAudioChunks.push(event.data);
                }
            };

            this.mediaRecorder.onstop = () => {
                this.recordedAudio = new Blob(this.recordedAudioChunks, {
                    type: mimeType
                });
                this.isScribeRecording = false;
                this.cdr.detectChanges();
            };
            this.mediaRecorder.start(1000);
            this.isScribeRecording = true;
            this.cdr.detectChanges();

        } catch (error) {
            console.error('Unable to start Scribe recording:', error);
            this.isScribeRecording = false;
            this.cdr.detectChanges();
        }
    }


    async endScribeRecord(): Promise<void> {
        if (this.isEndingScribe) {
            return;
        }

        this.isEndingScribe = true;
        this.cdr.detectChanges();

        try {
            if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
                await new Promise<void>((resolve) => {
                    this.mediaRecorder!.addEventListener(
                        'stop',
                        () => resolve(),
                        { once: true }
                    );

                    this.mediaRecorder!.stop();
                });

                this.recordedAudio = new Blob(this.recordedAudioChunks, {
                    type: this.mediaRecorder.mimeType || 'audio/webm'
                });
            }

            this.recordingStream?.getTracks().forEach(track => track.stop());
            this.recordingStream = undefined;

            // File upload will be added here.

            await this.endCall();

            this.consentGiven = false;
            this.scribeId = null;

        } catch (error) {
            console.error('Error ending Scribe recording:', error);

        } finally {
            this.isEndingScribe = false;
            this.cdr.detectChanges();
        }
    }




    ngOnChanges(changes: SimpleChanges): void {
        if (
            changes['appointmentId'] &&
            this.appointmentId()
        ) {
            const current =
                changes['appointmentId'].currentValue;
            const previous =
                changes['appointmentId'].previousValue;
            this.getAppointmentInfo();
        }
    }

    private parseAppointmentDate(
        value: string
    ): Date | undefined {

        if (!value) {
            return undefined;
        }

        if (
            typeof value === 'string' &&
            /^[A-Za-z]{3}\s\d{2},\s\d{4}\s\d{1,2}:\d{2}\s?(AM|PM)$/i.test(value)
        ) {

            const date = new Date(value);

            if (!isNaN(date.getTime())) {
                return date;
            }
        }

        if (
            typeof value === 'string' &&
            /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)
        ) {

            const [datePart, timePart] =
                value.split('T');

            const [year, month, day] =
                datePart.split('-').map(Number);

            const timeParts =
                timePart.split(':').map(Number);

            const hour =
                timeParts[0] ?? 0;

            const minute =
                timeParts[1] ?? 0;

            const second =
                timeParts[2] ?? 0;

            const date = new Date(
                year,
                month - 1,
                day,
                hour,
                minute,
                second,
                0
            );

            if (!isNaN(date.getTime())) {
                return date;
            }
        }

        const fallbackDate =
            new Date(value);

        if (!isNaN(fallbackDate.getTime())) {
            return fallbackDate;
        }

        console.error(
            'Invalid appointment date:',
            value
        );

        return undefined;
    }

    private formatTime(date?: Date): string {

        if (!date) {
            return '';
        }

        return date.toLocaleTimeString(
            [],
            {
                hour: 'numeric',
                minute: '2-digit',
                hour12: true
            }
        );
    }

    private startConsultationTimer(): void {
        this.stopConsultationTimer();
        this.updateConsultationTime();
        this.consultationTimer =
            setInterval(() => {

                this.updateConsultationTime();

            }, 1000);
    }

    private stopConsultationTimer(): void {
        if (this.consultationTimer) {
            clearInterval(
                this.consultationTimer
            );
            this.consultationTimer =
                undefined;
        }
    }

    private updateConsultationTime(): void {
        if (!this.consultationEndTime) {
            return;
        }
        const now = new Date();
        const remainingMs =
            this.consultationEndTime.getTime() -
            now.getTime();
        if (remainingMs <= 0) {
            this.remainingTime =
                '00:00:00';
            if (
                !this.isConsultationEnded &&
                !this.automaticEndInProgress
            ) {

                void this.endConsultationAutomatically();
            }
            return;
        }

        const totalSeconds =
            Math.floor(
                remainingMs / 1000
            );

        const hours =
            Math.floor(
                totalSeconds / 3600
            );

        const minutes =
            Math.floor(
                (totalSeconds % 3600) / 60
            );

        const seconds =
            totalSeconds % 60;

        this.remainingTime =
            `${this.pad(hours)}:${this.pad(minutes)}:${this.pad(seconds)}`;

        this.cdr.detectChanges();
    }

    private pad(value: number): string {
        return value
            .toString()
            .padStart(2, '0');
    }

    async startCall(): Promise<void> {
        if (this.isConsultationEnded) {
            console.warn(
                'Consultation has already ended.'
            );
            return;
        }

        if (this.isAppointmentInfoLoading) {
            this.errorMessage =
                'Please wait while appointment information is loading.';
            this.cdr.detectChanges();
            return;
        }

        if (!this.isAppointmentInfoLoaded) {
            this.errorMessage =
                'Unable to load appointment information.';
            this.cdr.detectChanges();
            return;
        }

        if (!this.isTelemedicine) {
            this.errorMessage =
                'This appointment is not a telemedicine consultation.';
            this.cdr.detectChanges();
            return;
        }

        if (!this.consultationEndTime) {
            this.errorMessage =
                'Unable to determine consultation end time.';
            this.cdr.detectChanges();
            return;
        }

        if (
            new Date().getTime() >=
            this.consultationEndTime.getTime()
        ) {
            await this.endConsultationAutomatically();
            return;
        }

        if (this.startCallPromise) {
            return this.startCallPromise;
        }
        if (this.isJoining) {
            return;
        }
        if (this.isJoined) {
            return;
        }

        this.startCallPromise =
            this.performStartCall();

        try {

            await this.startCallPromise;

        } finally {

            this.startCallPromise =
                undefined;
        }
    }

    private async performStartCall(): Promise<void> {
        try {
            this.isJoining = true;
            this.errorMessage = '';
            this.cdr.detectChanges();
            if (
                this.consultationEndTime &&
                new Date().getTime() >=
                this.consultationEndTime.getTime()
            ) {
                await this.endConsultationAutomatically();
                return;
            }

            const joiningInfo =
                await this.telemedicineService
                    .getJoiningInfo(
                        this.appointmentId()
                    );

            if (
                this.consultationEndTime &&
                new Date().getTime() >=
                this.consultationEndTime.getTime()
            ) {
                await this.endConsultationAutomatically();
                return;
            }

            if (
                !joiningInfo?.sessionId ||
                !joiningInfo?.token
            ) {

                throw new Error(
                    'Invalid telemedicine joining information.'
                );
            }
            this.sessionId = joiningInfo.sessionId;
            this.token = joiningInfo.token;
            this.agoraService.onRemoteUser(
                (
                    user: IAgoraRTCRemoteUser,
                    mediaType: 'audio' | 'video'
                ) => {

                    this.handleRemoteUser(
                        user,
                        mediaType
                    );
                }
            );
            await this.agoraService.join(
                this.appId,
                this.sessionId,
                this.token
            );

            if (
                this.consultationEndTime &&
                new Date().getTime() >=
                this.consultationEndTime.getTime()
            ) {
                await this.endConsultationAutomatically();
                return;
            }

            const tracks =
                await this.agoraService
                    .createLocalTracks();

            this.localAudioTrack =
                tracks.audioTrack;

            this.localVideoTrack =
                tracks.videoTrack;

            await this.agoraService.publish();
            if (
                this.consultationEndTime &&
                new Date().getTime() >=
                this.consultationEndTime.getTime()
            ) {

                await this.endConsultationAutomatically();
                return;
            }
            this.isJoined = true;
            this.isJoining = false;
            this.errorMessage = '';
            this.cdr.detectChanges();
            if (this.consentGiven) {
                this.startScribeRecording();
            }

            setTimeout(() => {

                this.playLocalVideo();

            }, 100);

        } catch (error: any) {
            console.error(
                'Telemedicine call error:',
                error
            );

            this.errorMessage =
                error?.message ||
                'Unable to join the video consultation.';
            this.isJoining = false;
            this.isJoined = false;
            try {
                await this.agoraService.leave();
            } catch (cleanupError) {
                console.error(
                    'Agora cleanup after failed call:',
                    cleanupError
                );
            }

            this.localAudioTrack =
                undefined;

            this.localVideoTrack =
                undefined;

            this.cdr.detectChanges();
        }
    }

    private async endConsultationAutomatically(): Promise<void> {
        if (
            this.isConsultationEnded ||
            this.automaticEndInProgress
        ) {
            return;
        }
        this.automaticEndInProgress = true;
        this.isConsultationEnded = true;

        this.remainingTime =
            '00:00:00';
        this.stopConsultationTimer();
        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
            }

        } catch (error) {
            console.warn(
                'Unable to exit Picture-in-Picture:',
                error
            );
        }

        try {
            await this.agoraService.leave();

        } catch (error) {
            console.error(
                'Error while automatically leaving Agora:',
                error
            );
        }

        this.isJoined = false;
        this.isJoining = false;
        this.isMuted = false;
        this.isCameraOff = false;
        this.isPiPActive = false;
        this.sessionId = '';
        this.token = '';
        this.localAudioTrack =
            undefined;
        this.localVideoTrack =
            undefined;
        this.errorMessage = '';
        this.automaticEndInProgress = false;
        this.cdr.detectChanges();
    }

    private playLocalVideo(): void {
        if (!this.localVideo) {
            return;
        }

        if (!this.localVideoTrack) {
            console.error(
                '❌ Local video track not found.'
            );

            return;
        }

        try {

            const container =
                this.localVideo.nativeElement;
            const existingVideo =
                container.querySelector('video');
            if (existingVideo) {
                existingVideo.remove();
            }
            this.localVideoTrack.play(
                container
            );

        } catch (error) {
            console.error(
                '❌ Local video play error:',
                error
            );
        }
    }

    private handleRemoteUser(
        user: IAgoraRTCRemoteUser,
        mediaType: 'audio' | 'video'
    ): void {
        if (mediaType === 'video') {
            this.playRemoteVideo(user);
            return;
        }
        if (mediaType === 'audio') {
            this.playRemoteAudio(user);
        }
    }


    private playRemoteVideo(
        user: IAgoraRTCRemoteUser
    ): void {

        let attempts = 0;
        const maxAttempts = 20;
        const tryPlay = () => {
            attempts++;
            if (!user.videoTrack) {
                if (attempts < maxAttempts) {
                    this.remoteVideoRetryTimer =
                        setTimeout(tryPlay, 250);
                }

                return;
            }

            if (!this.remoteVideo) {
                if (attempts < maxAttempts) {
                    this.remoteVideoRetryTimer =
                        setTimeout(tryPlay, 250);
                }

                return;
            }

            try {
                const container =
                    this.remoteVideo.nativeElement;
                const existingVideo =
                    container.querySelector('video');
                if (existingVideo) {
                    existingVideo.remove();
                }
                user.videoTrack.play(container);
                this.cdr.detectChanges();

            } catch (error) {

                console.error(
                    '❌ Remote video play error:',
                    error
                );

                if (attempts < maxAttempts) {
                    this.remoteVideoRetryTimer =
                        setTimeout(tryPlay, 250);
                }
            }
        };

        tryPlay();
    }

    private playRemoteAudio(
        user: IAgoraRTCRemoteUser
    ): void {
        if (!user.audioTrack) {
            console.warn(
                '❌ Remote audio track is not available.'
            );
            return;
        }

        try {
            user.audioTrack.play();

        } catch (error) {
            console.error(
                '❌ Remote audio play error:',
                error
            );
        }
    }

    async toggleMute(): Promise<void> {
        if (!this.localAudioTrack) {
            return;
        }
        const previousState =
            this.isMuted;

        this.isMuted =
            !this.isMuted;

        try {
            await this.agoraService
                .setMicrophoneEnabled(
                    !this.isMuted
                );

        } catch (error) {
            console.error(
                'Microphone toggle error:',
                error
            );

            this.isMuted =
                previousState;
        }
    }

    async toggleCamera(): Promise<void> {

        if (!this.localVideoTrack) {
            return;
        }
        const previousState =
            this.isCameraOff;
        this.isCameraOff =
            !this.isCameraOff;

        try {
            await this.agoraService
                .setCameraEnabled(
                    !this.isCameraOff
                );

            if (!this.isCameraOff) {
                setTimeout(() => {

                    this.playLocalVideo();

                }, 100);
            }

        } catch (error) {
            console.error(
                'Camera toggle error:',
                error
            );
            this.isCameraOff =
                previousState;
        }
    }

    async togglePictureInPicture(): Promise<void> {
        try {
            if (document.pictureInPictureElement) {
                await document.exitPictureInPicture();
                this.isPiPActive = false;
                this.cdr.detectChanges();
                return;
            }

            if (!this.remoteVideo) {
                return;
            }
            const video =
                this.remoteVideo.nativeElement
                    .querySelector(
                        'video'
                    ) as HTMLVideoElement | null;

            if (!video) {
                return;
            }
            await video.requestPictureInPicture();
            this.isPiPActive = true;
            this.cdr.detectChanges();
        } catch (error) {
            console.error(
                'Picture-in-Picture error:',
                error
            );
        }
    }

    minimize(): void {

        this.minimized.emit();
    }
    async endCall(): Promise<void> {
        try {

            await this.agoraService.leave();
        } catch (error) {

            console.error(
                'Error leaving Agora:',
                error
            );
        }
        this.isJoined = false;
        this.isJoining = false;
        this.isMuted = false;
        this.isCameraOff = false;
        this.isPiPActive = false;
        this.sessionId = '';
        this.token = '';
        this.localAudioTrack =
            undefined;
        this.localVideoTrack =
            undefined;
        this.errorMessage = '';
        this.callEnded.emit();
        this.cdr.detectChanges();
    }

    private readonly handleLeavePiP = () => {
        this.isPiPActive = false;
        this.cdr.detectChanges();
    };

    constructor() {
        document.addEventListener(
            'leavepictureinpicture',
            this.handleLeavePiP
        );
    }

    private clearRemoteVideoRetry(): void {
        if (this.remoteVideoRetryTimer) {
            clearTimeout(this.remoteVideoRetryTimer);
            this.remoteVideoRetryTimer = undefined;
        }
    }

    ngOnDestroy(): void {
        this.stopConsultationTimer();
        this.clearRemoteVideoRetry();
        if (this.remoteVideoRetryTimer) {
            clearTimeout(this.remoteVideoRetryTimer);
            this.remoteVideoRetryTimer = undefined;
        }
        document.removeEventListener(
            'leavepictureinpicture',
            this.handleLeavePiP
        );

        this.agoraService
            .leave()
            .catch(error => {
                console.error(
                    'Agora cleanup error:',
                    error
                );
            });
        this.localAudioTrack =
            undefined;
        this.localVideoTrack =
            undefined;
        this.isJoined = false;
        this.isJoining = false;
        if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
            this.mediaRecorder.stop();
        }
        this.recordingStream?.getTracks().forEach(track => track.stop());
        this.recordingStream = undefined;
    }
}