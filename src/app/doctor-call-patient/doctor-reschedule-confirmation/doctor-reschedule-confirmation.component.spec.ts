import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorRescheduleConfirmationComponent } from './doctor-reschedule-confirmation.component';

describe('DoctorRescheduleConfirmationComponent', () => {
  let component: DoctorRescheduleConfirmationComponent;
  let fixture: ComponentFixture<DoctorRescheduleConfirmationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorRescheduleConfirmationComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorRescheduleConfirmationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
