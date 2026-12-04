import { Component, OnInit, Input, Output, EventEmitter } from '@angular/core';

@Component({
  selector: 'app-doctor-call-preview',
  templateUrl: './doctor-call-preview.component.html',
  styleUrls: ['./doctor-call-preview.component.css']
})
export class DoctorCallPreviewComponent implements OnInit {

  @Input() appointment: any;
  @Output() close = new EventEmitter<void>();
  @Output() join = new EventEmitter<any>();
  @Input() isJoining = false;
  @Input() hasClickedJoin = false;

  constructor() { }

  ngOnInit(): void {
  }

  closeDialog() {
    this.close.emit();
  }

  joinConsultation() {
    if (this.hasClickedJoin || this.isJoining) {
      return;
    }

    this.join.emit(this.appointment);
  }

}
