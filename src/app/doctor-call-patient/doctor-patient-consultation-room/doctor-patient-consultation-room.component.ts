import {
  Component,
  OnInit,
  OnDestroy,
  OnChanges,
  SimpleChanges,
  ViewChild,
  ElementRef,
  Input,
  Output,
  EventEmitter,
  ChangeDetectorRef
} from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-doctor-patient-consultation-room',
  templateUrl: './doctor-patient-consultation-room.component.html',
  styleUrls: ['./doctor-patient-consultation-room.component.css']
})
export class DoctorPatientConsultationRoomComponent
  implements OnInit, OnChanges, OnDestroy {

  @ViewChild('localVideo') localVideo!: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') remoteVideo!: ElementRef<HTMLVideoElement>;

  @Input() appointment: any = null;
  @Input() callId = '';

  @Output() reschedule = new EventEmitter<void>();
  @Output() chatToggle = new EventEmitter<void>();


  callStatus = 'WAITING';
  isVideoCallStarted = false;
  isCallCompleted = false;
  isMicrophoneOn = true;
  isCameraOn = true;
  isOnHold = false;
  isPatientOnHold = false;
  isScreenSharing = false;
  isFullScreen = false;
  isRemoteVideoConnected = false;
  isLocalVideoConnected = false;
  connectionStatus: 'CONNECTED' | 'POOR' | 'RECONNECTING' = 'RECONNECTING';
  formattedCallDuration = '00:00';

  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private screenStream: MediaStream | null = null;
  private pendingIceCandidates: RTCIceCandidateInit[] = [];
  private remoteDescriptionSet = false;
  private offerCreated = false;
  private answerHandled = false;
  private callStartedAt = 0;
  private durationInterval: any;
  private unsubscribeStatus?: () => void;
  private unsubscribeAnswer?: () => void;
  private unsubscribePatientIce?: () => void;
  private unsubscribeHold?: () => void;
  consultationCall: any = null;

  rejectionReason = '';
  isPatientRejected = false;

  private unsubscribeCallDetails?: () => void;

  private readonly rtcConfig: RTCConfiguration = {
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
  };

  showCancelModal = false;
  cancelReason = '';
  cancellationReason = '';
  isCancelling = false;
  doctorRescheduleProposal: any = null;
  private unsubscribeDoctorReschedule?: () => void;

  // Patient Reschedule Request
  patientRescheduleRequest: any = null;
  private unsubscribePatientReschedule?: () => void;

  showPatientRescheduleConfirmation = false;


  constructor(private firebaseService: FirebaseService, private cdr: ChangeDetectorRef) { }

  ngOnInit(): void {
    this.consultationCall = {
      ...this.appointment,
      visitKey: this.visitKey,
      callId: this.callId,
      direction: 'DOCTOR_TO_PATIENT'
    };
    this.initializeCallListener();
  }

  private get visitKey(): string {
    return this.firebaseService.resolveVisitKey(this.appointment);
  }



  ngOnChanges(changes: SimpleChanges): void {
    if (changes['callId'] && !changes['callId'].firstChange) {
      this.cleanupCall();
      this.initializeCallListener();
    }
  }


//old
  // private initializeCallListener(): void {
  //   if (!this.callId) {
  //     console.warn('Doctor consultation: callId is missing.');
  //     return;
  //   }

  //   //old
  //   // this.unsubscribeStatus = this.firebaseService.listenForCallStatus(
  //   //   this.callId,
  //   //   status => {
  //   //     this.callStatus = status;
  //   //     this.cdr.detectChanges();

  //   //     if (status === 'ACCEPTED' && !this.offerCreated) {
  //   //       this.startDurationTimer();
  //   //       this.cdr.detectChanges();
  //   //       this.startDoctorCall().catch(error => {
  //   //         this.offerCreated = false;
  //   //         this.connectionStatus = 'RECONNECTING';
  //   //         console.error('Unable to start Doctor video call:', error);
  //   //       });
  //   //     } else if (status === 'REJECTED' || status === 'CANCELLED_BY_PATIENT' ||
  //   //       status === 'CANCELLED_BY_DOCTOR' || status === 'COMPLETED') {
  //   //       this.isCallCompleted = status === 'COMPLETED';
  //   //       this.stopMedia();
  //   //     }
  //   //   }
  //   // );

  //   //new 

  //   this.unsubscribeStatus = this.firebaseService.listenForCallStatus(
  //     this.callId,
  //     status => {
  //       this.callStatus = status;

  //       if (status === 'ACCEPTED') {

  //         this.startDurationTimer();
  //       } else if (
  //         ['REJECTED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_DOCTOR', 'COMPLETED'].includes(status)
  //       ) {
  //         this.isCallCompleted = status === 'COMPLETED';
  //         this.stopMedia();
  //       }

  //       this.cdr.detectChanges();
  //     }
  //   );


  //   this.unsubscribeCallDetails =
  //     this.firebaseService.listenForDoctorPatientCallDetails(
  //       this.callId,
  //       call => {

  //         if (
  //           call.direction === 'DOCTOR_TO_PATIENT' &&
  //           call.status === 'REJECTED' &&
  //           call.rejectedBy === 'PATIENT'
  //         ) {
  //           this.isPatientRejected = true;
  //           this.rejectionReason =
  //             call.rejectionReason || 'No reason provided';
  //         }

  //         // Doctor cancelled call
  //         if (
  //           call.direction === 'DOCTOR_TO_PATIENT' &&
  //           call.status === 'CANCELLED_BY_DOCTOR' &&
  //           call.cancelledBy === 'DOCTOR'
  //         ) {
  //           this.cancellationReason =
  //             call.cancellationReason || 'No reason provided';
  //         }

  //         this.cdr.detectChanges();
  //       }
  //     );

  //   this.unsubscribeHold = this.firebaseService.listenForConsultationHold(
  //     this.callId,
  //     hold => {
  //       this.isPatientOnHold = !!hold?.isOnHold && hold?.heldBy === 'PATIENT';
  //     }
  //   );


  //   // Listen for Doctor Reschedule Proposal

  //   //old
  //   // this.unsubscribeDoctorReschedule =
  //   //   this.firebaseService.listenForDoctorRescheduleResponses(proposal => {

  //   //     const currentAppointmentId =
  //   //       this.appointment?.PK_AppointmentId ||
  //   //       this.appointment?.appointmentId;

  //   //     if (
  //   //       String(proposal.appointmentId) === String(currentAppointmentId) &&
  //   //       proposal.requestedBy === 'DOCTOR'
  //   //     ) {
  //   //       if (
  //   //         !this.doctorRescheduleProposal ||
  //   //         Number(proposal.createdAt || 0) >=
  //   //         Number(this.doctorRescheduleProposal.createdAt || 0)
  //   //       ) {
  //   //         this.doctorRescheduleProposal = proposal;
  //   //         this.cdr.detectChanges();
  //   //       }
  //   //     }
  //   //   });;

  //   //new 

  //   // Reschedule listeners - visitKey based
  //   const visitKey = this.visitKey;

  //   if (visitKey) {
  //     this.unsubscribeDoctorReschedule?.();
  //     this.unsubscribeDoctorReschedule =
  //       this.firebaseService.listenForDoctorRescheduleProposalsByVisit(
  //         visitKey,
  //         proposal => {
  //           this.doctorRescheduleProposal = proposal;
  //           this.cdr.detectChanges();
  //         }
  //       );

  //     this.unsubscribePatientReschedule?.();
  //     this.unsubscribePatientReschedule =
  //       this.firebaseService.listenForPatientRescheduleRequests(
  //         visitKey,
  //         request => {
  //           this.patientRescheduleRequest = request;
  //           this.cdr.detectChanges();
  //         }
  //       );
  //   }



  //   // 

  //   // Listen for Patient Reschedule Request

  //   const currentAppointmentId = Number(
  //     this.appointment?.PK_AppointmentId ||
  //     this.appointment?.appointmentId
  //   );

  //   if (currentAppointmentId) {

  //     this.unsubscribePatientReschedule?.();

  //     this.unsubscribePatientReschedule =
  //       this.firebaseService.listenForPatientRescheduleRequests(
  //         currentAppointmentId,
  //         (request: any) => {

  //           if (request?.requestedBy === 'PATIENT') {
  //             this.patientRescheduleRequest = request;

  //             console.log('FULL PATIENT RESCHEDULE REQUEST:', request);
  //             console.log('CURRENT APPOINTMENT DATE:', request.currentAppointmentDate);
  //             console.log('CURRENT APPOINTMENT TIME:', request.currentAppointmentTime);

  //             this.cdr.detectChanges();
  //           }

  //         }
  //       );
  //   }
  // }


  //new 

    private initializeCallListener(): void {
    if (!this.callId) {
      console.warn('Doctor consultation: callId is missing.');
      return;
    }

    // 1. Call status
    this.unsubscribeStatus = this.firebaseService.listenForCallStatus(
      this.callId,
      status => {
        this.callStatus = status;

        if (status === 'ACCEPTED') {
          // Video + offer ellam <app-doctor-consultation-room> handle pannum
          this.startDurationTimer();
        } else if (
          ['REJECTED', 'CANCELLED_BY_PATIENT', 'CANCELLED_BY_DOCTOR', 'COMPLETED'].includes(status)
        ) {
          this.isCallCompleted = status === 'COMPLETED';
          this.stopMedia();
        }

        this.cdr.detectChanges();
      }
    );

    // 2. Call details (patient reject / doctor cancel reason)
    this.unsubscribeCallDetails =
      this.firebaseService.listenForDoctorPatientCallDetails(
        this.callId,
        call => {
          if (
            call.direction === 'DOCTOR_TO_PATIENT' &&
            call.status === 'REJECTED' &&
            call.rejectedBy === 'PATIENT'
          ) {
            this.isPatientRejected = true;
            this.rejectionReason = call.rejectionReason || 'No reason provided';
          }

          if (
            call.direction === 'DOCTOR_TO_PATIENT' &&
            call.status === 'CANCELLED_BY_DOCTOR' &&
            call.cancelledBy === 'DOCTOR'
          ) {
            this.cancellationReason = call.cancellationReason || 'No reason provided';
          }

          this.cdr.detectChanges();
        }
      );

    // 3. Hold
    this.unsubscribeHold = this.firebaseService.listenForConsultationHold(
      this.callId,
      hold => {
        this.isPatientOnHold = !!hold?.isOnHold && hold?.heldBy === 'PATIENT';
      }
    );

    // 4. Reschedule listeners - visitKey based
    const visitKey = this.visitKey;

    if (visitKey) {
      this.unsubscribeDoctorReschedule?.();
      this.unsubscribeDoctorReschedule =
        this.firebaseService.listenForDoctorRescheduleProposalsByVisit(
          visitKey,
          proposal => {
            this.doctorRescheduleProposal = proposal;
            this.cdr.detectChanges();
          }
        );

      this.unsubscribePatientReschedule?.();
      this.unsubscribePatientReschedule =
        this.firebaseService.listenForPatientRescheduleRequests(
          visitKey,
          request => {
            this.patientRescheduleRequest = request;
            this.cdr.detectChanges();
          }
        );
    }
  }




  private async startDoctorCall(): Promise<void> {
    if (this.offerCreated || !this.callId) return;
    this.offerCreated = true;

    this.localStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true
    });

    // if (this.localVideo?.nativeElement) {
    //   this.localVideo.nativeElement.srcObject = this.localStream;
    //   await this.localVideo.nativeElement.play().catch(() => undefined);
    // }

    const videoElement = this.localVideo?.nativeElement;

    if (!videoElement) {
      throw new Error('Doctor local video element not found');
    }

    videoElement.srcObject = this.localStream;
    videoElement.muted = true;
    videoElement.autoplay = true;
    videoElement.playsInline = true;

    this.isLocalVideoConnected = true;
    this.cdr.detectChanges();

    try {
      await videoElement.play();
    } catch (error) {
      console.warn('Doctor video playback warning:', error);
    }

    this.remoteStream = new MediaStream();
    this.peerConnection = new RTCPeerConnection(this.rtcConfig);

    this.localStream.getTracks().forEach(track => {
      this.peerConnection!.addTrack(track, this.localStream!);
    });

    this.peerConnection.ontrack = event => {
      const stream = event.streams?.[0];
      if (stream) {
        this.remoteStream = stream;
      } else {
        this.remoteStream!.addTrack(event.track);
      }
      if (this.remoteVideo?.nativeElement) {
        this.remoteVideo.nativeElement.srcObject = this.remoteStream;
        this.remoteVideo.nativeElement.play().catch(() => undefined);
      }
      this.isRemoteVideoConnected = true;
    };

    this.peerConnection.onicecandidate = event => {
      if (event.candidate && this.callId) {
        this.firebaseService.sendIceCandidate(
          this.callId,
          'doctor',
          event.candidate.toJSON()
        ).catch(error => console.error('Doctor ICE send failed:', error));
      }
    };

    this.peerConnection.onconnectionstatechange = () => {
      const state = this.peerConnection?.connectionState;
      if (state === 'connected') {
        this.connectionStatus = 'CONNECTED';
        this.isVideoCallStarted = true;
        this.startDurationTimer();
      } else if (state === 'disconnected' || state === 'failed') {
        this.connectionStatus = state === 'failed' ? 'RECONNECTING' : 'POOR';
      } else if (state === 'connecting') {
        this.connectionStatus = 'RECONNECTING';
      }
    };

    // Doctor receives Patient ICE candidates.
    this.unsubscribePatientIce = this.firebaseService.listenForIceCandidates(
      this.callId,
      'patient',
      candidate => this.addRemoteIceCandidate(candidate)
    );

    // Doctor receives the Patient's SDP Answer.
    this.unsubscribeAnswer = this.firebaseService.listenForAnswer(
      this.callId,
      answer => this.handlePatientAnswer(answer)
    );

    // Doctor initiates the offer in Doctor-to-Patient call flow.
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);
    await this.firebaseService.sendOffer(this.callId, offer);
  }

  private async handlePatientAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.peerConnection || this.answerHandled) return;
    this.answerHandled = true;

    try {
      await this.peerConnection.setRemoteDescription(new RTCSessionDescription(answer));
      this.remoteDescriptionSet = true;
      await this.processPendingIceCandidates();
    } catch (error) {
      this.answerHandled = false;
      console.error('Unable to apply Patient answer:', error);
    }
  }

  private async addRemoteIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.peerConnection) return;
    if (!this.remoteDescriptionSet) {
      this.pendingIceCandidates.push(candidate);
      return;
    }
    try {
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
    } catch (error) {
      console.error('Unable to add Patient ICE candidate:', error);
    }
  }

  private async processPendingIceCandidates(): Promise<void> {
    const candidates = [...this.pendingIceCandidates];
    this.pendingIceCandidates = [];
    for (const candidate of candidates) {
      await this.addRemoteIceCandidate(candidate);
    }
  }

  toggleMicrophone(): void {
    if (!this.localStream) return;
    this.isMicrophoneOn = !this.isMicrophoneOn;
    this.localStream.getAudioTracks().forEach(track => track.enabled = this.isMicrophoneOn);
  }

  toggleCamera(): void {
    if (!this.localStream) return;
    this.isCameraOn = !this.isCameraOn;
    this.localStream.getVideoTracks().forEach(track => track.enabled = this.isCameraOn);
  }

  async toggleHold(): Promise<void> {
    if (!this.callId || !this.localStream) return;
    this.isOnHold = !this.isOnHold;
    this.localStream.getTracks().forEach(track => track.enabled = !this.isOnHold);
    try {
      await this.firebaseService.updateConsultationHold(this.callId, this.isOnHold, 'DOCTOR');
    } catch (error) {
      console.error('Unable to update consultation hold:', error);
    }
  }

  async startScreenShare(): Promise<void> {
    if (!this.peerConnection || !this.localStream) return;
    try {
      this.screenStream = await (navigator.mediaDevices as any).getDisplayMedia({ video: true });
      if (!this.screenStream) {
        console.error('Screen stream is not available');
        return;
      }

      const screenTrack = this.screenStream.getVideoTracks()[0];

      if (!screenTrack) {
        console.error('Screen video track not found');
        return;
      }
      const videoSender = this.peerConnection.getSenders().find(sender => sender.track?.kind === 'video');
      if (videoSender && screenTrack) await videoSender.replaceTrack(screenTrack);
      this.isScreenSharing = true;
      screenTrack.onended = () => this.stopScreenShare();
    } catch (error) {
      console.error('Screen sharing was not started:', error);
    }
  }

  async stopScreenShare(): Promise<void> {
    if (!this.localStream || !this.peerConnection) return;
    const cameraTrack = this.localStream.getVideoTracks()[0];
    const videoSender = this.peerConnection.getSenders().find(sender => sender.track?.kind === 'video');
    if (videoSender && cameraTrack) await videoSender.replaceTrack(cameraTrack);
    this.screenStream?.getTracks().forEach(track => track.stop());
    this.screenStream = null;
    this.isScreenSharing = false;
  }

  async endCall(): Promise<void> {
    if (!this.callId) return;
    try {
      await this.firebaseService.updateCloseCallStatus(this.callId, 'COMPLETED');
    } catch (error) {
      console.error('Unable to complete consultation:', error);
    } finally {
      this.isCallCompleted = true;
      this.stopMedia();
    }
  }

  private startDurationTimer(): void {
    if (this.durationInterval) return;

    this.callStartedAt = Date.now();

    this.durationInterval = setInterval(() => {
      const seconds = Math.floor(
        (Date.now() - this.callStartedAt) / 1000
      );

      const minutesPart = Math.floor(seconds / 60)
        .toString()
        .padStart(2, '0');

      const secondsPart = (seconds % 60)
        .toString()
        .padStart(2, '0');

      this.formattedCallDuration =
        `${minutesPart}:${secondsPart}`;

      this.cdr.detectChanges();
    }, 1000);
  }

  openFullScreen(): void {
    this.isFullScreen = true;
  }

  closeFullScreen(): void {
    this.isFullScreen = false;
  }

  private stopMedia(): void {
    if (this.durationInterval) {
      clearInterval(this.durationInterval);
      this.durationInterval = null;
    }
    this.localStream?.getTracks().forEach(track => track.stop());
    this.remoteStream?.getTracks().forEach(track => track.stop());
    this.screenStream?.getTracks().forEach(track => track.stop());
    this.localStream = null;
    this.remoteStream = null;
    this.screenStream = null;
    this.peerConnection?.close();
    this.peerConnection = null;
    this.isVideoCallStarted = false;
    this.isRemoteVideoConnected = false;
    this.isLocalVideoConnected = false;
  }


  openCancelModal(): void {
    if (this.callStatus !== 'WAITING') return;

    this.cancelReason = '';
    this.showCancelModal = true;
  }

  closeCancelModal(): void {
    if (this.isCancelling) return;

    this.showCancelModal = false;
    this.cancelReason = '';
  }

  async confirmCancelCall(): Promise<void> {
    const reason = this.cancelReason.trim();

    if (!reason || !this.callId || this.isCancelling) {
      return;
    }

    this.isCancelling = true;

    try {
      await this.firebaseService.updateCloseCallStatus(
        this.callId,
        'CANCELLED_BY_DOCTOR',
        reason
      );

      this.cancellationReason = reason;
      this.showCancelModal = false;
      this.cancelReason = '';

      this.cdr.detectChanges();

      console.log('Doctor cancelled call:', reason);

    } catch (error) {
      console.error('Unable to cancel consultation:', error);
      alert('Unable to cancel the call. Please try again.');
    } finally {
      this.isCancelling = false;
    }
  }

  openPatientRescheduleConfirmation(): void {
    this.showPatientRescheduleConfirmation = true;
  }

  closePatientRescheduleConfirmation(): void {
    this.showPatientRescheduleConfirmation = false;
  }

  async onConfirmPatientReschedule(request: any): Promise<void> {
    try {
      if (!request?.requestId) {
        alert('Reschedule Request ID is missing');
        return;
      }

      await this.firebaseService.updatePatientRescheduleRequest(
        request.requestId,
        'ACCEPTED'
      );

      this.patientRescheduleRequest = {
        ...request,
        status: 'ACCEPTED'
      };

      this.showPatientRescheduleConfirmation = false;

      this.cdr.detectChanges();

      console.log('Patient Reschedule Confirmed');
      alert('Reschedule request confirmed successfully');

    } catch (error) {
      console.error('Error confirming reschedule:', error);
      alert('Unable to confirm reschedule request');
    }
  }


  async onRejectPatientReschedule(event: any): Promise<void> {
    try {
      const request = event?.request;
      const reason = event?.reason?.trim();

      if (!request?.requestId || !reason) {
        alert('Request ID and rejection reason are required');
        return;
      }

      await this.firebaseService.updatePatientRescheduleRequest(
        request.requestId,
        'REJECTED',
        reason
      );

      this.patientRescheduleRequest = {
        ...request,
        status: 'REJECTED',
        rejectionReason: reason
      };

      this.showPatientRescheduleConfirmation = false;

      this.cdr.detectChanges();

      console.log('Patient Reschedule Rejected');
      alert('Reschedule request rejected');

    } catch (error) {
      console.error('Error rejecting reschedule:', error);
      alert('Unable to reject reschedule request');
    }
  }

  private cleanupCall(): void {
    this.unsubscribeStatus?.();
    this.unsubscribeAnswer?.();
    this.unsubscribePatientIce?.();
    this.unsubscribeHold?.();
    this.unsubscribeCallDetails?.();

    this.unsubscribeStatus = undefined;
    this.unsubscribeAnswer = undefined;
    this.unsubscribePatientIce = undefined;
    this.unsubscribeHold = undefined;
    this.unsubscribeCallDetails = undefined;

    this.stopMedia();

    this.pendingIceCandidates = [];
    this.remoteDescriptionSet = false;
    this.offerCreated = false;
    this.answerHandled = false;

    this.isPatientRejected = false;
    this.rejectionReason = '';
    this.cancellationReason = '';

    this.showCancelModal = false;
    this.cancelReason = '';

    this.callStatus = 'WAITING';
    this.unsubscribeDoctorReschedule?.();
    this.unsubscribeDoctorReschedule = undefined;
    this.doctorRescheduleProposal = null;
    this.unsubscribePatientReschedule?.();
    this.unsubscribePatientReschedule = undefined;
    this.patientRescheduleRequest = null;
  }

  ngOnDestroy(): void {
    this.cleanupCall();
    this.unsubscribeCallDetails?.();
    this.unsubscribeCallDetails = undefined;
    this.isPatientRejected = false;
    this.rejectionReason = '';
  }
}
