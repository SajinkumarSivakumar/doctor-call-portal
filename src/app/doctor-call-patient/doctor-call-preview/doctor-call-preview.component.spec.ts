import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DoctorCallPreviewComponent } from './doctor-call-preview.component';

describe('DoctorCallPreviewComponent', () => {
  let component: DoctorCallPreviewComponent;
  let fixture: ComponentFixture<DoctorCallPreviewComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ DoctorCallPreviewComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(DoctorCallPreviewComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
