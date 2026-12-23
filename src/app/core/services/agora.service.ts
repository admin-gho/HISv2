import { Injectable } from '@angular/core';

import AgoraRTC, {
    IAgoraRTCClient,
    IAgoraRTCRemoteUser,
    ILocalAudioTrack,
    ILocalVideoTrack
} from 'agora-rtc-sdk-ng';

@Injectable({
    providedIn: 'root'
})
export class AgoraService {
    private client: IAgoraRTCClient;
    private localAudioTrack?: ILocalAudioTrack;
    private localVideoTrack?: ILocalVideoTrack;
    private currentUid?: string | number;
    private joinPromise?: Promise<string | number>;
    private leavePromise?: Promise<void>;
    private remoteUserCallback?: (
        user: IAgoraRTCRemoteUser,
        mediaType: 'audio' | 'video'
    ) => void;


    constructor() {

        this.client = AgoraRTC.createClient({
            mode: 'rtc',
            codec: 'vp8'
        });

        this.registerEvents();
    }

    private registerEvents(): void {

        this.client.on(
            'user-published',
            async (
                user,
                mediaType
            ) => {

                try {
                    await this.client.subscribe(
                        user,
                        mediaType
                    );

                    if (
                        mediaType !== 'audio' &&
                        mediaType !== 'video'
                    ) {
                        return;
                    }

                    this.remoteUserCallback?.(
                        user,
                        mediaType
                    );

                } catch (error) {

                    console.error(
                        'Failed to subscribe to remote user:',
                        error
                    );
                }
            }
        );


        this.client.on(
            'user-unpublished',
            (
                user,
                mediaType
            ) => {
            }
        );


        this.client.on(
            'user-left',
            (user) => {

            }
        );


        this.client.on(
            'connection-state-change',
            (
                curState,
                revState
            ) => {

            }
        );
    }

    async join(
        appId: string,
        channel: string,
        token: string
    ): Promise<string | number> {
        if (this.joinPromise) {

            return this.joinPromise;
        }


        const state =
            this.client.connectionState;


        if (
            state === 'CONNECTED' &&
            this.currentUid !== undefined
        ) {

            return this.currentUid;
        }


        if (
            state === 'CONNECTING' ||
            state === 'RECONNECTING'
        ) {

            throw new Error(
                `Agora client is already ${state.toLowerCase()}.`
            );
        }


        if (
            state === 'DISCONNECTING'
        ) {

            if (this.leavePromise) {

                await this.leavePromise;

            } else {

                throw new Error(
                    'Agora client is disconnecting.'
                );
            }
        }


        this.joinPromise =
            this.performJoin(
                appId,
                channel,
                token
            );


        try {

            return await this.joinPromise;

        } finally {

            this.joinPromise =
                undefined;
        }
    }


    private async performJoin(
        appId: string,
        channel: string,
        token: string
    ): Promise<string | number> {

        try {
            const uid =
                await this.client.join(
                    appId,
                    channel,
                    token,
                    null
                );


            this.currentUid =
                uid;

            return uid;

        } catch (error) {

            console.error(
                'Agora join failed:',
                error
            );


            this.currentUid =
                undefined;


            throw error;
        }
    }


