import { Component } from '@angular/core';
type RightPanelType =
  | 'video'
  | 'reschedule'
  | 'reschedule-requests'
  | null;

@Component({
  selector: 'app-consultations',
  templateUrl: './consultations.component.html',
  styleUrls: ['./consultations.component.css']
})
export class ConsultationsComponent {

  selectedCall: any = null;
  rightPanel: RightPanelType = null;
  isCallCompleted = false;
  completedCall: any = null;

  // Chat visibility
  showChat = false;

  openConsultationRoom(call: any): void {
    this.selectedCall = call;
    console.log('SELECTED CALL:', this.selectedCall);
    console.log('APPOINTMENT ID:', this.selectedCall?.appointmentId);
    console.log('DOCTOR ID:', this.selectedCall?.doctorId);

    this.showChat = false;
    this.rightPanel = 'video';
  }

  openReschedule(call: any): void {

    this.selectedCall = { ...call };
    this.rightPanel = 'reschedule';
  }

  openRescheduleRequests(call: any): void {
    this.selectedCall = call;
    this.rightPanel = 'reschedule-requests';
  }

  closeRightPanel(): void {
    this.selectedCall = null;
    this.rightPanel = null;
  }

  onConsultationCompleted(call: any): void {
    this.completedCall = call;
    this.isCallCompleted = true;
    this.selectedCall = null;
  }

  showIncomingOnly(): void {
    this.rightPanel = null;
    this.selectedCall = null;
    this.isCallCompleted = false;
    this.completedCall = null;
  }


  toggleChat(): void {
     console.log('CALL DATA BEFORE CHAT:', this.selectedCall);
    this.showChat = !this.showChat;
  }

  closeChat(): void {
    this.showChat = false;
  }
}