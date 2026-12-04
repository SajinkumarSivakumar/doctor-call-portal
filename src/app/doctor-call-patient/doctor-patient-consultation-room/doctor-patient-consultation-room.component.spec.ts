import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorPatientConsultationRoomComponent } from './doctor-patient-consultation-room.component';

describe('DoctorPatientConsultationRoomComponent', () => {
  let component: DoctorPatientConsultationRoomComponent;
  let fixture: ComponentFixture<DoctorPatientConsultationRoomComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorPatientConsultationRoomComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorPatientConsultationRoomComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
