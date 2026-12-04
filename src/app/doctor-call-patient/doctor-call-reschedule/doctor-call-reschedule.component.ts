
import { Component, Input, Output, EventEmitter, OnInit } from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-doctor-call-reschedule',
  templateUrl: './doctor-call-reschedule.component.html',
  styleUrls: ['./doctor-call-reschedule.component.css']
})
export class DoctorCallRescheduleComponent implements OnInit {

  @Input() appointment: any = null;

  @Output() cancel = new EventEmitter<void>();
  @Output() completed = new EventEmitter<void>();
  @Output() submitRequest = new EventEmitter<any>();

  newAppointmentDate = '';
  newAppointmentTime = '';

  isSubmitting = false;
  minDate = '';

  constructor(  private firebaseService: FirebaseService) { }

  ngOnInit(): void {
    this.minDate = this.getTodayDate();

    console.log('Reschedule Appointment:', this.appointment);
  }

  private getTodayDate(): string {
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
  }

  get patientName(): string {
    return this.appointment?.PatientName ||
           this.appointment?.patientName || 'Patient';
  }

  get doctorName(): string {
    return this.appointment?.DoctorName ||
           this.appointment?.doctorName || 'Doctor';
  }

  get appointmentId(): any {
    return this.appointment?.PK_AppointmentId ||
           this.appointment?.appointmentId || '-';
  }

  get currentDate(): any {
    return this.appointment?.ApptDate ||
           this.appointment?.appointmentDate || null;
  }

  get currentTime(): string {
    return this.appointment?.ApptTime ||
           this.appointment?.appointmentTime || '-';
  }

  get paymentStatus(): string {
    return this.appointment?.PaymentStatus ||
           this.appointment?.paymentStatus || 'Not Available';
  }

  submitRescheduleRequest(): void {

    if (!this.newAppointmentDate || !this.newAppointmentTime) {
      alert('Please select both appointment date and time.');
      return;
    }

    if (this.newAppointmentDate < this.minDate) {
      alert('Please select today or a future date.');
      return;
    }

    if (this.isSubmitting) {
      return;
    }

    const request = {
      appointmentId: this.appointmentId,
      patientId: this.appointment?.FK_RegId ||
                 this.appointment?.patientId,
      doctorId: this.appointment?.FK_ConsultantId ||
                this.appointment?.doctorId,
      patientName: this.patientName,
      doctorName: this.doctorName,
      currentAppointmentDate: this.currentDate,
      currentAppointmentTime: this.currentTime,
      requestedDate: this.newAppointmentDate,
      requestedTime: this.newAppointmentTime,
      status: 'PENDING',
      requestedBy: 'DOCTOR',
      createdAt: Date.now()
    };

    this.isSubmitting = true;

    this.submitRequest.emit(request);
  }

  onRequestSubmitted(): void {
    this.isSubmitting = false;
    this.completed.emit();
  }

  onRequestFailed(): void {
    this.isSubmitting = false;
  }

  closeReschedule(): void {
    if (this.isSubmitting) {
      return;
    }

    this.cancel.emit();
  }
}
