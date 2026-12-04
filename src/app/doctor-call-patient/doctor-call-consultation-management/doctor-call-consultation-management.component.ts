import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-doctor-call-consultation-management',
  templateUrl: './doctor-call-consultation-management.component.html',
  styleUrls: ['./doctor-call-consultation-management.component.css']
})
export class DoctorCallConsultationManagementComponent implements OnInit {

  @Input() appointment: any = null;
  @Input() callId: string = '';
  @Input() showConsultation = false;

  @Output() joinConsultation = new EventEmitter<any>();
  @Output() close = new EventEmitter<void>();
  showReschedule = false;
  showChat = false;

  constructor(private firebaseService:FirebaseService) { }

  ngOnInit(): void {

  }

  onJoinConsultation(): void {

    this.joinConsultation.emit(this.appointment);
  }

  closeManagement(): void {
    this.showChat = false;
    this.showReschedule = false;
    this.close.emit();
  }

  openReschedule(): void {
    this.showChat = false;
    this.showReschedule = true;

  }
  closeReschedule(): void {
    this.showReschedule = false;
  }
  onRescheduleCompleted(): void {
    this.showReschedule = false;
    this.showConsultation = true;
  }

  toggleChat(): void {
    this.showChat = !this.showChat;
  }

  async onDoctorRescheduleRequest(request: any): Promise<void> {
    try {
      if (!request) {
        throw new Error('Reschedule request details are missing');
      }

      await this.firebaseService.sendDoctorRescheduleProposal(request);

      alert('Reschedule request sent successfully to the patient.');

      this.showReschedule = false;

    } catch (error) {
      console.error('Doctor reschedule request failed:', error);
      alert('Unable to send reschedule request. Please try again.');
    }
  }

  closeChat(): void {
    this.showChat = false;
  }
}
