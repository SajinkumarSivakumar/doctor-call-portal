import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { DoctorListService } from '../services/doctor-list.service';
import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-doctor-invitation',
  templateUrl: './doctor-invitation.component.html',
  styleUrls: ['./doctor-invitation.component.css']
})
export class DoctorInvitationComponent implements OnInit, OnDestroy {

  PK_UserId = '';
  DoctorName = '';

  isLoading = false;
  errorMessage = '';

  invitations: any[] = [];
  private unsubscribeInvitations?: () => void;
  selectedCall: any = null;
  showConsultationRoom = false;

  constructor(
    private route: ActivatedRoute,
    private doctorService: DoctorListService,
    private firebaseService: FirebaseService,

  ) { }

  ngOnInit(): void {
    this.PK_UserId =
      this.route.snapshot.paramMap.get('PK_UserId') || '';

    console.log('Current Doctor ID:', this.PK_UserId);

    if (this.PK_UserId) {
      this.getDoctorDetails();
      this.listenForInvitations();
    }
  }

  getDoctorDetails(): void {
    this.isLoading = true;

    this.doctorService.getDoctors().subscribe({
      next: (response: any[]) => {
        const doctor = response.find(
          item => String(item.PK_UserId) === this.PK_UserId
        );

        if (doctor) {
          this.DoctorName = doctor.DoctorName;
        } else {
          this.errorMessage = 'Doctor not found.';
        }

        this.isLoading = false;
      },
      error: error => {
        console.error(error);
        this.errorMessage = 'Unable to load doctor details.';
        this.isLoading = false;
      }
    });
  }

  listenForInvitations(): void {
    this.unsubscribeInvitations =
      this.firebaseService.listenForDoctorInvitations(
        this.PK_UserId,
        (invitations: any[]) => {

          this.invitations = invitations.filter(
            invitation => invitation.status === 'PENDING'
          );

          console.log(
            'Invitations for Doctor:',
            this.PK_UserId,
            this.invitations
          );
        }
      );
  }

  // Accept Invitation


  async acceptInvitation(invitation: any): Promise<void> {
    try {
      console.log('Received Invitation:', invitation);

      // Use invited doctor's actual details from Firebase
      const invitedDoctorId = String(invitation.doctorId);
      const invitedDoctorName = invitation.doctorName;

      if (!invitedDoctorId || !invitedDoctorName || !invitation.callId) {
        throw new Error('Invitation details are missing');
      }

      // Update invitation status
      await this.firebaseService.updateDoctorInvitationStatus(
        invitation.callId,
        invitedDoctorId,
        invitation.invitationId,
        'ACCEPTED'
      );

      // Get existing consultation
      const call = await this.firebaseService.getConsultationCall(
        invitation.callId
      );

      if (!call) {
        throw new Error('Consultation not found');
      }

      // Keep Main Doctor details unchanged
      this.selectedCall = {
        ...call,

        // Invited Doctor details
        isInvitedDoctor: true,
        invitedDoctorId: invitedDoctorId,
        invitedDoctorName: invitedDoctorName,

        // Main Doctor details
        doctorId: call.doctorId,
        doctorName: call.doctorName,

        invitedByDoctorId: invitation.invitedByDoctorId
      };

      console.log('Main Doctor:', call.doctorName);
      console.log('Invited Doctor:', invitedDoctorName);
      console.log('Selected Call:', this.selectedCall);

      this.showConsultationRoom = true;

    } catch (error) {
      console.error('Accept Invitation Error:', error);
      alert('Unable to join consultation.');
    }
  }




  // Reject Invitation
  async rejectInvitation(invitation: any): Promise<void> {

    try {

      await this.firebaseService.updateDoctorInvitationStatus(
        invitation.callId,
        this.PK_UserId,
        invitation.invitationId,
        'REJECTED'
      );

      console.log('Invitation Rejected:', invitation);

      alert('Consultation invitation rejected.');

    } catch (error) {

      console.error('Reject Invitation Error:', error);

      alert('Unable to reject invitation.');

    }

  }

  ngOnDestroy(): void {
    this.unsubscribeInvitations?.();
  }
}