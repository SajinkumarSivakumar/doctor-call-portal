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

  constructor(private firebaseService: FirebaseService) { }

  ngOnInit(): void {
    this.minDate = this.getTodayDate();
  }

  private getTodayDate(): string {
    const today = new Date();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    return `${today.getFullYear()}-${month}-${day}`;
  }

  get patientName(): string {
    return this.appointment?.PatientName || this.appointment?.patientName || 'Patient';
  }

  get doctorName(): string {
    return this.appointment?.DoctorName || this.appointment?.doctorName || 'Doctor';
  }

  get regId(): number {
    return Number(this.appointment?.RegID ?? this.appointment?.PK_RegID ?? this.appointment?.patientId) || 0;
  }

  get visitId(): number {
    return Number(this.appointment?.VisitId) || 0;
  }

  get currentDate(): any {
    return this.appointment?.VisitDate || this.appointment?.visitDate || null;
  }

  get paymentStatus(): string {
    return this.appointment?.PaymentStatus || this.appointment?.paymentStatus || 'Not Available';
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

    if (!this.regId || !this.visitId) {
      alert('Reg ID or Visit ID is missing.');
      return;
    }

    if (this.isSubmitting) {
      return;
    }

    const request = {
      RegID: this.regId,
      VisitId: this.visitId,
      visitKey: this.firebaseService.buildVisitKey(this.regId, this.visitId),

      patientId: this.regId,
      patientName: this.patientName,
      doctorId: Number(this.appointment?.FK_ConsultantId ?? this.appointment?.doctorId) || null,
      doctorName: this.doctorName,

      currentDate: this.currentDate || '',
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