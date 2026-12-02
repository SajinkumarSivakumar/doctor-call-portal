import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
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
export class ConsultationsComponent implements OnInit {

   //doctorId: string | null = null;

  selectedCall: any = null;
  rightPanel: RightPanelType = null;
  isCallCompleted = false;
  completedCall: any = null;

  // Chat visibility
  showChat = false;

  constructor(private route: ActivatedRoute){

  }

  ngOnInit(): void {


     //this.doctorId = this.route.snapshot.queryParamMap.get('doctorId');


    const invitedCall = history.state?.invitedCall;

    if (invitedCall) {
      this.selectedCall = invitedCall;
      this.rightPanel = 'video';
      this.showChat = false;

      console.log('Invited Doctor Consultation:', invitedCall);
    }
  }

  openConsultationRoom(call: any): void {
    this.selectedCall = call;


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

    this.showChat = !this.showChat;
  }

  closeChat(): void {
    this.showChat = false;
  }
}