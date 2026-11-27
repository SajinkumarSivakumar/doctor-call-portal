import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RescheduleRequestsComponent } from './reschedule-requests.component';

describe('RescheduleRequestsComponent', () => {
  let component: RescheduleRequestsComponent;
  let fixture: ComponentFixture<RescheduleRequestsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ RescheduleRequestsComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(RescheduleRequestsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
