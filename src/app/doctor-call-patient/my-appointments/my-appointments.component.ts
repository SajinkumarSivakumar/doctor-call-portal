import { Component, OnInit } from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

interface Appointment {
  ApptDate: string;
  ApptTime: string;
  BookingDate: string;
  BranchName: string;
  ContactNo: string;
  DoctorName: string;
  EmailAddress: string;
  FK_BranchId: number;
  FK_ConsultantId: number;
  FK_RegId: number;
  IsCancelled: string;
  IsPaid: string;
  NationalID: string;
  PK_AppointmentId: number;
  PatientName: string;
  Remarks: string;
}

@Component({
  selector: 'app-my-appointments',
  templateUrl: './my-appointments.component.html',
  styleUrls: ['./my-appointments.component.css']
})
export class MyAppointmentsComponent implements OnInit {

  appointments: Appointment[] = [];

  selectedAppointment: Appointment | null = null;

  activeCallId = '';

  showConsultationManagement = false;
  showConsultation = false;
  isJoining = false;
  showAppointmentsPopup = false;

  constructor(private firebaseService: FirebaseService) { }

  ngOnInit(): void {
    this.appointments = [];
  }

  addAppointmentToMyList(appointment: Appointment): void {

    const alreadyExists = this.appointments.some(
      item => item.PK_AppointmentId === appointment.PK_AppointmentId
    );

    if (alreadyExists) {
      alert('This appointment is already added.');
      return;
    }

    this.appointments = [
      ...this.appointments,
      appointment
    ];

    this.showAppointmentsPopup = false;

    
  }

  // Check appointment cancellation correctly
  isAppointmentCancelled(status: any): boolean {
    return String(status || '').trim().toLowerCase() === 'yes';
  }

  // Open consultation management
  joinCall(appointment: Appointment): void {

    if (this.isAppointmentCancelled(appointment.IsCancelled)) {
      return;
    }

    this.selectedAppointment = appointment;
    this.activeCallId = '';

    this.showConsultation = false;
    this.showConsultationManagement = true;
  }

  // Doctor initiates call request
  async startConsultation(appointment: Appointment): Promise<void> {

    if (this.isJoining) {
      return;
    }

    const appointmentId = appointment?.PK_AppointmentId;
    const doctorId = appointment?.FK_ConsultantId;
    const patientId = appointment?.FK_RegId;

    if (!appointmentId || !doctorId || !patientId) {
      console.error('Required appointment details are missing:', appointment);
      return;
    }

    this.isJoining = true;

    try {

      const callId =
        await this.firebaseService.createDoctorCallRequest(appointment);

      this.activeCallId = callId;

      sessionStorage.setItem(
        'activeConsultationCallId',
        callId
      );

      this.showConsultation = true;

    } catch (error) {

      console.error('Unable to send consultation request:', error);
      alert('Unable to send call request. Please try again.');

    } finally {

      this.isJoining = false;
    }
  }

  // Close consultation management

  closeConsultationManagement(): void {
    this.showConsultationManagement = false;
    this.showConsultation = false;
  }


  appointmentsData() {
    this.showAppointmentsPopup = true;
  }
  closeAppointmentsPopup(): void {
    this.showAppointmentsPopup = false;
  }

}