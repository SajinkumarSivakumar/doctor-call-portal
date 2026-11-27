import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorConsultationRoomComponent } from './doctor-consultation-room.component';

describe('DoctorConsultationRoomComponent', () => {
  let component: DoctorConsultationRoomComponent;
  let fixture: ComponentFixture<DoctorConsultationRoomComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorConsultationRoomComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorConsultationRoomComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
