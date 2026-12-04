
import { Component, OnInit, Output, EventEmitter } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';

@Component({
  selector: 'app-doctor-patient-sample-data',
  templateUrl: './doctor-patient-sample-data.component.html',
  styleUrls: ['./doctor-patient-sample-data.component.css']
})
export class DoctorPatientSampleDataComponent implements OnInit {

  @Output() appointmentAdded = new EventEmitter<any>();

  appointmentForm!: FormGroup;

  constructor(private fb: FormBuilder) { }

  ngOnInit(): void {

    this.appointmentForm = this.fb.group({

      PatientName: ['', Validators.required],
      PK_AppointmentId: ['', Validators.required],
      FK_RegId: ['', Validators.required],
      DoctorName: ['', Validators.required],
      FK_ConsultantId: ['', Validators.required],
      ApptDate: ['', Validators.required],
      ApptTime: ['', Validators.required]

    });

  }

  addToList(): void {

    if (this.appointmentForm.invalid) {
      this.appointmentForm.markAllAsTouched();
      return;
    }

    const formValue = this.appointmentForm.getRawValue();

    // Complete appointment object for MyAppointments and Join Call
    const appointment = {

      PatientName: formValue.PatientName,
      PK_AppointmentId: Number(formValue.PK_AppointmentId),
      FK_RegId: Number(formValue.FK_RegId),
      DoctorName: formValue.DoctorName,
      FK_ConsultantId: Number(formValue.FK_ConsultantId),

      ApptDate: formValue.ApptDate + 'T00:00:00',
      ApptTime: formValue.ApptTime + ':00',

      BookingDate: new Date().toISOString(),
      BranchName: '',
      ContactNo: '',
      EmailAddress: '',
      FK_BranchId: 0,
      IsCancelled: 'no',
      IsPaid: 'no',
      NationalID: '',
      Remarks: ''

    };

    this.appointmentAdded.emit(appointment);

    this.appointmentForm.reset();

  }

}
