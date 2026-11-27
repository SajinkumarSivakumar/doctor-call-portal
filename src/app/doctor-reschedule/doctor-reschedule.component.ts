
import { Component, OnInit, Input,Output,EventEmitter } from '@angular/core';
import { Location } from '@angular/common';
import { FirebaseService } from 'src/core/config/services/firebase.service';

interface AppointmentDetails {
  appointmentId: number | string;
  patientId: number | string;
  patientName: string;
  doctorId: number | string;
  doctorName: string;
  appointmentDate: string;
  appointmentTime: string;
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


  private loadAppointmentDetails(): void {

    const navigationState = this.location.getState() as {
      appointment?: any;
    };

    // Parent component Input first, navigation state fallback
    const data = this.appointment || navigationState?.appointment;

   

    if (!data) {
      console.error('Appointment details are not available.');
      this.appointment = null;
      return;
    }

    this.appointment = {
      appointmentId: data.appointmentId ?? data.PK_AppointmentId,
      patientId: data.patientId ?? data.FK_RegId,
      patientName: data.patientName ?? data.PatientName ?? 'Patient',
      doctorId: data.doctorId ?? data.FK_ConsultantId,
      doctorName: data.doctorName ?? data.DoctorName ?? 'Doctor',
      appointmentDate: data.appointmentDate ?? data.ApptDate ?? '',
      appointmentTime: data.appointmentTime ?? data.ApptTime ?? '',
      branch: data.branch ?? data.BranchName ?? '',
      callId: data.callId ?? ''
    };

    
  }

  async submitReschedule(): Promise<void> {

    if (!this.appointment?.appointmentId) {
      alert('Appointment details are missing.');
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

    const currentSchedule = new Date(
      this.appointment.appointmentDate
    );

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
      appointmentId: this.appointment.appointmentId,
      patientId: this.appointment.patientId,
      patientName: this.appointment.patientName,
      doctorId: this.appointment.doctorId,
      doctorName: this.appointment.doctorName,

      currentDate: this.appointment.appointmentDate,
      currentTime: this.appointment.appointmentTime,

      proposedDate: this.newAppointmentDate,
      proposedTime: this.newAppointmentTime,

      reason: this.rescheduleReason.trim(),

      status: 'PATIENT_CONFIRMATION_PENDING',
      proposedBy: 'DOCTOR',
      proposedAt: Date.now()
    };

    console.log('Doctor Reschedule Proposal:', proposal);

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