    async createLocalTracks(): Promise<{
        audioTrack: ILocalAudioTrack;
        videoTrack: ILocalVideoTrack;
    }> {

        try {
            let cameraStream: MediaStream;


            try {

                cameraStream =
                    await navigator.mediaDevices.getUserMedia({
                        video: true
                    });


                cameraStream
                    .getTracks()
                    .forEach(track => track.stop());

            } catch (error) {

                console.error(
                    '❌ CAMERA ACCESS FAILED:',
                    error
                );

                throw error;
            }



            let microphoneStream: MediaStream;


            try {

                microphoneStream =
                    await navigator.mediaDevices.getUserMedia({
                        audio: true
                    });

                microphoneStream
                    .getTracks()
                    .forEach(track => track.stop());

            } catch (error) {

                console.error(
                    '❌ MICROPHONE ACCESS FAILED:',
                    error
                );

                throw error;
            }
            const devices =
                await AgoraRTC.getDevices();
            console.table(
                devices.map(device => ({
                    kind: device.kind,
                    label: device.label,
                    deviceId: device.deviceId
                }))
            );


            const cameras =
                devices.filter(
                    device =>
                        device.kind === 'videoinput'
                );


            const microphones =
                devices.filter(
                    device =>
                        device.kind === 'audioinput'
                );
            if (cameras.length === 0) {

                throw new Error(
                    'No camera device found.'
                );
            }


            if (microphones.length === 0) {

                throw new Error(
                    'No microphone device found.'
                );
            }

            const cameraId =
                cameras[0].deviceId;


            const microphoneId =
                microphones[0].deviceId;

            const audioTrack =
                await AgoraRTC.createMicrophoneAudioTrack({
                    microphoneId
                });

            const videoTrack =
                await AgoraRTC.createCameraVideoTrack({
                    cameraId
                });

            try {

                const mediaStreamTrack =
                    videoTrack.getMediaStreamTrack();
            } catch (trackError) {

                console.warn(
                    'Could not inspect underlying camera track:',
                    trackError
                );
            }


            this.localAudioTrack =
                audioTrack;


            this.localVideoTrack =
                videoTrack;

            return {
                audioTrack,
                videoTrack
            };


        } catch (error) {

            console.error(
                '❌ Failed to create camera/microphone tracks:',
                error
            );


            this.localAudioTrack?.stop();
            this.localAudioTrack?.close();


            this.localVideoTrack?.stop();
            this.localVideoTrack?.close();


            this.localAudioTrack =
                undefined;


            this.localVideoTrack =
                undefined;


            throw error;
        }
    }


    async publish(): Promise<void> {

        if (
            !this.localAudioTrack ||
            !this.localVideoTrack
        ) {

            throw new Error(
                'Local audio/video tracks are not created.'
            );
        }


        if (
            this.client.connectionState !==
            'CONNECTED'
        ) {

            throw new Error(
                'Agora client is not connected.'
            );
        }


        await this.client.publish([
            this.localAudioTrack,
            this.localVideoTrack
        ]);

    }



    onRemoteUser(
        callback: (
            user: IAgoraRTCRemoteUser,
            mediaType: 'audio' | 'video'
        ) => void
    ): void {

        this.remoteUserCallback =
            callback;
    }

    async setMicrophoneEnabled(
        enabled: boolean
    ): Promise<void> {

        if (!this.localAudioTrack) {

            console.warn(
                'Microphone track does not exist.'
            );

            return;
        }

        await this.localAudioTrack.setEnabled(
            enabled
        );
    }


    async setCameraEnabled(
        enabled: boolean
    ): Promise<void> {

        if (!this.localVideoTrack) {

            console.warn(
                'Camera track does not exist.'
            );

            return;
        }

        await this.localVideoTrack.setEnabled(
            enabled
        );
    }


    getLocalVideoTrack():
        ILocalVideoTrack | undefined {

        return this.localVideoTrack;
    }

    getLocalAudioTrack():
        ILocalAudioTrack | undefined {

        return this.localAudioTrack;
    }

    getClient(): IAgoraRTCClient {

        return this.client;
    }

    getConnectionState() {

        return this.client.connectionState;
    }

    async leave(): Promise<void> {

        if (this.leavePromise) {

            return this.leavePromise;
        }


        this.leavePromise =
            this.performLeave();


        try {

            await this.leavePromise;

        } finally {

            this.leavePromise =
                undefined;
        }
    }


    private async performLeave(): Promise<void> {

        try {

            this.localAudioTrack?.stop();
            this.localAudioTrack?.close();
            this.localVideoTrack?.stop();
            this.localVideoTrack?.close();
            this.localAudioTrack =
                undefined;


            this.localVideoTrack =
                undefined;


            const state =
                this.client.connectionState;


            if (
                state === 'CONNECTED' ||
                state === 'CONNECTING' ||
                state === 'RECONNECTING'
            ) {

                await this.client.leave();
            }


            this.currentUid =
                undefined;


            this.remoteUserCallback =
                undefined;


        } catch (error) {

            console.error(
                'Agora leave failed:',
                error
            );

            throw error;
        }
    }
}