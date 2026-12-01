import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class SmsService {

  private apiUrl = 'http://localhost:3000/send-invitation-sms';

  constructor(private http: HttpClient) { }


  sendInvitationSms(phoneNumber: string, doctorName: string, invitedByDoctorName: string): Observable<any> {
    return this.http.post(this.apiUrl, { phoneNumber, doctorName, invitedByDoctorName });
  }
}
