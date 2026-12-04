import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorPatientSampleDataComponent } from './doctor-patient-sample-data.component';

describe('DoctorPatientSampleDataComponent', () => {
  let component: DoctorPatientSampleDataComponent;
  let fixture: ComponentFixture<DoctorPatientSampleDataComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorPatientSampleDataComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorPatientSampleDataComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
