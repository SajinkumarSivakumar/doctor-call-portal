import { Component, OnInit, NgZone, Input, Output, EventEmitter } from '@angular/core';
import { Router } from '@angular/router';
import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-incoming-consultations',
  templateUrl: './incoming-consultations.component.html',
  styleUrls: ['./incoming-consultations.component.css']
})
export class IncomingConsultationsComponent implements OnInit {

  //@Input() doctorId: string | null = null;

  @Input() activeCallId: string | null = null;

  @Output() consultationSelected = new EventEmitter<any>();
  @Output() rescheduleSelected = new EventEmitter<any>();
  @Output() rescheduleRequestsSelected = new EventEmitter<any>();

  private unsubscribeCalls?: () => void;
  private unsubscribeUpdates?: () => void;
  incomingCalls: any[] = [];
  showRejectDialog = false;
  selectedCall: any = null;
  rejectionReason = '';
  isRejecting = false;
  rescheduleResponses: any[] = [];
  private unsubscribeRescheduleResponses?: () => void;
  private unsubscribeRescheduleRequests?: () => void;
  rescheduleRequests: any[] = [];
  @Input() isCallCompleted = false;
  @Input() completedCall: any = null;
  @Input() completedCallId: string | null = null;

  constructor(
    private readonly firebaseService: FirebaseService,
    private router: Router,
    private ngZone: NgZone
  ) { }

  ngOnInit(): void {

    // this.unsubscribeCalls =
    //   this.firebaseService.listenForIncomingCalls((call: any) => {


    //     this.ngZone.run(() => {

    //       // if (!this.doctorId) {
    //       //   return;
    //       // }

    //       // if (String(call.doctorId) !== String(this.doctorId)) {
    //       //   return;
    //       // }

    //       const existingIndex = this.incomingCalls.findIndex(
    //         item => item.callId === call.callId
    //       );

    //       if (existingIndex === -1) {

    //         this.incomingCalls = [
    //           ...this.incomingCalls,
    //           call
    //         ];

    //       } else {

    //         this.incomingCalls = this.incomingCalls.map(item =>
    //           item.callId === call.callId
    //             ? { ...item, ...call }
    //             : item
    //         );

    //       }

    //     });

    //   });

    this.unsubscribeCalls =
      this.firebaseService.listenForIncomingCallList((calls: any[]) => {
        this.ngZone.run(() => {
          this.incomingCalls = calls;
        });
      });


    // Existing reschedule response listener - keep this too

    this.unsubscribeRescheduleResponses =
      this.firebaseService.listenForDoctorRescheduleResponses(
        (proposal: any) => {

          this.ngZone.run(() => {

            const existingIndex = this.rescheduleResponses.findIndex(
              item => item.proposalId === proposal.proposalId
            );

            if (existingIndex === -1) {

              this.rescheduleResponses = [
                ...this.rescheduleResponses,
                proposal
              ];

            } else {

              this.rescheduleResponses = this.rescheduleResponses.map(item =>
                item.proposalId === proposal.proposalId
                  ? { ...item, ...proposal }
                  : item
              );

            }

          });

        }
      );


    // 

    this.unsubscribeRescheduleRequests =
      this.firebaseService.listenForRescheduleRequests(
        (request: any) => {

          this.ngZone.run(() => {

            const index = this.rescheduleRequests.findIndex(
              item => item.requestId === request.requestId
            );

            if (index === -1) {
              this.rescheduleRequests = [
                ...this.rescheduleRequests,
                request
              ];
            } else {
              this.rescheduleRequests = this.rescheduleRequests.map(item =>
                item.requestId === request.requestId
                  ? { ...item, ...request }
                  : item
              );
            }

          });

        }
      );

  }

  //old

  // isRescheduleApproved(call: any): boolean {
  //   return this.rescheduleRequests.some(request =>
  //     String(request.appointmentId) === String(call.appointmentId) &&
  //     request.status === 'RESCHEDULE_APPROVED'
  //   );
  // }

  //new 

  isRescheduleApproved(call: any): boolean {
    const visitKey = this.firebaseService.resolveVisitKey(call);

    return this.rescheduleRequests.some(request =>
      this.firebaseService.resolveVisitKey(request) === visitKey &&
      request.status === 'RESCHEDULE_APPROVED'
    );
  }

  getResponsesForCall(call: any): any[] {
    const visitKey = this.firebaseService.resolveVisitKey(call);

    return this.rescheduleResponses.filter(proposal =>
      proposal.proposedBy === 'DOCTOR' &&
      this.firebaseService.resolveVisitKey(proposal) === visitKey
    );
  }



  async acceptCall(call: any): Promise<void> {

    try {

      await this.firebaseService.updateCallStatus(
        call.callId,
        'ACCEPTED'
      );

      this.consultationSelected.emit(call);

    } catch (error) {



    }

  }

  openRejectDialog(call: any): void {
    this.selectedCall = call;
    this.rejectionReason = '';
    this.showRejectDialog = true;
  }

  closeRejectDialog(): void {
    if (this.isRejecting) {
      return;
    }
    this.showRejectDialog = false;
    this.selectedCall = null;
    this.rejectionReason = '';
  }

  async confirmReject(): Promise<void> {
    const reason = this.rejectionReason.trim();

    if (!reason) {
      alert('Please enter a rejection reason.');
      return;
    }

    if (!this.selectedCall?.callId) {

      return;
    }

    try {
      this.isRejecting = true;

      await this.firebaseService.rejectConsultation(
        this.selectedCall.callId,
        reason
      );

      this.incomingCalls = this.incomingCalls.map(item =>
        item.callId === this.selectedCall.callId
          ? {
            ...item,
            status: 'REJECTED',
            rejectionReason: reason,
            rejectedBy: 'DOCTOR',
            rejectedAt: Date.now()
          }
          : item
      );



      this.showRejectDialog = false;
      this.selectedCall = null;
      this.rejectionReason = '';

    } catch (error) {
      alert('Unable to reject consultation. Please try again.');
    } finally {
      this.isRejecting = false;
    }
  }

  rescheduleCall(call: any) {



    this.rescheduleSelected.emit(call);

  }

  rescheduleRequestCall(call: any) {
    this.rescheduleRequestsSelected.emit(call);
  }


  ngOnDestroy(): void {


    this.unsubscribeCalls?.();
    this.unsubscribeUpdates?.();
    this.unsubscribeRescheduleResponses?.();
    this.unsubscribeRescheduleRequests?.();
  }

}
