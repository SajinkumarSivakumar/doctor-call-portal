import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorCallConsultationManagementComponent } from './doctor-call-consultation-management.component';

describe('DoctorCallConsultationManagementComponent', () => {
  let component: DoctorCallConsultationManagementComponent;
  let fixture: ComponentFixture<DoctorCallConsultationManagementComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorCallConsultationManagementComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorCallConsultationManagementComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
