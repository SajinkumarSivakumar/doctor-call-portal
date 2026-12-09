import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  OnChanges,
  ViewChild,
  Input,
  SimpleChanges,
  Output,
  EventEmitter,
  HostListener,
  NgZone
} from '@angular/core';

import { FirebaseService } from 'src/core/config/services/firebase.service';
import { DoctorListService } from 'src/app/services/doctor-list.service';
import { SmsService } from 'src/app/services/sms.service';
import { RTC_CONFIGURATION, MEDIA_CONSTRAINTS, applyVideoQuality, logAudioProcessing } from 'src/core/config/rtc.config';

@Component({
  selector: 'app-doctor-consultation-room',
  templateUrl: './doctor-consultation-room.component.html',
  styleUrls: ['./doctor-consultation-room.component.css']
})
export class DoctorConsultationRoomComponent implements OnInit, OnChanges, OnDestroy {

  @ViewChild('localVideo', { static: true })
  localVideo!: ElementRef<HTMLVideoElement>;

  @ViewChild('remoteVideo', { static: true })
  remoteVideo!: ElementRef<HTMLVideoElement>;

  @Input() call: any = null;
  @Input() callId = '';
  @Input() finalCallDuration = '00:00';

  @Output() backToIncoming = new EventEmitter<void>();

  localStream: MediaStream | null = null;
  private peerConnection: RTCPeerConnection | null = null;

  isCameraOn = true;
  isMicrophoneOn = true;
  isVideoCallStarted = false;
  private offerProcessed = false;
  isCallCompleted = false;
  showChat = false;
  unreadMessageCount = 0;
  private unsubscribeUnreadMessages?: () => void;
  isOnHold = false;
  holdInfo: any = null;
  private unsubscribeHoldStatus?: () => void;
  private unsubscribeOffer?: () => void;
  private unsubscribeAnswer?: () => void;
  private unsubscribePatientCandidates?: () => void;
  private unsubscribeCallStatus?: () => void;
  private readonly pendingIceCandidates: RTCIceCandidateInit[] = [];

  private pausedSenders = new Map<RTCRtpSender, MediaStreamTrack>();

  private readonly rtcConfiguration: RTCConfiguration = RTC_CONFIGURATION;
  private participantUnsubscribers: Array<() => void> = [];

  // Screen share
  isScreenSharing = false;
  private cameraVideoTrack: MediaStreamTrack | null = null;
  private screenStream: MediaStream | null = null;
  private videoSender: RTCRtpSender | null = null;

  // Recording
  private remoteStream: MediaStream | null = null;
  private mediaRecorder: any = null;
  private recordedChunks: Blob[] = [];
  isRecording = false;
  recordingDuration = 0;
  private recordingInterval: any;
  private recordingCanvas: HTMLCanvasElement | null = null;
  private canvasContext: CanvasRenderingContext2D | null = null;
  private animationFrameId: number | null = null;
  private audioContext: AudioContext | null = null;
  private audioDestination: MediaStreamAudioDestinationNode | null = null;
  private activeRecordingStream: MediaStream | null = null;

  // Call duration
  callDurationSeconds = 0;
  private callDurationInterval: any = null;
  private callStartTime: number | null = null;

  // Connection status
  connectionStatus: 'CONNECTED' | 'POOR' | 'RECONNECTING' = 'RECONNECTING';
  private connectionQualityInterval: any = null;

  // Patient video actually playing (controls tile overlay)
  patientVideoReady = false;

  // Full screen
  isFullScreen = false;

  // Add doctor
  showAddDoctorPopup = false;
  doctors: any[] = [];
  isLoadingDoctors = false;
  doctorListError = '';
  invitedDoctorIds: string[] = [];

  // Multiple doctors
  private doctorParticipantId = '';
  private unsubscribeParticipants?: () => void;
  private participantPeerConnections = new Map<string, RTCPeerConnection>();
  private remoteParticipantStreams = new Map<string, MediaStream>();
  remoteDoctors: any[] = [];
  private knownParticipants = new Set<string>();
  private pendingParticipantIceCandidates = new Map<string, RTCIceCandidateInit[]>();

