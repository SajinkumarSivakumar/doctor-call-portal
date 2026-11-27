import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ConsultationChatComponent } from './consultation-chat.component';

describe('ConsultationChatComponent', () => {
  let component: ConsultationChatComponent;
  let fixture: ComponentFixture<ConsultationChatComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ ConsultationChatComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(ConsultationChatComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
