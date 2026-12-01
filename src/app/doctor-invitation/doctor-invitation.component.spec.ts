import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorInvitationComponent } from './doctor-invitation.component';

describe('DoctorInvitationComponent', () => {
  let component: DoctorInvitationComponent;
  let fixture: ComponentFixture<DoctorInvitationComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorInvitationComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorInvitationComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
