
import { Component, OnInit } from '@angular/core';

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
  selector: 'app-doctor-patient-call',
  templateUrl: './doctor-patient-call.component.html',
  styleUrls: ['./doctor-patient-call.component.css']
})
export class DoctorPatientCallComponent implements OnInit {

  appointments: Appointment[] = [];

  isCalling = false;
  selectedAppointment: Appointment | null = null;

  ngOnInit(): void {
    this.loadDummyAppointments();
  }

  loadDummyAppointments(): void {
    this.appointments = [
      {
        ApptDate: '2026-12-31T00:00:00',
        ApptTime: '08:00:00',
        BookingDate: '2026-11-19T00:00:00',
        BranchName: 'Purple Sky Health Private Limited',
        ContactNo: '9996650317',
        DoctorName: 'Aagam Jain',
        EmailAddress: '',
        FK_BranchId: 1,
        FK_ConsultantId: 361,
        FK_RegId: 4167276,
        IsCancelled: 'no',
        IsPaid: 'no',
        NationalID: '',
        PK_AppointmentId: 240009,
        PatientName: 'PANKAJ P',
        Remarks: ''
      }
    ];
  }

  joinCall(appointment: Appointment): void {
    if (this.isCalling) {
      return;
    }

    this.selectedAppointment = appointment;

    console.log('Doctor Call Request:', {
      appointmentId: appointment.PK_AppointmentId,
      patientId: appointment.FK_RegId,
      patientName: appointment.PatientName,
      doctorId: appointment.FK_ConsultantId,
      doctorName: appointment.DoctorName
    });

   

    alert(
      'Appointment ID: ' +
      appointment.PK_AppointmentId +
      '\nDoctor-to-Patient call flow is ready for integration.'
    );
  }

}
