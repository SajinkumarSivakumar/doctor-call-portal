import { NgModule } from '@angular/core';
import { BrowserModule } from '@angular/platform-browser';

import { AppRoutingModule } from './app-routing.module';
import { AppComponent } from './app.component';
import { FirebaseService } from 'src/core/config/services/firebase.service';
import { DoctorConsultationRoomComponent } from './features/consultation/doctor-consultation-room/doctor-consultation-room.component';
import { IncomingConsultationsComponent } from './features/consultation/incoming-consultations/incoming-consultations.component';
import { FormsModule } from '@angular/forms';
import { RescheduleRequestsComponent } from './features/reschedule-requests/reschedule-requests.component';
import { ConsultationsComponent } from './features/consultation/consultations/consultations.component';
import { DoctorRescheduleComponent } from './doctor-reschedule/doctor-reschedule.component';
import { ConsultationChatComponent } from './features/consultation/doctor-consultation-room/consultation-chat/consultation-chat.component';
import { HttpClientModule } from '@angular/common/http';
import { DoctorInvitationComponent } from './doctor-invitation/doctor-invitation.component';
import { MyAppointmentsComponent } from './doctor-call-patient/my-appointments/my-appointments.component';
import { DoctorCallConsultationManagementComponent } from './doctor-call-patient/doctor-call-consultation-management/doctor-call-consultation-management.component';
import { DoctorCallPreviewComponent } from './doctor-call-patient/doctor-call-preview/doctor-call-preview.component';
import { DoctorPatientConsultationRoomComponent } from './doctor-call-patient/doctor-patient-consultation-room/doctor-patient-consultation-room.component';
import { DoctorCallRescheduleComponent } from './doctor-call-patient/doctor-call-reschedule/doctor-call-reschedule.component';
import { DoctorPatientSampleDataComponent } from './doctor-call-patient/doctor-patient-sample-data/doctor-patient-sample-data.component';
import { ReactiveFormsModule } from '@angular/forms';
import { DoctorRescheduleConfirmationComponent } from './doctor-call-patient/doctor-reschedule-confirmation/doctor-reschedule-confirmation.component';
@NgModule({
  declarations: [
    AppComponent,
    DoctorConsultationRoomComponent,
    IncomingConsultationsComponent,
    RescheduleRequestsComponent,
    ConsultationsComponent,
    DoctorRescheduleComponent,
    ConsultationChatComponent,
    DoctorInvitationComponent,
    MyAppointmentsComponent,
    DoctorCallConsultationManagementComponent,
    DoctorCallPreviewComponent,
    DoctorPatientConsultationRoomComponent,
    DoctorCallRescheduleComponent,
    DoctorPatientSampleDataComponent,
    DoctorRescheduleConfirmationComponent,

   
   
   
    
    
   
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    HttpClientModule,
    ReactiveFormsModule
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { 


  constructor(private readonly firebaseService: FirebaseService){

  }
}
