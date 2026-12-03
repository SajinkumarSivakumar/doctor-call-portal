import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { DoctorConsultationRoomComponent } from './features/consultation/doctor-consultation-room/doctor-consultation-room.component';
import { IncomingConsultationsComponent } from './features/consultation/incoming-consultations/incoming-consultations.component';
import { ConsultationsComponent } from './features/consultation/consultations/consultations.component';
import { DoctorRescheduleComponent } from './doctor-reschedule/doctor-reschedule.component';
import { DoctorInvitationComponent } from './doctor-invitation/doctor-invitation.component';
import { DoctorPatientCallComponent } from './features/consultation/doctor-patient-call/doctor-patient-call.component';

const routes: Routes = [
  {
    path: '',
    component: ConsultationsComponent
  },

  {
    path: 'doctor-consultation-room',
    component: DoctorConsultationRoomComponent
  },
  {
    path: 'doctor-reschedule',
    component: DoctorRescheduleComponent
  },
  {
    path: 'doctor-invitation/:PK_UserId',
    component: DoctorInvitationComponent
  },

  // doctor To Patient Call

  {
    path: 'doctor-patient-call',
    component: DoctorPatientCallComponent
  }


];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