  // Left doctors
  leftDoctors: any[] = [];

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly doctorService: DoctorListService,
    private readonly smsService: SmsService,
    private readonly ngZone: NgZone
  ) { }

  ngOnInit(): void { }

  get isInvitedDoctor(): boolean {
    return !!this.call?.isInvitedDoctor;
  }

  isDoctorInvited(doctorId: any): boolean {
    return this.invitedDoctorIds.includes(String(doctorId));
  }

  // =====================================
  // FULL SCREEN
  // =====================================

  openFullScreen(): void {
    this.isFullScreen = true;
  }

  closeFullScreen(): void {
    this.isFullScreen = false;
  }

  @HostListener('document:keydown.escape')
  onEscapeKey(): void {
    if (this.isFullScreen) {
      this.closeFullScreen();
    }
  }

  @HostListener('window:offline')
  onBrowserOffline(): void {
    this.connectionStatus = 'RECONNECTING';
  }

  @HostListener('window:online')
  onBrowserOnline(): void {
    // Connected will be shown once WebRTC confirms the connection
    this.connectionStatus = 'RECONNECTING';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['callId'] && this.callId) {
      this.unsubscribeCallStatus?.();
      this.stopVideoCall();
      this.offerProcessed = false;
      this.isCallCompleted = false;

      this.listenForCallStatus();
      this.initializeDoctorCall();

      this.unsubscribeHoldStatus?.();
      this.unsubscribeHoldStatus =
        this.firebaseService.listenForConsultationHold(
          this.callId,
          (hold: any) => this.ngZone.run(() => {
            this.isOnHold = !!hold?.isOnHold;
            this.holdInfo = hold;
          })
        );
    }
  }

  // =====================================
  // CALL DURATION
  // =====================================

  get formattedCallDuration(): string {
    const hours = Math.floor(this.callDurationSeconds / 3600);
    const minutes = Math.floor((this.callDurationSeconds % 3600) / 60);
    const seconds = this.callDurationSeconds % 60;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  // =====================================
  // UNREAD MESSAGES
  // =====================================

  private listenForUnreadMessages(): void {
    const visitKey = this.firebaseService.resolveVisitKey(this.call);

    if (!visitKey) {
      return;
    }

    this.unsubscribeUnreadMessages?.();
    this.unsubscribeUnreadMessages =
      this.firebaseService.listenForUnreadPatientMessages(visitKey, (count: number) => {
        this.ngZone.run(() => this.unreadMessageCount = count);
      });
  }

  // =====================================
  // HOLD
  // =====================================

  async toggleHold(): Promise<void> {
    if (!this.callId || !this.isVideoCallStarted || !this.peerConnection) {
      return;
    }

    const nextHoldStatus = !this.isOnHold;

    try {
      if (nextHoldStatus) {
        for (const sender of this.peerConnection.getSenders()) {
          if (sender.track && !this.pausedSenders.has(sender)) {
            this.pausedSenders.set(sender, sender.track);
            await sender.replaceTrack(null);
          }
        }
      } else {
        for (const [sender, track] of this.pausedSenders) {
          await sender.replaceTrack(track);
        }
        this.pausedSenders.clear();
      }

      await this.firebaseService.updateConsultationHold(this.callId, nextHoldStatus, 'DOCTOR');
      this.isOnHold = nextHoldStatus;

    } catch (error) {
      console.error('Hold error:', error);
    }
  }

  // =====================================
  // PATIENT VIDEO STATE
  // =====================================

  onPatientVideoPlaying(): void {
    this.ngZone.run(() => {
      this.patientVideoReady = true;

      if (this.connectionStatus === 'RECONNECTING') {
        this.connectionStatus = 'CONNECTED';
      }
    });
  }

  onPatientVideoEmptied(): void {
    this.ngZone.run(() => this.patientVideoReady = false);
  }

  /** Main doctor -> direct patient connection. Invited doctor -> patient_ participant connection. */
  private getActivePatientConnection(): RTCPeerConnection | null {
    if (this.peerConnection) {
      return this.peerConnection;
    }

    for (const [id, pc] of this.participantPeerConnections) {
      if (id.startsWith('patient_')) {
        return pc;
      }
    }

    return null;
  }

  // =====================================
  // INITIALIZE DOCTOR WEBRTC
  // =====================================

  private async initializeDoctorCall(): Promise<void> {
    try {
      const firebaseCall = await this.firebaseService.getConsultationCall(this.callId);

      if (firebaseCall) {
        this.call = { ...this.call, ...firebaseCall };
      }

      this.listenForUnreadMessages();

      // 1. Doctor camera + microphone
      this.localStream = await navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS);
      logAudioProcessing(this.localStream, 'Doctor');

      const localVideoEl = this.localVideo.nativeElement;
      localVideoEl.muted = true;
      localVideoEl.volume = 0;
      localVideoEl.srcObject = this.localStream;
      await localVideoEl.play().catch(() => { });

      // Register this doctor as participant
      const doctorId = this.isInvitedDoctor
        ? String(this.call?.invitedDoctorId || '')
        : String(this.call?.doctorId || '');

      if (!doctorId) {
        throw new Error('Doctor ID is missing');
      }

      this.doctorParticipantId = `doctor_${doctorId}`;

      const doctorName = this.isInvitedDoctor
        ? this.call?.invitedDoctorName
        : this.call?.doctorName;

      await this.firebaseService.registerCallParticipant(
        this.callId,
        this.doctorParticipantId,
        doctorName || 'Doctor',
        'DOCTOR'
      );

      // Listen for participants
      this.unsubscribeParticipants =
        this.firebaseService.listenForCallParticipants(
          this.callId,
          (participants: any[]) => this.ngZone.run(() => this.onParticipantsChanged(participants))
        );

      // Main doctor: direct patient connection
      if (!this.isInvitedDoctor) {
        await this.setupMainDoctorPatientConnection();
      }

      // Both main & invited doctor
      this.monitorConnectionQuality();

    } catch (error) {
      console.error('Doctor WebRTC initialization failed:', error);
      this.stopVideoCall();
    }
  }

  private onParticipantsChanged(participants: any[]): void {
    // Doctors who left
    const leftParticipants = participants.filter(
      p =>
        p.role === 'DOCTOR' &&
        p.status === 'LEFT' &&
        p.participantId !== this.doctorParticipantId
    );

    this.leftDoctors = leftParticipants;

    leftParticipants.forEach(participant => {
      const remoteId = participant.participantId;
      const pc = this.participantPeerConnections.get(remoteId);

      if (pc) {
        pc.close();
        this.participantPeerConnections.delete(remoteId);
      }

      this.remoteParticipantStreams.delete(remoteId);
      this.remoteDoctors = this.remoteDoctors.filter(d => d.participantId !== remoteId);
      this.knownParticipants.delete(remoteId);
    });

    // Connect JOINED participants
    const otherParticipants = participants.filter(
      p => p.participantId !== this.doctorParticipantId && p.status === 'JOINED'
    );

    otherParticipants.forEach(participant => {
      const shouldConnect =
        participant.role === 'DOCTOR' ||
        (this.isInvitedDoctor && participant.role === 'PATIENT');

      if (shouldConnect && !this.knownParticipants.has(participant.participantId)) {
        this.knownParticipants.add(participant.participantId);
        this.connectToDoctorParticipant(participant);
      }
    });
  }

  private async setupMainDoctorPatientConnection(): Promise<void> {
    const pc = new RTCPeerConnection(this.rtcConfiguration);
    this.peerConnection = pc;

    pc.onconnectionstatechange = () => this.ngZone.run(() => {
      if (this.peerConnection !== pc) {
        return;
      }

      switch (pc.connectionState) {
        case 'connected':
          this.connectionStatus = 'CONNECTED';
          applyVideoQuality(pc);
          break;
        case 'connecting':
        case 'disconnected':
        case 'failed':
        case 'closed':
          this.connectionStatus = 'RECONNECTING';
          break;
      }
    });

    pc.oniceconnectionstatechange = () => this.ngZone.run(() => {
      if (this.peerConnection !== pc) {
        return;
      }

      const state = pc.iceConnectionState;

      if (state === 'connected' || state === 'completed') {
        this.connectionStatus = 'CONNECTED';
      } else if (state === 'checking' || state === 'disconnected' || state === 'failed') {
        this.connectionStatus = 'RECONNECTING';
      }
    });

    // Doctor tracks
    this.localStream!.getTracks().forEach(track => {
      const sender = pc.addTrack(track, this.localStream as MediaStream);

      if (track.kind === 'video') {
        this.cameraVideoTrack = track;
        this.videoSender = sender;
      }
    });

    // Patient media
    pc.ontrack = (event: RTCTrackEvent) => this.ngZone.run(async () => {
      const stream = event.streams[0];

      if (!stream) {
        console.error('Patient stream not received');
        return;
      }

      this.remoteStream = stream;
      this.remoteParticipantStreams.set(
        `patient_${this.call?.RegID || this.call?.patientId}`,
        stream
      );

      const videoElement = this.remoteVideo.nativeElement;
      videoElement.srcObject = stream;

      try {
        await videoElement.play();
      } catch (error) {
        console.error('Patient video playback error:', error);
      }
    });

    // Doctor ICE
    pc.onicecandidate = event => {
      if (event.candidate) {
        this.firebaseService
          .sendIceCandidate(this.callId, 'doctor', event.candidate.toJSON())
          .catch(() => { });
      }
    };

    // Patient ICE
    this.unsubscribePatientCandidates =
      this.firebaseService.listenForIceCandidates(
        this.callId,
        'patient',
        async candidate => {
          await this.addRemoteIceCandidate(candidate);
        }
      );

    // Direction-based signaling
    const direction = this.call?.direction || 'PATIENT_TO_DOCTOR';

    if (direction === 'PATIENT_TO_DOCTOR') {

      this.unsubscribeOffer =
        this.firebaseService.listenForOffer(
          this.callId,
          async offer => {
            await this.handlePatientOffer(offer);
          }
        );

    } else if (direction === 'DOCTOR_TO_PATIENT') {

      this.unsubscribeAnswer =
        this.firebaseService.listenForAnswer(
          this.callId,
          async answer => {
            try {
              if (!this.peerConnection || this.peerConnection.signalingState !== 'have-local-offer') {
                return;
              }

              await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
              await this.processPendingIceCandidates();

              this.ngZone.run(() => {
                this.isVideoCallStarted = true;
                this.startCallDuration();
              });

            } catch (error) {
              console.error('Patient Answer handling failed:', error);
            }
          }
        );

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await this.firebaseService.sendOffer(this.callId, offer);
    }
  }

  // =====================================
  // MULTIPLE DOCTORS: PEER CONNECTION
  // =====================================

  private async createParticipantPeerConnection(
    remoteParticipantId: string,
    remoteParticipantName: string
  ): Promise<RTCPeerConnection> {

    const pc = new RTCPeerConnection(this.rtcConfiguration);
    const isPatient = remoteParticipantId.startsWith('patient_');

    this.localStream?.getTracks().forEach(track => {
      pc.addTrack(track, this.localStream!);
    });

    // Invited doctor <-> patient connection state
    pc.onconnectionstatechange = () => this.ngZone.run(() => {
      if (!isPatient) {
        return;
      }

      switch (pc.connectionState) {
        case 'connected':
          this.connectionStatus = 'CONNECTED';
          this.isVideoCallStarted = true;
          this.startCallDuration();
          applyVideoQuality(pc);
          break;
        case 'connecting':
        case 'disconnected':
        case 'failed':
        case 'closed':
          this.connectionStatus = 'RECONNECTING';
          break;
      }
    });

    pc.ontrack = (event: RTCTrackEvent) => this.ngZone.run(async () => {
      const stream = event.streams[0];

      if (!stream) {
        return;
      }

      this.remoteParticipantStreams.set(remoteParticipantId, stream);

      // Invited doctor receives patient video
      if (isPatient) {
        this.remoteStream = stream;
        this.remoteVideo.nativeElement.srcObject = stream;

        try {
          await this.remoteVideo.nativeElement.play();
        } catch (error) {
          console.error('Patient video play error:', error);
        }
        return;
      }

      // Another doctor's video
      const existingDoctor = this.remoteDoctors.find(d => d.participantId === remoteParticipantId);

      if (existingDoctor) {
        existingDoctor.stream = stream;
      } else {
        this.remoteDoctors = [
          ...this.remoteDoctors,
          { participantId: remoteParticipantId, name: remoteParticipantName, stream }
        ];
      }
    });

    this.participantPeerConnections.set(remoteParticipantId, pc);
    return pc;
  }

  private async connectToDoctorParticipant(participant: any): Promise<void> {
    try {
      const remoteId = String(participant.participantId);

      if (this.participantPeerConnections.has(remoteId)) {
        return;
      }

      const pc = await this.createParticipantPeerConnection(
        remoteId,
        participant.participantName || 'Invited Doctor'
      );

      const isOfferer = this.doctorParticipantId < remoteId;

      pc.onicecandidate = event => {
        if (event.candidate) {
          this.firebaseService.sendParticipantIceCandidate(
            this.callId,
            this.doctorParticipantId,
            remoteId,
            event.candidate.toJSON()
          ).catch(error => console.error('Send ICE error:', error));
        }
      };

      this.participantUnsubscribers.push(
        this.firebaseService.listenForParticipantIceCandidates(
          this.callId,
          remoteId,
          this.doctorParticipantId,
          async candidate => {
            try {
              if (!pc.remoteDescription) {
                const pending = this.pendingParticipantIceCandidates.get(remoteId) || [];
                pending.push(candidate);
                this.pendingParticipantIceCandidates.set(remoteId, pending);
                return;
              }

              await pc.addIceCandidate(new RTCIceCandidate(candidate));
            } catch (error) {
              console.error('Add participant ICE error:', error);
            }
          }
        )
      );

      if (isOfferer) {

        this.participantUnsubscribers.push(
          this.firebaseService.listenForParticipantAnswer(
            this.callId,
            remoteId,
            this.doctorParticipantId,
            async answer => {
              try {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(new RTCSessionDescription(answer));
                  await this.processParticipantPendingIce(remoteId, pc);
                }
              } catch (error) {
                console.error('Set remote Answer error:', error);
              }
            }
          )
        );

        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await this.firebaseService.sendParticipantOffer(
          this.callId,
          this.doctorParticipantId,
          remoteId,
          offer
        );

      } else {

        this.participantUnsubscribers.push(
          this.firebaseService.listenForParticipantOffer(
            this.callId,
            remoteId,
            this.doctorParticipantId,
            async offer => {
              try {
                if (pc.signalingState !== 'stable') {
                  return;
                }

                await pc.setRemoteDescription(new RTCSessionDescription(offer));
                await this.processParticipantPendingIce(remoteId, pc);

                const answer = await pc.createAnswer();
                await pc.setLocalDescription(answer);

                await this.firebaseService.sendParticipantAnswer(
                  this.callId,
                  this.doctorParticipantId,
                  remoteId,
                  answer
                );

              } catch (error) {
                console.error('Handle participant Offer error:', error);
              }
            }
          )
        );
      }

    } catch (error) {
      console.error('Doctor participant connection error:', error);
    }
  }

  private async processParticipantPendingIce(remoteId: string, pc: RTCPeerConnection): Promise<void> {
    const pending = this.pendingParticipantIceCandidates.get(remoteId) || [];

    for (const candidate of pending) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) {
        console.error('Pending ICE error:', error);
      }
    }

    this.pendingParticipantIceCandidates.delete(remoteId);
  }

  // =====================================
  // CONNECTION QUALITY (main + invited)
  // =====================================

  private monitorConnectionQuality(): void {
    if (this.connectionQualityInterval) {
      clearInterval(this.connectionQualityInterval);
    }

    this.connectionQualityInterval = setInterval(async () => {

      if (!navigator.onLine) {
        this.connectionStatus = 'RECONNECTING';
        return;
      }

      const pc = this.getActivePatientConnection();

      if (!pc || pc.connectionState !== 'connected') {
        this.connectionStatus = 'RECONNECTING';
        return;
      }

      try {
        const stats = await pc.getStats();
        let roundTripTime = 0;

        stats.forEach((report: any) => {
          if (
            report.type === 'candidate-pair' &&
            report.state === 'succeeded' &&
            (report.selected || report.nominated) &&
            report.currentRoundTripTime !== undefined
          ) {
            roundTripTime = report.currentRoundTripTime;
          }
        });

        this.ngZone.run(() => {
          if (roundTripTime > 0.5) {
            this.connectionStatus = 'POOR';
          } else {
            this.connectionStatus = 'CONNECTED';
          }
        });

      } catch (error) {
        this.connectionStatus = 'RECONNECTING';
      }

    }, 3000);
  }

  // =====================================
  // RECEIVE PATIENT OFFER (main doctor)
  // =====================================

  private async handlePatientOffer(offer: RTCSessionDescriptionInit): Promise<void> {
    try {
      if (!this.peerConnection || this.offerProcessed) {
        return;
      }

      this.offerProcessed = true;

      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(offer));
      await this.processPendingIceCandidates();

      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);

      await this.firebaseService.sendAnswer(this.callId, answer);

      this.ngZone.run(() => {
        this.isVideoCallStarted = true;
        this.startCallDuration();
      });

    } catch (error) {
      this.offerProcessed = false;
    }
  }

  // =====================================
  // ICE CANDIDATES (main doctor)
  // =====================================

  private async addRemoteIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.peerConnection) {
      return;
    }

    if (!this.peerConnection.remoteDescription) {
      this.pendingIceCandidates.push(candidate);
      return;
    }

    try {
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) { }
  }

  private async processPendingIceCandidates(): Promise<void> {
    while (this.pendingIceCandidates.length > 0) {
      const candidate = this.pendingIceCandidates.shift();

      if (!candidate || !this.peerConnection) {
        continue;
      }

      try {
        await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (error) { }
    }
  }

  // =====================================
  // CAMERA / MIC
  // =====================================

  toggleCamera(): void {
    const videoTrack = this.localStream?.getVideoTracks()[0];

    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      this.isCameraOn = videoTrack.enabled;
    }
  }

  toggleMicrophone(): void {
    const audioTrack = this.localStream?.getAudioTracks()[0];

    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      this.isMicrophoneOn = audioTrack.enabled;
    }
  }

  // =====================================
  // STOP
  // =====================================

  stopVideoCall(): void {
    this.unsubscribeOffer?.();
    this.unsubscribeAnswer?.();
    this.unsubscribePatientCandidates?.();

    this.screenStream?.getTracks().forEach(track => track.stop());
    this.screenStream = null;
    this.isScreenSharing = false;
    this.cameraVideoTrack = null;
    this.videoSender = null;

    this.localStream?.getTracks().forEach(track => track.stop());
    this.localStream = null;

    if (this.connectionQualityInterval) {
      clearInterval(this.connectionQualityInterval);
      this.connectionQualityInterval = null;
    }

    this.peerConnection?.close();
    this.peerConnection = null;

    this.pendingIceCandidates.length = 0;
    this.offerProcessed = false;

    if (this.localVideo?.nativeElement) {
      this.localVideo.nativeElement.srcObject = null;
    }

    if (this.remoteVideo?.nativeElement) {
      this.remoteVideo.nativeElement.srcObject = null;
    }

    this.isVideoCallStarted = false;
    this.patientVideoReady = false;
    this.connectionStatus = 'RECONNECTING';

    this.participantUnsubscribers.forEach(unsub => unsub());
    this.participantUnsubscribers = [];
    this.unsubscribeParticipants?.();
    this.unsubscribeParticipants = undefined;
    this.participantPeerConnections.forEach(pc => pc.close());
    this.participantPeerConnections.clear();
    this.remoteParticipantStreams.clear();
    this.knownParticipants.clear();
    this.remoteDoctors = [];
  }

  private listenForCallStatus(): void {
    this.unsubscribeCallStatus =
      this.firebaseService.listenForCallStatus(
        this.callId,
        (status: string) => this.ngZone.run(() => {
          if (status === 'COMPLETED' && !this.isCallCompleted) {
            this.isCallCompleted = true;
            this.stopCallDuration();
            this.stopVideoCall();
          }
        })
      );
  }

  async endCall(): Promise<void> {
    const confirmed = window.confirm('Are you sure you want to end this consultation?');

    if (!confirmed) {
      return;
    }

    try {
      // Invited doctor: leave only own connection
      if (this.isInvitedDoctor) {
        await this.firebaseService.leaveCallParticipant(this.callId, this.doctorParticipantId);

        this.stopCallDuration();
        this.stopVideoCall();
        this.backToIncoming.emit();
        return;
      }

      await this.firebaseService.updateCallStatus(this.callId, 'COMPLETED');
      await this.firebaseService.clearCallSignals(this.callId);

      this.isCallCompleted = true;
      this.stopCallDuration();
      this.stopVideoCall();

    } catch (error) {
      console.error('End Call Error:', error);
    }
  }

  private startCallDuration(): void {
    if (this.callDurationInterval) {
      return;
    }

    this.callStartTime = Date.now();
    this.callDurationSeconds = 0;

    this.callDurationInterval = setInterval(() => {
      if (this.callStartTime) {
        this.callDurationSeconds = Math.floor((Date.now() - this.callStartTime) / 1000);
      }
    }, 1000);
  }

  private stopCallDuration(): void {
    if (this.callDurationInterval) {
      clearInterval(this.callDurationInterval);
      this.callDurationInterval = null;
    }
  }

  // =====================================
  // SCREEN SHARE (main doctor)
  // =====================================

  async startScreenShare(): Promise<void> {
    try {
      if (!this.peerConnection || !this.videoSender) {
        return;
      }

      const mediaDevices = navigator.mediaDevices as any;
      this.screenStream = await mediaDevices.getDisplayMedia({ video: true, audio: false });

      const screenTrack = this.screenStream!.getVideoTracks()[0];

      if (!screenTrack) {
        throw new Error('Screen track not found');
      }

      await this.videoSender.replaceTrack(screenTrack);
      this.isScreenSharing = true;

      screenTrack.onended = () => this.ngZone.run(() => this.stopScreenShare());

    } catch (error) { }
  }

  async stopScreenShare(): Promise<void> {
    try {
      if (this.cameraVideoTrack && this.videoSender) {
        await this.videoSender.replaceTrack(this.cameraVideoTrack);
      }

      this.screenStream?.getTracks().forEach(track => track.stop());
      this.screenStream = null;
      this.isScreenSharing = false;

    } catch (error) { }
  }

  // =====================================
  // RECORDING
  // =====================================

  private createRecordingStream(): MediaStream {
    const doctorVideo = this.localVideo.nativeElement;
    const patientVideo = this.remoteVideo.nativeElement;

    if (!this.localStream || !this.remoteStream) {
      throw new Error('Doctor or Patient stream is not available');
    }

    this.recordingCanvas = document.createElement('canvas');
    this.recordingCanvas.width = 1280;
    this.recordingCanvas.height = 480;

    this.canvasContext = this.recordingCanvas.getContext('2d');

    if (!this.canvasContext) {
      throw new Error('Canvas context not available');
    }

    const drawVideos = () => {
      if (!this.canvasContext || !this.recordingCanvas) {
        return;
      }

      this.canvasContext.drawImage(doctorVideo, 0, 0, 640, 480);
      this.canvasContext.drawImage(patientVideo, 640, 0, 640, 480);

      this.animationFrameId = requestAnimationFrame(drawVideos);
    };

    drawVideos();

    const canvasStream = (this.recordingCanvas as any).captureStream(25) as MediaStream;

    this.audioContext = new AudioContext();
    this.audioDestination = this.audioContext.createMediaStreamDestination();

    const doctorAudio = this.localStream.getAudioTracks();

    if (doctorAudio.length > 0) {
      const doctorSource = this.audioContext.createMediaStreamSource(new MediaStream(doctorAudio));
      doctorSource.connect(this.audioDestination);
    }

    const patientAudio = this.remoteStream.getAudioTracks();

    if (patientAudio.length > 0) {
      const patientSource = this.audioContext.createMediaStreamSource(new MediaStream(patientAudio));
      patientSource.connect(this.audioDestination);
    }

    this.audioContext.resume().catch(() => { });

    return new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...this.audioDestination.stream.getAudioTracks()
    ]);
  }

  async startRecording(): Promise<void> {
    try {
      if (!this.isVideoCallStarted || this.isRecording) {
        return;
      }

      const recordingStream = this.createRecordingStream();
      this.activeRecordingStream = recordingStream;

      if (this.audioContext?.state === 'suspended') {
        await this.audioContext.resume();
      }

      const MediaRecorderClass = (window as any).MediaRecorder;

      if (!MediaRecorderClass) {
        throw new Error('MediaRecorder is not supported');
      }

      this.mediaRecorder = new MediaRecorderClass(recordingStream, { mimeType: 'video/webm' });
      this.recordedChunks = [];

      this.mediaRecorder.ondataavailable = (event: any) => {
        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }
      };

      this.mediaRecorder.start(1000);

      this.isRecording = true;
      this.recordingDuration = 0;

      this.recordingInterval = setInterval(() => {
        this.recordingDuration++;
      }, 1000);

    } catch (error) {
      console.error('Recording error:', error);
    }
  }

  stopRecording(): void {
    if (!this.mediaRecorder || !this.isRecording) {
      return;
    }

    this.mediaRecorder.onstop = () => this.ngZone.run(() => {
      const recordingBlob = new Blob(this.recordedChunks, { type: 'video/webm' });
      const recordingUrl = URL.createObjectURL(recordingBlob);

      const downloadLink = document.createElement('a');
      downloadLink.href = recordingUrl;
      downloadLink.download = `consultation-${this.callId}.webm`;

      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      if (this.animationFrameId !== null) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }

      this.activeRecordingStream?.getTracks().forEach(track => track.stop());
      this.activeRecordingStream = null;

      if (this.audioContext) {
        this.audioContext.close();
        this.audioContext = null;
        this.audioDestination = null;
      }

      this.recordedChunks = [];
      this.isRecording = false;
      this.mediaRecorder = null;

      setTimeout(() => URL.revokeObjectURL(recordingUrl), 1000);
      alert('Recording Stopped Successfully');
    });

    this.mediaRecorder.stop();

    clearInterval(this.recordingInterval);
    this.recordingInterval = null;
  }

  // =====================================
  // CHAT
  // =====================================

  toggleChat(): void {
    this.showChat = !this.showChat;
  }

  closeChat(): void {
    this.showChat = false;
  }

  goBackToIncoming(): void {
    this.backToIncoming.emit();
  }

  // =====================================
  // ADD DOCTOR (main doctor)
  // =====================================

  openAddDoctor(): void {
    this.showAddDoctorPopup = true;
    this.isLoadingDoctors = true;
    this.doctorListError = '';
    this.doctors = [];

    this.doctorService.getDoctors().subscribe({
      next: (response: any[]) => {
        this.doctors = response;
        this.isLoadingDoctors = false;
      },
      error: () => {
        this.doctorListError = 'Unable to load doctors. Please try again.';
        this.isLoadingDoctors = false;
      }
    });
  }

  async selectDoctor(doctor: any): Promise<void> {
    try {
      const callId = this.callId;
      const invitedByDoctorId = String(this.call?.doctorId || '');
      const invitedByDoctorName = this.call?.doctorName || 'Doctor';

      if (!callId || !invitedByDoctorId) {
        alert('Consultation or Doctor details missing');
        return;
      }

      await this.firebaseService.sendDoctorInvitation(callId, doctor, invitedByDoctorId, invitedByDoctorName);

      this.invitedDoctorIds.push(String(doctor.PK_UserId));
      alert(`${doctor.DoctorName} invitation sent successfully!`);

    } catch (error) {
      alert('Unable to send doctor invitation');
    }
  }

  closeAddDoctor(): void {
    this.showAddDoctorPopup = false;
  }

  ngOnDestroy(): void {
    this.stopCallDuration();
    this.stopVideoCall();
    this.unsubscribeHoldStatus?.();
    this.unsubscribeHoldStatus = undefined;
    this.unsubscribeUnreadMessages?.();
    this.unsubscribeCallStatus?.();
    this.unsubscribeCallStatus = undefined;
  }
}