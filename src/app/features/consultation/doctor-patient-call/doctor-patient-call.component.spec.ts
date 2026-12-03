import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorPatientCallComponent } from './doctor-patient-call.component';

describe('DoctorPatientCallComponent', () => {
  let component: DoctorPatientCallComponent;
  let fixture: ComponentFixture<DoctorPatientCallComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorPatientCallComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorPatientCallComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
