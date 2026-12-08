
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
      RegID: ['', Validators.required],
      VisitId: ['', Validators.required],
      MobileNo: [''],
      DoctorName: ['', Validators.required],
      FK_ConsultantId: ['', Validators.required],
      VisitDate: ['', Validators.required]
    });

  }

  addToList(): void {
    if (this.appointmentForm.invalid) {
      this.appointmentForm.markAllAsTouched();
      return;
    }

    const f = this.appointmentForm.getRawValue();
    const regId = Number(f.RegID);

    
    const visit = {
      PK_RegID: regId,
      RegID: regId,
      VisitId: Number(f.VisitId),
      PatientName: f.PatientName,
      MobileNo: f.MobileNo || '',
      DoctorName: f.DoctorName,
      FK_ConsultantId: Number(f.FK_ConsultantId),
      VisitDate: f.VisitDate + 'T00:00:00',
      IsCancelled: 'no'
    };

    this.appointmentAdded.emit(visit);
    this.appointmentForm.reset();
  }

}
