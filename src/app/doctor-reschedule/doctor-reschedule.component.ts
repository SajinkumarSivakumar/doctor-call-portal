
import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';
import { Location } from '@angular/common';
import { FirebaseService } from 'src/core/config/services/firebase.service';

interface AppointmentDetails {
  RegID: number;
  VisitId: number;
  visitKey: string;
  patientName: string;
  doctorId: number | string;
  doctorName: string;
  visitDate: string;
  branch?: string;
  callId?: string;
}

@Component({
  selector: 'app-doctor-reschedule',
  templateUrl: './doctor-reschedule.component.html',
  styleUrls: ['./doctor-reschedule.component.css']
})
export class DoctorRescheduleComponent implements OnInit {

  @Input() appointment: AppointmentDetails | null = null;
  @Output() proposalSent = new EventEmitter<void>();

  newAppointmentDate = '';
  newAppointmentTime = '';
  rescheduleReason = '';

  minDate = '';
  isSubmitting = false;

  constructor(
    private location: Location,
    private firebaseService: FirebaseService
  ) { }

  ngOnInit(): void {
    this.setMinimumDate();
    this.loadAppointmentDetails();
  }


  private setMinimumDate(): void {
    const today = new Date();

    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    this.minDate = `${year}-${month}-${day}`;
  }


  // private loadAppointmentDetails(): void {
  //   const navigationState = this.location.getState() as {
  //     appointment?: any;
  //   };

  //   const data = navigationState?.appointment;

  //   if (!data) {
  //     console.error('Appointment details are not available.');
  //     this.appointment = null;
  //     return;
  //   }

  //   this.appointment = {
  //     appointmentId: data.appointmentId ?? data.PK_AppointmentId,

  //     patientId: data.patientId ?? data.FK_RegId,

  //     patientName: data.patientName ?? data.PatientName ?? 'Patient',

  //     doctorId: data.doctorId ?? data.FK_ConsultantId,

  //     doctorName: data.doctorName ?? data.DoctorName ?? 'Doctor',

  //     appointmentDate: data.appointmentDate ?? data.ApptDate ?? '',

  //     appointmentTime: data.appointmentTime ?? data.ApptTime ?? '',

  //     branch: data.branch ?? data.BranchName ?? '',

  //     callId: data.callId ?? ''
  //   };


  // }



  // old

  // private loadAppointmentDetails(): void {

  //   const navigationState = this.location.getState() as {
  //     appointment?: any;
  //   };

  //   // Parent component Input first, navigation state fallback
  //   const data = this.appointment || navigationState?.appointment;



  //   if (!data) {

  //     this.appointment = null;
  //     return;
  //   }

  //   this.appointment = {
  //     appointmentId: data.appointmentId ?? data.PK_AppointmentId,
  //     patientId: data.patientId ?? data.FK_RegId,
  //     patientName: data.patientName ?? data.PatientName ?? 'Patient',
  //     doctorId: data.doctorId ?? data.FK_ConsultantId,
  //     doctorName: data.doctorName ?? data.DoctorName ?? 'Doctor',
  //     appointmentDate: data.appointmentDate ?? data.ApptDate ?? '',
  //     appointmentTime: data.appointmentTime ?? data.ApptTime ?? '',
  //     branch: data.branch ?? data.BranchName ?? '',
  //     callId: data.callId ?? ''
  //   };


  // }

  //new 

  private loadAppointmentDetails(): void {
    const navigationState = this.location.getState() as { appointment?: any };
    const data: any = this.appointment || navigationState?.appointment;

    if (!data) {
      this.appointment = null;
      return;
    }

    const regId = Number(data.RegID ?? data.PK_RegID ?? data.patientId);
    const visitId = Number(data.VisitId);

    this.appointment = {
      RegID: regId,
      VisitId: visitId,
      visitKey: data.visitKey || this.firebaseService.buildVisitKey(regId, visitId),
      patientName: data.patientName ?? data.PatientName ?? 'Patient',
      doctorId: data.doctorId ?? data.FK_ConsultantId ?? '',
      doctorName: data.doctorName ?? data.DoctorName ?? 'Doctor',
      visitDate: data.visitDate ?? data.VisitDate ?? '',
      branch: data.branch ?? data.BranchName ?? '',
      callId: data.callId ?? ''
    };
  }

  async submitReschedule(): Promise<void> {

    if (!this.appointment?.RegID || !this.appointment?.VisitId) {
      alert('Reg ID / Visit ID is missing.');
      return;
    }

    if (!this.newAppointmentDate) {
      alert('Please select a new appointment date.');
      return;
    }

    if (!this.newAppointmentTime) {
      alert('Please select a new appointment time.');
      return;
    }

    if (!this.rescheduleReason.trim()) {
      alert('Please enter the reason for rescheduling.');
      return;
    }

    const currentSchedule = new Date(this.appointment.visitDate);

    const proposedSchedule = new Date(
      `${this.newAppointmentDate}T${this.newAppointmentTime}:00`
    );

    if (
      !isNaN(currentSchedule.getTime()) &&
      !isNaN(proposedSchedule.getTime()) &&
      proposedSchedule.getTime() === currentSchedule.getTime()
    ) {
      alert('Please select a different appointment date or time.');
      return;
    }

    const proposal = {
      RegID: this.appointment.RegID,
      VisitId: this.appointment.VisitId,
      visitKey: this.appointment.visitKey,

      patientId: this.appointment.RegID,
      patientName: this.appointment.patientName,
      doctorId: this.appointment.doctorId,
      doctorName: this.appointment.doctorName,
      callId: this.appointment.callId || '',

      currentDate: this.appointment.visitDate,
      proposedDate: this.newAppointmentDate,
      proposedTime: this.newAppointmentTime,
      reason: this.rescheduleReason.trim(),

      status: 'PATIENT_CONFIRMATION_PENDING',
      proposedBy: 'DOCTOR',
      proposedAt: Date.now()
    };



    try {
      this.isSubmitting = true;
      const proposalId = await this.firebaseService.sendDoctorRescheduleProposal(proposal);
      alert('Reschedule proposal sent successfully to the patient!');
      this.proposalSent.emit();


    } catch (error) {
      alert('Unable to send the reschedule proposal. Please try again.');
    }
    finally {
      this.isSubmitting = false;
    }
  }


  goBack(): void {
    this.location.back();
  }
}
