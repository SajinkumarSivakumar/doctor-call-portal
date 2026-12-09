import {
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
  Input,
  SimpleChanges,
  Output,
  EventEmitter,
  HostListener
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
export class DoctorConsultationRoomComponent implements OnInit, OnDestroy {

  @ViewChild('localVideo', { static: true })
  localVideo!: ElementRef<HTMLVideoElement>;

  @ViewChild('remoteVideo', { static: true })
  remoteVideo!: ElementRef<HTMLVideoElement>;

  @Input() call: any = null;
  @Input() callId = '';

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


  private pausedSenders = new Map<
    RTCRtpSender,
    MediaStreamTrack
  >();

  // private readonly rtcConfiguration: RTCConfiguration = {
  //   iceServers: [
  //     {
  //       urls: 'stun:stun.l.google.com:19302'
  //     }
  //   ]
  // };

  private readonly rtcConfiguration: RTCConfiguration = RTC_CONFIGURATION;
  private participantUnsubscribers: Array<() => void> = [];

  // screenShare Implement Variable 

  isScreenSharing = false;

  private cameraVideoTrack: MediaStreamTrack | null = null;
  private screenStream: MediaStream | null = null;
  private videoSender: RTCRtpSender | null = null;


  // Records Options Variable 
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


  // Call Duration Variables
  callDurationSeconds = 0;
  private callDurationInterval: any = null;
  private callStartTime: number | null = null;

  //Internet Connection Status
  connectionStatus: 'CONNECTED' | 'POOR' | 'RECONNECTING' = 'RECONNECTING';
  private connectionQualityInterval: any = null;


  //full popup
  isFullScreen = false;

  showAddDoctorPopup = false;
  doctors: any[] = [];
  isLoadingDoctors = false;
  doctorListError = '';
  invitedDoctorIds: string[] = [];

  // multipe Doctor Invite variables
  private doctorParticipantId = '';
  private unsubscribeParticipants?: () => void;
  private participantPeerConnections = new Map<string, RTCPeerConnection>();
  private remoteParticipantStreams = new Map<string, MediaStream>();
  remoteDoctors: any[] = [];
  private knownParticipants = new Set<string>();
  private pendingParticipantIceCandidates =
    new Map<string, RTCIceCandidateInit[]>();

  // left particular doctor 
  leftDoctors: any[] = [];
  @Input() finalCallDuration = '00:00';

  constructor(
    private readonly firebaseService: FirebaseService,
    private readonly doctorService: DoctorListService,
    private readonly smsService: SmsService
  ) { }

  ngOnInit(): void {

  }

  isDoctorInvited(doctorId: any): boolean {
    return this.invitedDoctorIds.includes(String(doctorId));
  }


  // overall popup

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


    // Internet vandhadhum udane Connected show panna vendam.
    // WebRTC connection confirm aana piragu Connected varum.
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
      //this.listenForUnreadMessages();

      this.unsubscribeHoldStatus =
        this.firebaseService.listenForConsultationHold(
          this.callId,
          (hold: any) => {
            this.isOnHold = !!hold?.isOnHold;
            this.holdInfo = hold;
          }
        );

    }

  }



  // call Ducration Calculation

  get formattedCallDuration(): string {
    const hours = Math.floor(this.callDurationSeconds / 3600);

    const minutes = Math.floor(
      (this.callDurationSeconds % 3600) / 60
    );

    const seconds = this.callDurationSeconds % 60;

    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  // =====================================
  // LOAD CONSULTATION DETAILS
  // =====================================

  private loadConsultationDetails(): void {
    this.call = history.state?.call;
    this.callId = history.state?.callId;



    if (!this.callId) {

      return;
    }


    this.listenForCallStatus();
    this.initializeDoctorCall();
  }


  // doctor listen Unread Message 

  //old
  // private listenForUnreadMessages(): void {

  //   const appointmentId = String(
  //     this.call?.appointmentId || ''
  //   );

  //   if (!appointmentId) {
  //     return;
  //   }

  //   // Previous listener cleanup
  //   this.unsubscribeUnreadMessages?.();

  //   this.unsubscribeUnreadMessages =
  //     this.firebaseService.listenForUnreadPatientMessages(
  //       appointmentId,
  //       (count: number) => {
  //         this.unreadMessageCount = count;
  //       }
  //     );
  // }

  //new 

  private listenForUnreadMessages(): void {
    const visitKey = this.firebaseService.resolveVisitKey(this.call);

    if (!visitKey) {
      return;
    }

    this.unsubscribeUnreadMessages?.();
    this.unsubscribeUnreadMessages =
      this.firebaseService.listenForUnreadPatientMessages(visitKey, (count: number) => {
        this.unreadMessageCount = count;
      });
  }



  async toggleHold(): Promise<void> {

    if (!this.callId || !this.isVideoCallStarted || !this.peerConnection) {
      return;
    }

    const nextHoldStatus = !this.isOnHold;

    try {

      if (nextHoldStatus) {

        // Pause outgoing media without affecting local preview
        const senders = this.peerConnection.getSenders();

        for (const sender of senders) {

          if (sender.track && !this.pausedSenders.has(sender)) {

            this.pausedSenders.set(sender, sender.track);

            await sender.replaceTrack(null);
          }
        }

      } else {

        // Restore original outgoing media tracks
        for (const [sender, track] of this.pausedSenders) {

          await sender.replaceTrack(track);

        }

        this.pausedSenders.clear();
      }

      await this.firebaseService.updateConsultationHold(
        this.callId,
        nextHoldStatus,
        'DOCTOR'
      );

      this.isOnHold = nextHoldStatus;

    } catch (error) {



    }
  }














  // =====================================
  // INITIALIZE DOCTOR WEBRTC
  // =====================================

  private async initializeDoctorCall(): Promise<void> {

    try {


      const firebaseCall =
        await this.firebaseService.getConsultationCall(this.callId);

      if (firebaseCall) {
        this.call = {
          ...this.call,
          ...firebaseCall
        };
      }
      this.listenForUnreadMessages();






      // 1. Access Doctor camera and microphone
      // this.localStream = await navigator.mediaDevices.getUserMedia({
      //   video: true,
      //   audio: true
      // });

      this.localStream = await navigator.mediaDevices.getUserMedia(MEDIA_CONSTRAINTS);
      logAudioProcessing(this.localStream, 'Doctor');
      const localVideoEl = this.localVideo.nativeElement;
      localVideoEl.muted = true;
      localVideoEl.volume = 0;
      localVideoEl.srcObject = this.localStream;
      await localVideoEl.play().catch(() => { });
      this.localVideo.nativeElement.srcObject = this.localStream;
      await this.localVideo.nativeElement.play();

      // multipe Doctor Add Func
      const doctorId = this.call?.isInvitedDoctor
        ? String(this.call?.invitedDoctorId || '')
        : String(this.call?.doctorId || '');
      if (!doctorId) {
        throw new Error('Doctor ID is missing');
      }
      this.doctorParticipantId = `doctor_${doctorId}`;
      const doctorName = this.call?.isInvitedDoctor
        ? this.call?.invitedDoctorName
        : this.call?.doctorName;
      await this.firebaseService.registerCallParticipant(this.callId, this.doctorParticipantId, doctorName || 'Doctor', 'DOCTOR');
      // Listen for participants

      // this.unsubscribeParticipants =
      //   this.firebaseService.listenForCallParticipants(
      //     this.callId,
      //     (participants: any[]) => {

      //       const otherParticipants = participants.filter(
      //         p =>
      //           p.participantId !== this.doctorParticipantId &&
      //           p.status === 'JOINED'
      //       );

      //       otherParticipants.forEach(participant => {

      //         const isInvitedDoctor = !!this.call?.isInvitedDoctor;

      //         // Main Doctor: connect to other Doctors only.
      //         // Invited Doctor: connect to Patient and other Doctors.
      //         const shouldConnect =
      //           participant.role === 'DOCTOR' ||
      //           (isInvitedDoctor && participant.role === 'PATIENT');

      //         if (
      //           shouldConnect &&
      //           !this.knownParticipants.has(participant.participantId)
      //         ) {
      //           this.knownParticipants.add(participant.participantId);

      //           this.connectToDoctorParticipant(participant);
      //         }
      //       });
      //     }
      //   );

      this.unsubscribeParticipants =
        this.firebaseService.listenForCallParticipants(
          this.callId,
          (participants: any[]) => {

            // Doctors who have left
            const leftParticipants = participants.filter(
              p =>
                p.role === 'DOCTOR' &&
                p.status === 'LEFT' &&
                p.participantId !== this.doctorParticipantId
            );

            this.leftDoctors = leftParticipants;

            // Remove LEFT doctors from video grid
            leftParticipants.forEach(participant => {

              const remoteId = participant.participantId;

              const pc = this.participantPeerConnections.get(remoteId);

              if (pc) {
                pc.close();
                this.participantPeerConnections.delete(remoteId);
              }

              this.remoteParticipantStreams.delete(remoteId);

              this.remoteDoctors = this.remoteDoctors.filter(
                doctor => doctor.participantId !== remoteId
              );

              this.knownParticipants.delete(remoteId);
            });

            // Connect only JOINED participants
            const otherParticipants = participants.filter(
              p =>
                p.participantId !== this.doctorParticipantId &&
                p.status === 'JOINED'
            );

            otherParticipants.forEach(participant => {

              const isInvitedDoctor = !!this.call?.isInvitedDoctor;

              const shouldConnect =
                participant.role === 'DOCTOR' ||
                (isInvitedDoctor && participant.role === 'PATIENT');

              if (
                shouldConnect &&
                !this.knownParticipants.has(participant.participantId)
              ) {
                this.knownParticipants.add(participant.participantId);
                this.connectToDoctorParticipant(participant);
              }
            });
          }
        );




      if (!this.call?.isInvitedDoctor) {





        // 2. Create Peer Connection
        this.peerConnection = new RTCPeerConnection(
          this.rtcConfiguration
        );

        // 2.1 2.1 Monitor WebRTC Connection State
        this.peerConnection.onconnectionstatechange = () => {
          if (!this.peerConnection) {
            return;
          }
          const state = this.peerConnection.connectionState;

          switch (state) {
            case 'connected':
              this.connectionStatus = 'CONNECTED';
              applyVideoQuality(this.peerConnection);
              break;

            case 'connecting':
            case 'disconnected':
            case 'failed':
              this.connectionStatus = 'RECONNECTING';
              break;


            case 'closed':
              this.connectionStatus = 'RECONNECTING';
              break;
          }
        };

        // 2.2 Monitor ICE Connection State
        this.peerConnection.oniceconnectionstatechange = () => {
          if (!this.peerConnection) {
            return;
          }
          const state = this.peerConnection.iceConnectionState;

          if (state === 'connected' || state === 'completed') {
            this.connectionStatus = 'CONNECTED';
          } else if (state === 'checking' || state === 'disconnected' || state === 'failed') {
            this.connectionStatus = 'RECONNECTING';
          }
        }




        // 3. Add Doctor audio and video tracks
        this.localStream.getTracks().forEach(track => {
          const sender = this.peerConnection!.addTrack(
            track,
            this.localStream as MediaStream
          );

          if (track.kind === 'video') {
            this.cameraVideoTrack = track;
            this.videoSender = sender;
          }
        });

        // 4. Receive Patient media
        // this.peerConnection.ontrack = (event: RTCTrackEvent) => {
        //   this.remoteStream = event.streams[0];

        //   if (this.remoteStream) {
        //     this.remoteVideo.nativeElement.srcObject = this.remoteStream;

        //     this.remoteVideo.nativeElement.play().catch(error => {

        //     });


        //   }
        // };

        this.peerConnection.ontrack = async (event: RTCTrackEvent) => {
          const stream = event.streams[0];

          if (!stream) {
            console.error('Patient stream not received');
            return;
          }

          this.remoteStream = stream;

          // Store Patient stream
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
        };





        // 5. Send Doctor ICE Candidates
        this.peerConnection.onicecandidate = event => {
          if (event.candidate) {
            this.firebaseService.sendIceCandidate(
              this.callId,
              'doctor',
              event.candidate.toJSON()
            ).catch(error => {

            });
          }
        };

        // 6. Listen for Patient ICE Candidates
        this.unsubscribePatientCandidates =
          this.firebaseService.listenForIceCandidates(
            this.callId,
            'patient',
            async candidate => {
              await this.addRemoteIceCandidate(candidate);
            }
          );

        // 7. Listen for Patient Offer
        // this.unsubscribeOffer =
        //   this.firebaseService.listenForOffer(
        //     this.callId,
        //     async offer => {
        //       await this.handlePatientOffer(offer);
        //     }
        //   );


        // 7. Direction-based WebRTC Signaling

        const direction =
          this.call?.direction || 'PATIENT_TO_DOCTOR';

        if (direction === 'PATIENT_TO_DOCTOR') {

          // Existing Patient -> Doctor flow
          this.unsubscribeOffer =
            this.firebaseService.listenForOffer(
              this.callId,
              async offer => {
                await this.handlePatientOffer(offer);
              }
            );

        } else if (direction === 'DOCTOR_TO_PATIENT') {

          // New Doctor -> Patient flow

          // Listen for Patient Answer
          this.unsubscribeAnswer =
            this.firebaseService.listenForAnswer(
              this.callId,
              async answer => {
                try {
                  if (
                    !this.peerConnection ||
                    this.peerConnection.signalingState !== 'have-local-offer'
                  ) {
                    return;
                  }

                  await this.peerConnection.setRemoteDescription(
                    new RTCSessionDescription(answer)
                  );

                  await this.processPendingIceCandidates();

                  this.isVideoCallStarted = true;
                  this.startCallDuration();

                  console.log('Patient Answer received successfully');

                } catch (error) {
                  console.error('Patient Answer handling failed:', error);
                }
              }
            );

          // Create Doctor Offer
          const offer = await this.peerConnection.createOffer();

          await this.peerConnection.setLocalDescription(offer);

          // Send Doctor Offer to Firebase
          await this.firebaseService.sendOffer(
            this.callId,
            offer
          );

          console.log('Doctor Offer sent successfully');
        }



        this.monitorConnectionQuality();

      }



    } catch (error) {
      console.error('Doctor WebRTC initialization failed:', error);
      this.stopVideoCall();
    }
  }

  // multipe Doctor createParticipantPeerConnection


  private async createParticipantPeerConnection(
    remoteParticipantId: string,
    remoteParticipantName: string
  ): Promise<RTCPeerConnection> {

    const pc = new RTCPeerConnection(this.rtcConfiguration);

    // Add local Doctor audio and video
    this.localStream?.getTracks().forEach(track => {
      pc.addTrack(track, this.localStream!);
    });

    // Receive remote Doctor media
    pc.ontrack = async (event: RTCTrackEvent) => {

      const stream = event.streams[0];

      if (!stream) {
        return;
      }

      this.remoteParticipantStreams.set(
        remoteParticipantId,
        stream
      );

      // Invited Doctor receives Patient video
      if (remoteParticipantId.startsWith('patient_')) {

        this.remoteStream = stream;

        this.remoteVideo.nativeElement.srcObject = stream;

        try {
          await this.remoteVideo.nativeElement.play();
        } catch (error) {
          console.error('Patient video play error:', error);
        }

        return;
      }

      // Receive another Doctor video
      const existingDoctor = this.remoteDoctors.find(
        d => d.participantId === remoteParticipantId
      );

      if (existingDoctor) {
        existingDoctor.stream = stream;
      } else {
        this.remoteDoctors.push({
          participantId: remoteParticipantId,
          name: remoteParticipantName,
          stream
        });
      }


    };

    this.participantPeerConnections.set(remoteParticipantId, pc);

    return pc;
  }



  // Multiple Doctor connectToDoctorParticipant


  private async connectToDoctorParticipant(
    participant: any
  ): Promise<void> {
    try {
      const remoteId = String(participant.participantId);

      // Prevent duplicate PeerConnections
      if (this.participantPeerConnections.has(remoteId)) {
        return;
      }

      const pc = await this.createParticipantPeerConnection(
        remoteId,
        participant.participantName || 'Invited Doctor'
      );

      // Determine who creates the Offer
      const isOfferer =
        this.doctorParticipantId < remoteId;



      // Send ICE candidates
      pc.onicecandidate = event => {
        if (event.candidate) {
          this.firebaseService.sendParticipantIceCandidate(
            this.callId,
            this.doctorParticipantId,
            remoteId,
            event.candidate.toJSON()
          ).catch(error => {
            console.error('Send ICE error:', error);
          });
        }
      };

      // Listen for remote ICE candidates
      this.participantUnsubscribers.push(
        this.firebaseService.listenForParticipantIceCandidates(
          this.callId,
          remoteId,
          this.doctorParticipantId,
          async candidate => {
            try {
              if (!pc.remoteDescription) {
                const pending =
                  this.pendingParticipantIceCandidates.get(remoteId) || [];

                pending.push(candidate);
                this.pendingParticipantIceCandidates.set(remoteId, pending);
                return;
              }

              await pc.addIceCandidate(
                new RTCIceCandidate(candidate)
              );
            } catch (error) {
              console.error('Add participant ICE error:', error);
            }
          }
        )
      );
      if (isOfferer) {

        // OFFERER: Listen for Answer
        this.participantUnsubscribers.push(
          this.firebaseService.listenForParticipantAnswer(
            this.callId,
            remoteId,
            this.doctorParticipantId,
            async answer => {
              try {
                if (pc.signalingState === 'have-local-offer') {
                  await pc.setRemoteDescription(
                    new RTCSessionDescription(answer)
                  );

                  await this.processParticipantPendingIce(remoteId, pc);
                }
              } catch (error) {
                console.error('Set remote Answer error:', error);
              }
            }
          )
        );

        // Create and send Offer
        const offer = await pc.createOffer();

        await pc.setLocalDescription(offer);

        await this.firebaseService.sendParticipantOffer(
          this.callId,
          this.doctorParticipantId,
          remoteId,
          offer
        );



      } else {

        // ANSWERER: Listen for Offer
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

                await pc.setRemoteDescription(
                  new RTCSessionDescription(offer)
                );

                await this.processParticipantPendingIce(remoteId, pc);

                const answer = await pc.createAnswer();

                await pc.setLocalDescription(answer);

                await this.firebaseService.sendParticipantAnswer(
                  this.callId,
                  this.doctorParticipantId,
                  remoteId,
                  answer
                );

                console.log('Participant Answer sent:', remoteId);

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


  // multipe Doctor Helper

  private async processParticipantPendingIce(
    remoteId: string,
    pc: RTCPeerConnection
  ): Promise<void> {

    const pending =
      this.pendingParticipantIceCandidates.get(remoteId) || [];

    for (const candidate of pending) {
      try {
        await pc.addIceCandidate(
          new RTCIceCandidate(candidate)
        );
      } catch (error) {
        console.error('Pending ICE error:', error);
      }
    }

    this.pendingParticipantIceCandidates.delete(remoteId);
  }












  // Check the Connction Quality

  private monitorConnectionQuality(): void {

    if (this.connectionQualityInterval) {
      clearInterval(this.connectionQualityInterval);
    }

    this.connectionQualityInterval = setInterval(async () => {

      // IMPORTANT: Check browser internet first
      if (!navigator.onLine) {
        this.connectionStatus = 'RECONNECTING';
        return;
      }

      if (!this.peerConnection ||
        this.peerConnection.connectionState !== 'connected') {
        this.connectionStatus = 'RECONNECTING';
        return;
      }

      try {
        const stats = await this.peerConnection.getStats();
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

        if (roundTripTime > 0.5) {
          this.connectionStatus = 'POOR';
        } else if (roundTripTime > 0) {
          this.connectionStatus = 'CONNECTED';
        }

      } catch (error) {

        this.connectionStatus = 'RECONNECTING';
      }

    }, 3000);
  }

  // =====================================
  // RECEIVE PATIENT OFFER
  // =====================================

  private async handlePatientOffer(
    offer: RTCSessionDescriptionInit
  ): Promise<void> {
    try {
      if (!this.peerConnection || this.offerProcessed) {
        return;
      }

      this.offerProcessed = true;

      // 1. Set Patient Offer as Remote Description
      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription(offer)
      );



      // 2. Process queued Patient ICE Candidates
      await this.processPendingIceCandidates();





      // 3. Create Doctor Answer
      const answer = await this.peerConnection.createAnswer();

      // 4. Set Doctor Local Description
      await this.peerConnection.setLocalDescription(answer);

      // 5. Send Doctor Answer to Firebase


      await this.firebaseService.sendAnswer(
        this.callId,
        answer
      );

      this.isVideoCallStarted = true;
      this.startCallDuration();

      // calculate Call Duration Calculation




    } catch (error) {
      this.offerProcessed = false;

    }
  }

  // =====================================
  // ICE CANDIDATE HANDLING
  // =====================================

  private async addRemoteIceCandidate(
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    if (!this.peerConnection) {
      return;
    }

    if (!this.peerConnection.remoteDescription) {
      this.pendingIceCandidates.push(candidate);
      return;
    }

    try {
      await this.peerConnection.addIceCandidate(
        new RTCIceCandidate(candidate)
      );



    } catch (error) {

    }
  }

  private async processPendingIceCandidates(): Promise<void> {
    while (this.pendingIceCandidates.length > 0) {
      const candidate = this.pendingIceCandidates.shift();

      if (!candidate || !this.peerConnection) {
        continue;
      }

      try {
        await this.peerConnection.addIceCandidate(
          new RTCIceCandidate(candidate)
        );



      } catch (error) {

      }
    }
  }

  // =====================================
  // CAMERA AND MICROPHONE CONTROLS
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
  // STOP CONSULTATION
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
        (status: string) => {



          if (status === 'COMPLETED' && !this.isCallCompleted) {
            this.isCallCompleted = true;
            this.stopCallDuration();
            this.stopVideoCall();
          }
        }
      );
  }


  async endCall(): Promise<void> {
    const confirmed = window.confirm(
      'Are you sure you want to end this consultation?'
    );

    if (!confirmed) {
      return;
    }

    try {


      // Invited Doctor: Leave only their own connection
      if (this.call?.isInvitedDoctor) {
        await this.firebaseService.leaveCallParticipant(this.callId, this.doctorParticipantId);
        this.participantPeerConnections.forEach(pc => {
          pc.close();
        });

        this.participantPeerConnections.clear();
        this.remoteParticipantStreams.clear();
        this.remoteDoctors = [];
        this.knownParticipants.clear();

        this.unsubscribeParticipants?.();
        this.unsubscribeParticipants = undefined;
        // Stop only this doctor's local media
        this.stopVideoCall();
        this.backToIncoming.emit();
        return;

      }



      await this.firebaseService.updateCallStatus(
        this.callId,
        'COMPLETED'
      );

      await this.firebaseService.clearCallSignals(this.callId);


      this.isCallCompleted = true;
      this.stopCallDuration();
      this.stopVideoCall();

    } catch (error) {
      console.error('End Call Error:', error);
    }
  }


  // Start Call Duration
  private startCallDuration(): void {
    if (this.callDurationInterval) {
      return;
    }

    this.callStartTime = Date.now();
    this.callDurationSeconds = 0;

    this.callDurationInterval = setInterval(() => {
      if (this.callStartTime) {
        this.callDurationSeconds = Math.floor(
          (Date.now() - this.callStartTime) / 1000
        );
      }
    }, 1000);
  }

  // Stop Call Duration
  private stopCallDuration(): void {
    if (this.callDurationInterval) {
      clearInterval(this.callDurationInterval);
      this.callDurationInterval = null;
    }
  }


  // screen share func

  async startScreenShare(): Promise<void> {
    try {
      if (!this.peerConnection || !this.videoSender) {

        return;
      }
      const mediaDevices = navigator.mediaDevices as any;
      this.screenStream = await mediaDevices.getDisplayMedia({
        video: true,
        audio: false
      });

      const screenTrack = this.screenStream!.getVideoTracks()[0];

      if (!screenTrack) {
        throw new Error('Screen track not found');
      }

      await this.videoSender.replaceTrack(screenTrack);

      this.isScreenSharing = true;

      // Stop sharing from browser's native Stop sharing button
      screenTrack.onended = () => {
        this.stopScreenShare();
      };

    } catch (error) {

    }
  }

  async stopScreenShare(): Promise<void> {
    try {
      if (this.cameraVideoTrack && this.videoSender) {
        await this.videoSender.replaceTrack(this.cameraVideoTrack);
      }

      this.screenStream?.getTracks().forEach(track => track.stop());
      this.screenStream = null;

      this.isScreenSharing = false;

    } catch (error) {

    }
  }



  // screen Record Function Implementation

  // doctor and Patient video this 2 person combines its give single MediaStream

  private createRecordingStream(): MediaStream {
    // 1. Check Doctor and Patient video elements
    const doctorVideo = this.localVideo.nativeElement;
    const patientVideo = this.remoteVideo.nativeElement;

    if (!this.localStream || !this.remoteStream) {
      throw new Error('Doctor or Patient stream is not available');
    }

    // 2. Create Canvas
    //Canvas - creating Board 
    this.recordingCanvas = document.createElement('canvas');
    this.recordingCanvas.width = 1280;
    this.recordingCanvas.height = 480;

    this.canvasContext = this.recordingCanvas.getContext('2d');

    if (!this.canvasContext) {
      throw new Error('Canvas context not available');
    }
    // draw the doctor and Patient Video in Canvas
    const drawVideos = () => {

      if (!this.canvasContext || !this.recordingCanvas) {
        return;
      }

      this.canvasContext.drawImage(
        doctorVideo,
        0,
        0,
        640,
        480
      );

      this.canvasContext.drawImage(
        patientVideo,
        640,
        0,
        640,
        480
      );

      this.animationFrameId = requestAnimationFrame(drawVideos);
    };

    drawVideos();

    // 4. Capture Canvas Video
    // 25 one second it capture 25 frames
    const canvasStream = (this.recordingCanvas as any).captureStream(25) as MediaStream;

    // 5. Create Audio Context
    // browser audio api
    this.audioContext = new AudioContext();


    // audio output destination create


    this.audioDestination = this.audioContext.createMediaStreamDestination();

    // only its take on doctor Audio
    const doctorAudio = this.localStream.getAudioTracks();

    if (doctorAudio.length > 0) {

      const doctorAudioStream = new MediaStream(doctorAudio);

      // its convert to audioContext
      const doctorSource = this.audioContext.createMediaStreamSource(doctorAudioStream);

      doctorSource.connect(this.audioDestination);
    }

    const patientAudio = this.remoteStream.getAudioTracks();

    if (patientAudio.length > 0) {

      const patientAudioStream = new MediaStream(patientAudio);

      const patientSource =
        this.audioContext.createMediaStreamSource(patientAudioStream);

      patientSource.connect(this.audioDestination);
    }
    // if the audio Context as been suspended means its comes active process
    this.audioContext.resume().catch(error => {

    });

    // 9. Combine Video + Audio
    const recordingStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...this.audioDestination.stream.getAudioTracks()
    ]);

    return recordingStream;


  }

  // start Recording 


  async startRecording(): Promise<void> {

    try {

      if (!this.isVideoCallStarted || this.isRecording) {
        return;
      }

      // 1. Create Combined Stream
      const recordingStream = this.createRecordingStream();

      this.activeRecordingStream = recordingStream;

      // 2. Resume Audio Context
      if (this.audioContext?.state === 'suspended') {
        await this.audioContext.resume();
      }

      // 3. Check MediaRecorder Support
      //MediaRecorder = browser record api
      const MediaRecorderClass = (window as any).MediaRecorder;

      if (!MediaRecorderClass) {
        throw new Error('MediaRecorder is not supported');
      }

      // 4. Create MediaRecorder
      //creating new object
      //recordingStream = in video or audio senting to that inputs
      //mimeType = convert video and webm format
      this.mediaRecorder = new MediaRecorderClass(recordingStream, {
        mimeType: 'video/webm'
      });

      // 5. Store Recorded Data
      this.recordedChunks = [];

      // recorder to recorded data available trigger process

      this.mediaRecorder.ondataavailable = (event: any) => {

        if (event.data && event.data.size > 0) {
          this.recordedChunks.push(event.data);
        }

      };

      // 6. Start Recording
      this.mediaRecorder.start(1000);

      this.isRecording = true;
      this.recordingDuration = 0;

      // 7. Start Timer
      this.recordingInterval = setInterval(() => {
        this.recordingDuration++;
      }, 1000);


    } catch (error) {



    }

  }


  stopRecording(): void {
    if (!this.mediaRecorder || !this.isRecording) {
      return;
    }

    this.mediaRecorder.onstop = () => {
      const recordingBlob = new Blob(
        this.recordedChunks,
        { type: 'video/webm' }
      );

      const recordingUrl = URL.createObjectURL(recordingBlob);

      const downloadLink = document.createElement('a');
      downloadLink.href = recordingUrl;
      downloadLink.download = `consultation-${this.callId}.webm`;

      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);

      // Stop canvas animation
      if (this.animationFrameId !== null) {
        cancelAnimationFrame(this.animationFrameId);
        this.animationFrameId = null;
      }

      // Stop recording tracks
      this.activeRecordingStream?.getTracks().forEach(track => track.stop());
      this.activeRecordingStream = null;

      // Close AudioContext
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
    };

    this.mediaRecorder.stop();

    clearInterval(this.recordingInterval);
    this.recordingInterval = null;
  }



  // chat System

  toggleChat(): void {
    this.showChat = !this.showChat;
  }

  closeChat(): void {
    this.showChat = false;
  }

  goBackToIncoming(): void {
    this.backToIncoming.emit();
  }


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
      error: (error) => {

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

      // const phoneNumber = '9996650317';

      // if (phoneNumber) {
      //   await this.smsService.sendInvitationSms(
      //     String(phoneNumber),
      //     doctor.DoctorName,
      //     invitedByDoctorName
      //   ).toPromise();
      // } else {
      //   console.warn('Doctor phone number is not available');
      // }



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
    this.stopVideoCall();
    this.unsubscribeHoldStatus?.();
    this.unsubscribeHoldStatus = undefined;
    this.unsubscribeUnreadMessages?.();
    this.unsubscribeCallStatus?.();
    this.unsubscribeCallStatus = undefined;
  }
}