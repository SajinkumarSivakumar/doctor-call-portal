import { Component, OnInit } from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

export interface PatientVisit {
  PK_RegID: number;
  RegID: number;
  VisitId: number;
  PatientName: string;
  MobileNo?: string;
  DoctorName: string;
  FK_ConsultantId: number;
  VisitDate: string;
  AgeYear?: number;
  Sex?: string;
  CityName?: string;
  IsCancelled?: string;
  visitKey?: string;
}

@Component({
  selector: 'app-my-appointments',
  templateUrl: './my-appointments.component.html',
  styleUrls: ['./my-appointments.component.css']
})
export class MyAppointmentsComponent implements OnInit {

  appointments: PatientVisit[] = [];
  selectedAppointment: PatientVisit | null = null;
  activeCallId = '';

  showConsultationManagement = false;
  showConsultation = false;
  isJoining = false;
  showAppointmentsPopup = false;

  constructor(private firebaseService: FirebaseService) { }

  ngOnInit(): void {
    this.appointments = [];
  }

  addAppointmentToMyList(visit: PatientVisit): void {
    const visitKey = this.firebaseService.buildVisitKey(visit.RegID, visit.VisitId);

    if (this.appointments.some(item => item.visitKey === visitKey)) {
      alert('This visit is already added.');
      return;
    }

    this.appointments = [...this.appointments, { ...visit, visitKey }];
    this.showAppointmentsPopup = false;
  }

  isAppointmentCancelled(status: any): boolean {
    return String(status || '').trim().toLowerCase() === 'yes';
  }

  joinCall(visit: PatientVisit): void {
    if (this.isAppointmentCancelled(visit.IsCancelled)) {
      return;
    }

    this.selectedAppointment = {
      ...visit,
      visitKey: this.firebaseService.buildVisitKey(visit.RegID, visit.VisitId)
    };
    this.activeCallId = '';
    this.showConsultation = false;
    this.showConsultationManagement = true;
  }

  // Doctor -> Patient call request
  async startConsultation(visit: PatientVisit): Promise<void> {
    if (this.isJoining) {
      return;
    }

    if (!visit?.RegID || !visit?.VisitId || !visit?.FK_ConsultantId) {
      console.error('RegID / VisitId / Doctor ID missing:', visit);
      alert('Reg ID, Visit ID or Doctor ID is missing.');
      return;
    }

    this.isJoining = true;

    try {
      const callId = await this.firebaseService.createDoctorCallRequest(visit);

      this.activeCallId = callId;
      sessionStorage.setItem('activeConsultationCallId', callId);
      this.showConsultation = true;

    } catch (error:any) {
      console.error('Unable to send consultation request:', error);
      alert('Unable to send call request. Please try again.');
      if (error?.message === 'ACTIVE_CALL_EXISTS') {
        alert('A call is already in progress for this visit. Please wait.');
      } else {
        alert('Unable to send call request. Please try again.');
      }
    } finally {
      this.isJoining = false;
    }
  }

  closeConsultationManagement(): void {
    this.showConsultationManagement = false;
    this.showConsultation = false;
  }

  appointmentsData(): void {
    this.showAppointmentsPopup = true;
  }

  closeAppointmentsPopup(): void {
    this.showAppointmentsPopup = false;
  }
}