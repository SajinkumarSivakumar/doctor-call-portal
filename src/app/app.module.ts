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
import { DoctorPatientCallComponent } from './features/consultation/doctor-patient-call/doctor-patient-call.component';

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
    DoctorPatientCallComponent,
    
   
  ],
  imports: [
    BrowserModule,
    AppRoutingModule,
    FormsModule,
    HttpClientModule
  ],
  providers: [],
  bootstrap: [AppComponent]
})
export class AppModule { 


  constructor(private readonly firebaseService: FirebaseService){

  }
}
