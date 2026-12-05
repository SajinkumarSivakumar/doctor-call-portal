
import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';

@Component({
  selector: 'app-doctor-reschedule-confirmation',
  templateUrl: './doctor-reschedule-confirmation.component.html',
  styleUrls: ['./doctor-reschedule-confirmation.component.css']
})
export class DoctorRescheduleConfirmationComponent implements OnInit {

  @Input() request: any = null;

  @Output() close = new EventEmitter<void>();
  @Output() confirmRequest = new EventEmitter<any>();
  @Output() rejectRequest = new EventEmitter<any>();

  showRejectModal = false;
  rejectionReason = '';

  constructor() { }

  ngOnInit(): void {
  }

  confirmReschedule(): void {
    if (!this.request?.requestId) {
      alert('Reschedule request ID not found.');
      return;
    }

    this.confirmRequest.emit(this.request);
  }

  openRejectModal(): void {
    this.rejectionReason = '';
    this.showRejectModal = true;
  }

  submitReject(): void {
    if (!this.rejectionReason.trim()) {
      alert('Please enter rejection reason.');
      return;
    }

    this.rejectRequest.emit({
      request: this.request,
      reason: this.rejectionReason.trim()
    });

    this.showRejectModal = false;
  }

  closeRejectModal(): void {
    this.showRejectModal = false;
    this.rejectionReason = '';
  }
}
