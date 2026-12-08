
import { Injectable } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Database,
  getDatabase,
  ref,
  onChildAdded,
  update,
  set,
  push,
  onValue,
  onChildChanged,
  get,
  runTransaction,
  query, orderByChild, equalTo

} from 'firebase/database';



import { firebaseConfig } from '../firebase.config';

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {

  private readonly app: FirebaseApp;
  readonly database: Database;


  constructor() {
    this.app = initializeApp(firebaseConfig);
    this.database = getDatabase(this.app);

  }

  buildVisitKey(regId: any, visitId: any): string {
    return `${Number(regId)}_${Number(visitId)}`;
  }

  resolveVisitKey(data: any): string {
    if (!data) return '';
    if (data.visitKey) return String(data.visitKey);
    const regId = data.RegID ?? data.PK_RegID ?? data.patientId;
    const visitId = data.VisitId ?? data.visitId;
    return regId && visitId ? this.buildVisitKey(regId, visitId) : '';
  }


  // listen From Incoming Call To Doctor

  listenForIncomingCalls(
    callback: (call: any) => void
  ): () => void {

    const callsRef = ref(this.database, 'consultation-calls');

    return onValue(callsRef, snapshot => {

      if (!snapshot.exists()) {

        return;
      }

      snapshot.forEach(childSnapshot => {

        const call = childSnapshot.val();

        const incomingCall = {
          ...call,
          callId: childSnapshot.key
        };



        // Show relevant incoming consultation records
        const visibleStatuses = [
          'WAITING',
          'CANCELLED_BY_PATIENT',
          'REJECTED'
        ];

        // if (visibleStatuses.includes(call.status)) {
        //   callback(incomingCall);
        // }

        if (
          call.direction === 'PATIENT_TO_DOCTOR' &&
          visibleStatuses.includes(call.status)
        ) {
          callback(incomingCall);
        }

      });

    });
  }







  // async updateCallStatus(
  //   callId: string,
  //   status: 'ACCEPTED' | 'REJECTED' | 'COMPLETED'
  // ): Promise<void> {

  //   const callRef = ref(
  //     this.database,
  //     `consultation-calls/${callId}`
  //   );

  //   await update(callRef, {
  //     status,
  //     updatedAt: Date.now()
  //   });
  // }


  // Listen for consultation call status changes from Firebase




  async updateCallStatus(
    callId: string,
    status: 'ACCEPTED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED_BY_PATIENT'
  ): Promise<void> {

    if (!callId) {
      throw new Error('Consultation Call ID is missing');
    }

    const callRef = ref(
      this.database,
      `consultation-calls/${callId}`
    );

    const updateData: any = {
      status,
      updatedAt: Date.now()
    };

    if (status === 'CANCELLED_BY_PATIENT') {
      updateData.cancelledAt = Date.now();
      updateData.cancellationReason =
        'Patient cancelled the consultation request';
    }

    await update(callRef, updateData);
  }







  listenForCallStatus(
    callId: string,
    callback: (status: string) => void
  ): () => void {

    const callRef = ref(
      this.database,
      `consultation-calls/${callId}/status`
    );

    return onValue(callRef, snapshot => {
      const status = snapshot.val();

      if (status) {
        callback(status);
      }
    });
  }


  // doctor rejected to the patient

  async rejectConsultation(callId: string, reason: string): Promise<void> {
    const callRef = ref(this.database, `consultation-calls/${callId}`);
    await update(callRef, {
      status: 'REJECTED',
      rejectionReason: reason,
      rejectedBy: 'DOCTOR',
      rejectedAt: Date.now(),
      updatedAt: Date.now()
    });
  }


  // patient reject the Call Doctor Will See the Reason

  listenForCallUpdates(callback: (call: any) => void): () => void {

    const callsRef = ref(this.database, 'consultation-calls');

    const unsubscribe = onChildChanged(callsRef, snapshot => {

      const call = snapshot.val();

      if (call) {

        const updatedCall = {
          ...call,
          callId: snapshot.key
        };



        callback(updatedCall);
      }

    });

    return unsubscribe;
  }





  // Listen for existing and updated reschedule requests

  // Listen for existing and updated reschedule requests

  listenForRescheduleRequests(
    callback: (request: any) => void
  ): () => void {

    const requestsRef = ref(
      this.database,
      'reschedule-requests'
    );

    return onValue(requestsRef, snapshot => {

      if (!snapshot.exists()) {

        return;
      }

      snapshot.forEach(childSnapshot => {

        const request = childSnapshot.val();

        if (request) {
          callback({
            ...request,
            requestId: childSnapshot.key
          });
        }

      });

    });
  }

  async updateRescheduleRequest(requestId: string, updates: Record<string, any>): Promise<void> {
    const requestRef = ref(
      this.database,
      `reschedule-requests/${requestId}`
    );
    await update(requestRef, {
      ...updates,
      updatedAt: Date.now()
    });
  }


  // save Reschedule in Doctor to Patient Portal

  async sendDoctorRescheduleProposal(proposal: any): Promise<string> {

    const proposalsRef = ref(
      this.database,
      'doctor-reschedule-proposals'
    );

    const newProposalRef = push(proposalsRef);

    await set(newProposalRef, {
      ...proposal,
      createdAt: Date.now()
    });

    if (!newProposalRef.key) {
      throw new Error('Unable to generate reschedule proposal ID.');
    }



    return newProposalRef.key;
  }



  // Listen for Patient Reschedule Responses

  listenForDoctorRescheduleResponses(
    callback: (proposal: any) => void
  ): () => void {

    const proposalsRef = ref(
      this.database,
      'doctor-reschedule-proposals'
    );

    return onValue(proposalsRef, snapshot => {

      if (!snapshot.exists()) {

        return;
      }

      snapshot.forEach(childSnapshot => {

        const proposal = childSnapshot.val();

        const response = {
          ...proposal,
          proposalId: childSnapshot.key
        };



        callback(response);

      });

    });
  }


  // doctor and Patient Chat System

  //================================================

  // that appointmentId they have Already chat or Not
  //if Not means Create New Chat Othewise exisiting chat will open

  //old
  // async createOrGetChat(appointmentId: string): Promise<string> {
  //   const chatRef = ref(this.database, `consultation-chats/${appointmentId}`);

  //   const snapshot = await get(chatRef);
  //   if (snapshot.exists()) {
  //     return appointmentId;
  //   }

  //   await set(chatRef, {
  //     chatId: appointmentId,
  //     appointmentId: appointmentId,
  //     status: 'ACTIVE',
  //     createdAt: Date.now()
  //   });
  //   return appointmentId;

  // }

  //new

  async createOrGetChat(visitKey: string): Promise<string> {
    const chatRef = ref(this.database, `consultation-chats/${visitKey}`);
    const snapshot = await get(chatRef);

    if (snapshot.exists()) {
      return visitKey;
    }

    await set(chatRef, {
      chatId: visitKey,
      visitKey,
      status: 'ACTIVE',
      createdAt: Date.now()
    });

    return visitKey;
  }




  sendChatMessage(
    appointmentId: string,
    senderId: string,
    senderRole: 'PATIENT' | 'DOCTOR',
    message: string
  ): Promise<void> {

    const messagesRef = ref(
      this.database,
      `consultation-chats/${appointmentId}/messages`
    );

    const newMessageRef = push(messagesRef);

    return set(newMessageRef, {
      senderId,
      senderRole,
      message: message.trim(),
      timestamp: Date.now(),



      // Doctor -> Patient
      readByPatient: senderRole === 'DOCTOR' ? false : true
    });
  }



  //when doctor sent to message patient means patient will display that message same as doctor




  // doctor listen unRead Message 

  listenForUnreadPatientMessages(
    appointmentId: string,
    callback: (count: number) => void
  ): () => void {

    const messagesRef = ref(
      this.database,
      `consultation-chats/${appointmentId}/messages`
    );

    const unsubscribe = onValue(messagesRef, snapshot => {

      let unreadCount = 0;

      if (snapshot.exists()) {
        snapshot.forEach(childSnapshot => {

          const message = childSnapshot.val();

          if (
            message.senderRole === 'PATIENT' &&
            message.readByDoctor === false
          ) {
            unreadCount++;
          }

        });
      }

      callback(unreadCount);
    });

    return unsubscribe;
  }

  // individual Message read Mark

  async markMessageAsRead(
    appointmentId: string,
    messageId: string
  ): Promise<void> {

    const messageRef = ref(
      this.database,
      `consultation-chats/${appointmentId}/messages/${messageId}`
    );

    await update(messageRef, {
      readByDoctor: true
    });
  }

  listenForChatMessages(
    appointmentId: string,
    callback: (message: any) => void
  ): () => void {

    const messagesRef = ref(
      this.database,
      `consultation-chats/${appointmentId}/messages`
    );

    const unsubscribeAdded = onChildAdded(messagesRef, snapshot => {
      callback({
        id: snapshot.key,
        ...snapshot.val()
      });
    });

    const unsubscribeChanged = onChildChanged(messagesRef, snapshot => {
      callback({
        id: snapshot.key,
        ...snapshot.val()
      });
    });

    return () => {
      unsubscribeAdded();
      unsubscribeChanged();
    };
  }

  // consultation start means chat status as Active 

  updateChatStatus(appointmentId: string, status: 'ACTIVE' | 'COMPLETED'): Promise<void> {
    const chatRef = ref(this.database, `consultation-chats/${appointmentId}`);

    return update(chatRef, {
      status: status
    });
  }

  // edit message 

  editChatMessage(appointmentId: string, messageId: string, newMessage: string): Promise<void> {

    const messageRef = ref(this.database, `consultation-chats/${appointmentId}/messages/${messageId}`);

    return update(messageRef, {
      message: newMessage.trim(),
      edited: true,
      editedAt: Date.now()
    });
  }

  // delete message 

  deleteChatMessage(appointmentId: string, messageId: string): Promise<void> {

    const messageRef = ref(this.database, `consultation-chats/${appointmentId}/messages/${messageId}`);

    return update(messageRef, {
      message: 'This message was deleted',
      deleted: true,
      deletedAt: Date.now()
    });
  }


  // =====================================
  // HOLD ON / RESUME CONSULTATION
  // =====================================

  async updateConsultationHold(
    callId: string,
    isOnHold: boolean,
    heldBy: 'DOCTOR' | 'PATIENT'
  ): Promise<void> {

    if (!callId) {
      throw new Error('Consultation Call ID is missing');
    }

    const holdRef = ref(
      this.database,
      `consultation-calls/${callId}/hold`
    );

    await set(holdRef, {
      isOnHold,
      heldBy,
      updatedAt: Date.now()
    });
  }

  listenForConsultationHold(
    callId: string,
    callback: (hold: any) => void
  ): () => void {

    const holdRef = ref(
      this.database,
      `consultation-calls/${callId}/hold`
    );

    return onValue(holdRef, snapshot => {
      callback(snapshot.val() || {
        isOnHold: false,
        heldBy: null
      });
    });
  }


  // record Notification Sended To Patient 

  async updateRecordingStatus(
    appointmentId: string,
    startedBy: 'DOCTOR' | 'PATIENT',
    status: 'STARTED' | 'STOPPED'
  ): Promise<void> {

    const recordingRef = ref(
      this.database,
      `consultation-chats/${appointmentId}/recording`
    );

    await set(recordingRef, {
      startedBy,
      status,
      timestamp: Date.now()
    });
  }


  listenForRecordingStatus(
    appointmentId: string,
    callback: (data: any) => void
  ): () => void {

    const recordingRef = ref(
      this.database,
      `consultation-chats/${appointmentId}/recording`
    );

    return onValue(recordingRef, snapshot => {
      if (snapshot.exists()) {
        callback(snapshot.val());
      }
    });
  }

  // =====================================
  // MULTIPLE DOCTOR INVITATION
  // =====================================

  async sendDoctorInvitation(
    callId: string,
    doctor: any,
    invitedByDoctorId: string,
    invitedByDoctorName: string
  ): Promise<void> {

    if (!callId || !doctor?.PK_UserId) {
      throw new Error('Call ID or Doctor ID is missing');
    }

    const doctorId = String(doctor.PK_UserId);

    // 1. Doctor-wise invitation inbox
    const doctorInboxRef = push(
      ref(this.database, `doctor-invitations/${doctorId}`)
    );

    const invitationId = doctorInboxRef.key;

    if (!invitationId) {
      throw new Error('Unable to generate invitation ID');
    }

    const invitationData = {
      invitationId,
      doctorId,
      doctorName: doctor.DoctorName || '',
      doctorImage: doctor.ImageURL || '',
      specialization: doctor.Specialization || '',
      callId,
      invitedByDoctorId,
      invitedByDoctorName,
      status: 'PENDING',
      invitedAt: Date.now()
    };


    await set(doctorInboxRef, invitationData);


    await set(
      ref(
        this.database,
        `consultation-calls/${callId}/doctorInvitations/${doctorId}`
      ),
      invitationData
    );
  }


  // Listen for invitations sent to a doctor

  listenForDoctorInvitations(
    doctorId: string,
    callback: (invitations: any[]) => void
  ): () => void {

    const invitationsRef = ref(
      this.database,
      `doctor-invitations/${doctorId}`
    );

    return onValue(invitationsRef, snapshot => {

      const invitations: any[] = [];

      if (snapshot.exists()) {
        snapshot.forEach(childSnapshot => {
          invitations.push({
            ...childSnapshot.val(),
            invitationId: childSnapshot.key
          });
        });
      }

      callback(invitations);
    });
  }


  // Accept or Reject invitation

  async updateDoctorInvitationStatus(
    callId: string,
    doctorId: string,
    invitationId: string,
    status: 'ACCEPTED' | 'REJECTED'
  ): Promise<void> {

    const updates: any = {};

    updates[`doctor-invitations/${doctorId}/${invitationId}/status`] = status;
    updates[`doctor-invitations/${doctorId}/${invitationId}/respondedAt`] = Date.now();

    updates[`consultation-calls/${callId}/doctorInvitations/${doctorId}/status`] = status;
    updates[`consultation-calls/${callId}/doctorInvitations/${doctorId}/respondedAt`] = Date.now();

    await update(ref(this.database), updates);
  }




  // ==============================
  // WEBRTC SIGNALING
  // ==============================



  // Sends the WebRTC SDP Offer from one browser to another browser
  // by storing it in Firebase Realtime Database using the callId.

  async sendOffer(
    callId: string,
    offer: RTCSessionDescriptionInit
  ): Promise<void> {
    await set(
      ref(this.database, `consultation-calls/${callId}/offer`),
      offer
    );
  }


  // Sends the WebRTC SDP Answer from the receiving browser
  // back to the calling browser through Firebase Realtime Database
  // using the same callId.

  async sendAnswer(
    callId: string,
    answer: RTCSessionDescriptionInit
  ): Promise<void> {
    await set(
      ref(this.database, `consultation-calls/${callId}/answer`),
      answer
    );
  }

  // Patient Portal-la irundhu Firebase-ku send panna SDP Offer-ah
  // Doctor Portal-la continuously listen panni receive panrom.
  // Received Offer-ah callback moolama Doctor Component-ku pass panrom.

  listenForOffer(
    callId: string,
    callback: (offer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(
      ref(this.database, `consultation-calls/${callId}/offer`),
      snapshot => {
        const offer = snapshot.val();

        if (offer) {
          callback(offer);
        }
      }
    );
  }

  listenForAnswer(
    callId: string,
    callback: (answer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(
      ref(this.database, `consultation-calls/${callId}/answer`),
      snapshot => {
        const answer = snapshot.val();

        if (answer) {
          callback(answer);
        }
      }
    );
  }

  async sendIceCandidate(
    callId: string,
    sender: 'patient' | 'doctor',
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const candidatesRef = ref(
      this.database,
      `consultation-calls/${callId}/${sender}Candidates`
    );

    const candidateRef = push(candidatesRef);

    await set(candidateRef, candidate);
  }

  listenForIceCandidates(
    callId: string,
    sender: 'patient' | 'doctor',
    callback: (candidate: RTCIceCandidateInit) => void
  ): () => void {
    const candidatesRef = ref(
      this.database,
      `consultation-calls/${callId}/${sender}Candidates`
    );

    return onChildAdded(candidatesRef, snapshot => {
      const candidate = snapshot.val();

      if (candidate) {
        callback(candidate);
      }
    });
  }


  // consultation Details Retrieve
  async getConsultationCall(callId: string): Promise<any> {
    const callRef = ref(
      this.database,
      `consultation-calls/${callId}`
    );

    const snapshot = await get(callRef);

    if (snapshot.exists()) {
      return {
        ...snapshot.val(),
        callId
      };
    }

    return null;
  }


  // Individual participant leaves the consultation
  async leaveCallParticipant(
    callId: string,
    participantId: string
  ): Promise<void> {

    if (!callId || !participantId) {
      throw new Error('Call ID or Participant ID is missing');
    }

    const participantRef = ref(
      this.database,
      `consultation-calls/${callId}/participants/${participantId}`
    );

    await update(participantRef, {
      status: 'LEFT',
      leftAt: Date.now()
    });
  }

  // =====================================
  // MULTI-PARTICIPANT REGISTRATION
  // =====================================

  async registerCallParticipant(
    callId: string,
    participantId: string,
    participantName: string,
    role: 'PATIENT' | 'DOCTOR'
  ): Promise<void> {

    await set(
      ref(
        this.database,
        `consultation-calls/${callId}/participants/${participantId}`
      ),
      {
        participantId,
        participantName,
        role,
        status: 'JOINED',
        joinedAt: Date.now()
      }
    );
  }

  listenForCallParticipants(
    callId: string,
    callback: (participants: any[]) => void
  ): () => void {

    const participantsRef = ref(
      this.database,
      `consultation-calls/${callId}/participants`
    );

    return onValue(participantsRef, snapshot => {

      const participants: any[] = [];

      if (snapshot.exists()) {
        snapshot.forEach(child => {
          participants.push(child.val());
        });
      }

      callback(participants);
    });
  }




  // =====================================
  // MULTI-PARTICIPANT WEBRTC SIGNALING
  // =====================================

  // Send Offer
  async sendParticipantOffer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    offer: RTCSessionDescriptionInit
  ): Promise<void> {
    await set(
      ref(
        this.database,
        `consultation-calls/${callId}/signals/${toParticipantId}/${fromParticipantId}/offer`
      ),
      offer
    );
  }

  // Listen for Offer
  listenForParticipantOffer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    callback: (offer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(
      ref(
        this.database,
        `consultation-calls/${callId}/signals/${toParticipantId}/${fromParticipantId}/offer`
      ),
      snapshot => {
        const offer = snapshot.val();
        if (offer) callback(offer);
      }
    );
  }

  // Send Answer
  async sendParticipantAnswer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    answer: RTCSessionDescriptionInit
  ): Promise<void> {
    await set(
      ref(
        this.database,
        `consultation-calls/${callId}/signals/${toParticipantId}/${fromParticipantId}/answer`
      ),
      answer
    );
  }

  // Listen for Answer
  listenForParticipantAnswer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    callback: (answer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(
      ref(
        this.database,
        `consultation-calls/${callId}/signals/${toParticipantId}/${fromParticipantId}/answer`
      ),
      snapshot => {
        const answer = snapshot.val();
        if (answer) callback(answer);
      }
    );
  }

  // Send ICE Candidate
  async sendParticipantIceCandidate(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const candidatesRef = ref(
      this.database,
      `consultation-calls/${callId}/signals/${toParticipantId}/${fromParticipantId}/candidates`
    );

    await set(push(candidatesRef), candidate);
  }

  // Listen for ICE Candidates
  listenForParticipantIceCandidates(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    callback: (candidate: RTCIceCandidateInit) => void
  ): () => void {
    const candidatesRef = ref(
      this.database,
      `consultation-calls/${callId}/signals/${toParticipantId}/${fromParticipantId}/candidates`
    );

    return onChildAdded(candidatesRef, snapshot => {
      const candidate = snapshot.val();
      if (candidate) callback(candidate);
    });
  }





  // =====================================
  // DOCTOR TO PATIENT CALL REQUEST
  // =====================================

  //old
  // async createDoctorCallRequest(appointment: any): Promise<string> {

  //   if (!appointment) {
  //     throw new Error('Appointment details are missing');
  //   }

  //   const callsRef = ref(this.database, 'consultation-calls');
  //   const callRef = push(callsRef);

  //   const callId = callRef.key;

  //   if (!callId) {
  //     throw new Error('Unable to generate consultation call ID');
  //   }

  //   await set(callRef, {
  //     callId,

  //     appointmentId: appointment.PK_AppointmentId,
  //     doctorId: appointment.FK_ConsultantId,
  //     patientId: appointment.FK_RegId,

  //     patientName: appointment.PatientName,
  //     doctorName: appointment.DoctorName,

  //     appointmentDate: appointment.ApptDate,
  //     appointmentTime: appointment.ApptTime,

  //     contactNumber: appointment.ContactNo,
  //     branch: appointment.BranchName,

  //     direction: 'DOCTOR_TO_PATIENT',
  //     initiatedBy: 'DOCTOR',

  //     status: 'WAITING',
  //     createdAt: Date.now()
  //   });

  //   return callId;
  // }


  //new 

  async createDoctorCallRequest(visit: any): Promise<string> {
    const regId = Number(visit?.RegID ?? visit?.PK_RegID);
    const visitId = Number(visit?.VisitId);

    if (!regId || !visitId) {
      throw new Error('RegID or VisitId is missing');
    }

    const callRef = push(ref(this.database, 'consultation-calls'));
    const callId = callRef.key;

    if (!callId) {
      throw new Error('Unable to generate consultation call ID');
    }

    await set(callRef, {
      callId,
      RegID: regId,                       // number (Patient badge query ku)
      VisitId: visitId,                   // number
      visitKey: this.buildVisitKey(regId, visitId),

      patientId: regId,
      patientName: visit.PatientName || '',
      contactNumber: visit.MobileNo || '',

      doctorId: Number(visit.FK_ConsultantId) || null,
      doctorName: visit.DoctorName || '',
      visitDate: visit.VisitDate || '',

      direction: 'DOCTOR_TO_PATIENT',
      initiatedBy: 'DOCTOR',
      status: 'WAITING',
      createdAt: Date.now()
    });

    return callId;
  }




  listenForDoctorPatientCallDetails(
    callId: string,
    callback: (call: any) => void
  ): () => void {

    const callRef = ref(
      this.database,
      `consultation-calls/${callId}`
    );

    return onValue(callRef, snapshot => {
      if (snapshot.exists()) {
        callback({
          ...snapshot.val(),
          callId
        });
      }
    });
  }


  async updateCloseCallStatus(
    callId: string,
    status: 'COMPLETED' | 'CANCELLED_BY_DOCTOR',
    reason?: string
  ): Promise<void> {

    if (!callId) {
      throw new Error('Consultation Call ID is missing');
    }

    const callRef = ref(
      this.database,
      `consultation-calls/${callId}`
    );

    if (status === 'CANCELLED_BY_DOCTOR') {

      const cancellationReason = reason?.trim();

      if (!cancellationReason) {
        throw new Error('Cancellation reason is required');
      }

      const result = await runTransaction(callRef, currentData => {

        if (!currentData) {
          return;
        }

        // Cancel only active requests
        if (
          currentData.status !== 'WAITING' &&
          currentData.status !== 'ACCEPTED'
        ) {
          return;
        }

        currentData.status = 'CANCELLED_BY_DOCTOR';
        currentData.cancelledBy = 'DOCTOR';
        currentData.cancellationReason = cancellationReason;
        currentData.cancelledAt = Date.now();
        currentData.updatedAt = Date.now();

        return currentData;
      });

      if (!result.committed) {
        throw new Error('This call can no longer be cancelled');
      }

    } else {

      await update(callRef, {
        status: 'COMPLETED',
        updatedAt: Date.now()
      });

    }
  }


  //old
  // listenForPatientRescheduleRequests(
  //   appointmentId: number,
  //   callback: (request: any) => void
  // ): () => void {

  //   const requestsRef = ref(this.database, 'reschedule-requests');

  //   return onValue(requestsRef, snapshot => {

  //     if (!snapshot.exists()) {
  //       callback(null);
  //       return;
  //     }

  //     let matchedRequest: any = null;

  //     snapshot.forEach(childSnapshot => {
  //       const request = childSnapshot.val();

  //       if (
  //         String(request.appointmentId) === String(appointmentId) &&
  //         request.requestedBy === 'PATIENT'
  //       ) {
  //         matchedRequest = {
  //           ...request,
  //           requestId: childSnapshot.key
  //         };
  //       }
  //     });

  //     callback(matchedRequest);
  //   });
  // }



  // Listen for Patient response to Doctor Reschedule Proposal


  //new 

  listenForPatientRescheduleRequests(
    visitKey: string,
    callback: (request: any) => void
  ): () => void {

    if (!visitKey) {
      callback(null);
      return () => { };
    }

    const requestsQuery = query(
      ref(this.database, 'reschedule-requests'),
      orderByChild('visitKey'),
      equalTo(visitKey)
    );

    return onValue(requestsQuery, snapshot => {
      let latest: any = null;

      snapshot.forEach(child => {
        const request = child.val();

        // Video call screen la patient anuppuna request mattum
        if (
          request?.requestedBy !== 'PATIENT' ||
          !['PENDING', 'ACCEPTED', 'REJECTED'].includes(request.status)
        ) {
          return;
        }

        const time = Number(request.requestedAt || request.createdAt || 0);
        const latestTime = Number(latest?.requestedAt || latest?.createdAt || 0);

        if (!latest || time >= latestTime) {
          latest = { ...request, requestId: child.key };
        }
      });

      callback(latest);
    });
  }








  async updateDoctorRescheduleResponse(
    proposalId: string,
    status: 'ACCEPTED' | 'REJECTED',
    rejectionReason?: string
  ): Promise<void> {

    if (!proposalId) {
      throw new Error('Proposal ID is missing');
    }

    const proposalRef = ref(
      this.database,
      `doctor-reschedule-proposals/${proposalId}`
    );

    const updateData: any = {
      status,
      respondedBy: 'PATIENT',
      respondedAt: Date.now(),
      updatedAt: Date.now()
    };

    if (status === 'REJECTED') {
      updateData.rejectionReason = rejectionReason?.trim() || '';
    }

    await update(proposalRef, updateData);
  }


  async updatePatientRescheduleRequest(
    requestId: string,
    status: 'ACCEPTED' | 'REJECTED',
    rejectionReason: string = ''
  ): Promise<void> {

    if (!requestId) {
      throw new Error('Reschedule Request ID is missing');
    }

    const requestRef = ref(
      this.database,
      `reschedule-requests/${requestId}`
    );

    const updateData: any = {
      status,
      respondedBy: 'DOCTOR',
      respondedAt: Date.now(),
      updatedAt: Date.now()
    };

    if (status === 'REJECTED') {
      updateData.rejectionReason = rejectionReason.trim();
    }

    await update(requestRef, updateData);

    console.log('Patient Reschedule Response Updated:', status);
  }






  //new Method
  listenForDoctorRescheduleProposalsByVisit(
    visitKey: string,
    callback: (proposal: any) => void
  ): () => void {

    if (!visitKey) {
      callback(null);
      return () => { };
    }

    const proposalsQuery = query(
      ref(this.database, 'doctor-reschedule-proposals'),
      orderByChild('visitKey'),
      equalTo(visitKey)
    );

    return onValue(proposalsQuery, snapshot => {
      let latest: any = null;

      snapshot.forEach(child => {
        const proposal = child.val();

        if (proposal?.requestedBy !== 'DOCTOR') {
          return;
        }

        if (!latest || Number(proposal.createdAt || 0) >= Number(latest.createdAt || 0)) {
          latest = { ...proposal, proposalId: child.key };
        }
      });

      callback(latest);
    });
  }
}
