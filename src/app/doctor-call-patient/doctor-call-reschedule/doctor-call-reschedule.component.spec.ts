import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorCallRescheduleComponent } from './doctor-call-reschedule.component';

describe('DoctorCallRescheduleComponent', () => {
  let component: DoctorCallRescheduleComponent;
  let fixture: ComponentFixture<DoctorCallRescheduleComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorCallRescheduleComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorCallRescheduleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
