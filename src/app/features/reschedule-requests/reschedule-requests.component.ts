
import { Component, OnDestroy, OnInit, Output, EventEmitter } from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

interface RescheduleRequest {
  requestId: string;

  RegID: number;
  VisitId: number;
  visitKey: string;

  patientId?: number;
  patientName: string;
  patientContactNumber?: string;

  doctorId?: number;
  doctorName: string;
  branchName?: string;

  currentDate: string;
  currentTime?: string;

  requestedDate: string;
  requestedTime: string;

  status: string;
  requestedBy?: string;
  requestedAt: number;

  patientReason?: string;
  rejectionReason?: string;

  approvedAt?: number;
  rejectedAt?: number;
}

@Component({
  selector: 'app-reschedule-requests',
  templateUrl: './reschedule-requests.component.html',
  styleUrls: ['./reschedule-requests.component.css']
})
export class RescheduleRequestsComponent implements OnInit, OnDestroy {

  rescheduleRequests: RescheduleRequest[] = [];

  selectedRequest: RescheduleRequest | null = null;
  @Output() requestConfirmed = new EventEmitter<void>();

  showDetailsModal = false;
  showRejectDialog = false;

  rejectionReason = '';
  isProcessing = false;

  private unsubscribeRequests?: () => void;

  constructor(
    private readonly firebaseService: FirebaseService
  ) { }

  ngOnInit(): void {
    this.listenForRescheduleRequests();
  }

  private listenForRescheduleRequests(): void {

    this.unsubscribeRequests =
      this.firebaseService.listenForRescheduleRequests(
        (request: RescheduleRequest) => {

          if (!['RESCHEDULE_REQUESTED', 'RESCHEDULE_APPROVED', 'RESCHEDULE_REJECTED']
            .includes(request?.status)) {
            return;
          }

          const existingIndex = this.rescheduleRequests.findIndex(
            item => item.requestId === request.requestId
          );

          if (existingIndex === -1) {

            this.rescheduleRequests = [
              request,
              ...this.rescheduleRequests
            ];

          } else {

            this.rescheduleRequests = this.rescheduleRequests.map(item =>
              item.requestId === request.requestId
                ? { ...item, ...request }
                : item
            );

          }

          console.log('Reschedule Request:', request);
        }
      );
  }

  get pendingRequestCount(): number {
    return this.rescheduleRequests.filter(
      request => request.status === 'RESCHEDULE_REQUESTED'
    ).length;
  }

  viewRequest(request: RescheduleRequest): void {
    this.selectedRequest = request;
    this.showDetailsModal = true;
  }

  closeDetailsModal(): void {
    if (this.isProcessing) {
      return;
    }

    this.showDetailsModal = false;
    this.selectedRequest = null;
  }

  openRejectDialog(): void {
    if (!this.selectedRequest) {
      return;
    }

    this.rejectionReason = '';
    this.showRejectDialog = true;
  }

  closeRejectDialog(): void {
    if (this.isProcessing) {
      return;
    }

    this.showRejectDialog = false;
    this.rejectionReason = '';
  }

  async confirmReschedule(): Promise<void> {

    if (
      !this.selectedRequest?.requestId ||
      this.selectedRequest.status !== 'RESCHEDULE_REQUESTED'
    ) {
      return;
    }

    try {

      this.isProcessing = true;

      await this.firebaseService.updateRescheduleRequest(
        this.selectedRequest.requestId,
        {
          status: 'RESCHEDULE_APPROVED',
          approvedBy: 'DOCTOR',
          approvedAt: Date.now()
        }
      );

      console.log('Reschedule Approved:', this.selectedRequest);

      this.showDetailsModal = false;
      this.selectedRequest = null;

      alert('Reschedule request approved successfully.');
      this.requestConfirmed.emit();

    } catch (error) {

      console.error('Reschedule Approval Error:', error);
      alert('Unable to approve the reschedule request. Please try again.');

    } finally {

      this.isProcessing = false;

    }
  }

  async confirmReject(): Promise<void> {

    const reason = this.rejectionReason.trim();

    if (!reason) {
      alert('Please enter a rejection reason.');
      return;
    }

    if (
      !this.selectedRequest?.requestId ||
      this.selectedRequest.status !== 'RESCHEDULE_REQUESTED'
    ) {
      return;
    }

    try {

      this.isProcessing = true;

      await this.firebaseService.updateRescheduleRequest(
        this.selectedRequest.requestId,
        {
          status: 'RESCHEDULE_REJECTED',
          rejectionReason: reason,
          rejectedBy: 'DOCTOR',
          rejectedAt: Date.now()
        }
      );

      console.log('Reschedule Rejected:', {
        requestId: this.selectedRequest.requestId,
        reason
      });

      this.showRejectDialog = false;
      this.showDetailsModal = false;
      this.selectedRequest = null;
      this.rejectionReason = '';

      alert('Reschedule request rejected successfully.');

    } catch (error) {

      console.error('Reschedule Rejection Error:', error);
      alert('Unable to reject the reschedule request. Please try again.');

    } finally {

      this.isProcessing = false;

    }
  }

  ngOnDestroy(): void {
    this.unsubscribeRequests?.();
  }
}
