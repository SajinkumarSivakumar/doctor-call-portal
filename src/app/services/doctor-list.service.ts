import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';


export interface Doctor {
  PK_UserId: number;
  DoctorName: string;
  ImageURL: string;
  Specialization: string;
  SubSpecialityName: string;
  DoctorDetail: string;
  Designation: string;
  Gender: string;
  RegistrationNo: string;
  WorkExperience: string;
}

@Injectable({
  providedIn: 'root'
})
export class DoctorListService {

  private apiUrl = 'http://localhost:4500/proxy/api/GetDoctors/1';

  constructor(private http: HttpClient) { }

  getDoctors(): Observable<Doctor[]> {
    return this.http.get<Doctor[]>(this.apiUrl);
  }
}
