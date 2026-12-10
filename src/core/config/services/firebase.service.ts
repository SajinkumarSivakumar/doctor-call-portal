import { Injectable } from '@angular/core';
import { FirebaseApp, initializeApp } from 'firebase/app';
import {
  Database, getDatabase, ref, onChildAdded, update, set, push, onValue, onChildChanged,
  get, runTransaction, query, orderByChild, equalTo, remove,
  startAt, limitToLast, onDisconnect, serverTimestamp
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


  // =====================================
  // HELPERS
  // =====================================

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

  // Indha visit ku already WAITING / ACCEPTED call irukka?
  async findActiveCallForVisit(visitKey: string): Promise<string | null> {
    if (!visitKey) return null;

    const snapshot = await get(query(
      ref(this.database, 'consultation-calls'),
      orderByChild('visitKey'),
      equalTo(visitKey)
    ));

    let activeCallId: string | null = null;
    const now = Date.now();

    snapshot.forEach(child => {
      const call = child.val();
      const age = now - Number(call?.createdAt || 0);

      const liveWaiting = call?.status === 'WAITING' && age < 10 * 60 * 1000;        // 10 min
      const liveAccepted = call?.status === 'ACCEPTED' && age < 3 * 60 * 60 * 1000;  // 3 hrs

      if (liveWaiting || liveAccepted) {
        activeCallId = child.key;
      }
    });

    return activeCallId;
  }

  // Call mudinjadhum signaling data delete
  async clearCallSignals(callId: string): Promise<void> {
    if (!callId) return;
    await remove(ref(this.database, `call-signals/${callId}`));
  }


  // =====================================
  // PATIENT -> DOCTOR INCOMING CALLS
  // =====================================


  //old

  // listenForIncomingCalls(callback: (call: any) => void): () => void {
  //   const callsQuery = query(
  //     ref(this.database, 'consultation-calls'),
  //     orderByChild('direction'),
  //     equalTo('PATIENT_TO_DOCTOR')
  //   );

  //   const visibleStatuses = ['WAITING', 'CANCELLED_BY_PATIENT', 'REJECTED'];

  //   return onValue(callsQuery, snapshot => {
  //     if (!snapshot.exists()) {
  //       return;
  //     }

  //     snapshot.forEach(childSnapshot => {
  //       const call = childSnapshot.val();

  //       if (call?.direction === 'PATIENT_TO_DOCTOR' && visibleStatuses.includes(call.status)) {
  //         callback({ ...call, callId: childSnapshot.key });
  //       }
  //     });
  //   });
  // }

  //new
  listenForIncomingCalls(callback: (call: any) => void): () => void {
    const since = Date.now() - 24 * 60 * 60 * 1000;

    const callsQuery = query(
      ref(this.database, 'consultation-calls'),
      orderByChild('createdAt'),
      startAt(since)
    );

    const visibleStatuses = ['WAITING', 'CANCELLED_BY_PATIENT', 'REJECTED'];

    return onValue(callsQuery, snapshot => {
      snapshot.forEach(childSnapshot => {
        const call = childSnapshot.val();

        if (call?.direction === 'PATIENT_TO_DOCTOR' && visibleStatuses.includes(call.status)) {
          callback({ ...call, callId: childSnapshot.key });
        }
      });
    });
  }



  // new 

  listenForIncomingCallList(callback: (calls: any[]) => void): () => void {
    const since = Date.now() - 24 * 60 * 60 * 1000; // last 24 hrs only

    const callsQuery = query(
      ref(this.database, 'consultation-calls'),
      orderByChild('createdAt'),
      startAt(since)
    );

    const visibleStatuses = ['WAITING', 'CANCELLED_BY_PATIENT', 'REJECTED'];
    const liveWindow = 3 * 60 * 60 * 1000; // 3 hrs

    return onValue(callsQuery, snapshot => {
      const calls: any[] = [];
      const now = Date.now();

      snapshot.forEach(child => {
        const call = child.val();

        if (call?.direction !== 'PATIENT_TO_DOCTOR') {
          return;
        }

        const age = now - Number(call?.createdAt || 0);

        const isVisible =
          visibleStatuses.includes(call?.status) ||
          (call?.status === 'ACCEPTED' && age < liveWindow);

        if (isVisible) {
          calls.push({ ...call, callId: child.key });
        }
      });

      calls.sort((a, b) => Number(b.createdAt || 0) - Number(a.createdAt || 0));
      callback(calls);
    });
  }



  async updateCallStatus(
    callId: string,
    status: 'ACCEPTED' | 'REJECTED' | 'COMPLETED' | 'CANCELLED_BY_PATIENT'
  ): Promise<void> {

    if (!callId) {
      throw new Error('Consultation Call ID is missing');
    }

    const updateData: any = {
      status,
      updatedAt: Date.now()
    };

    if (status === 'CANCELLED_BY_PATIENT') {
      updateData.cancelledAt = Date.now();
      updateData.cancellationReason = 'Patient cancelled the consultation request';
    }

    await update(ref(this.database, `consultation-calls/${callId}`), updateData);
  }

  listenForCallStatus(callId: string, callback: (status: string) => void): () => void {
    return onValue(ref(this.database, `consultation-calls/${callId}/status`), snapshot => {
      const status = snapshot.val();

      if (status) {
        callback(status);
      }
    });
  }

  // Doctor rejects patient call
  async rejectConsultation(callId: string, reason: string): Promise<void> {
    await update(ref(this.database, `consultation-calls/${callId}`), {
      status: 'REJECTED',
      rejectionReason: reason,
      rejectedBy: 'DOCTOR',
      rejectedAt: Date.now(),
      updatedAt: Date.now()
    });
  }

  // Patient reject / cancel pannina doctor ku reason theriya

  //old

  // listenForCallUpdates(callback: (call: any) => void): () => void {
  //   return onChildChanged(ref(this.database, 'consultation-calls'), snapshot => {
  //     const call = snapshot.val();

  //     if (call) {
  //       callback({ ...call, callId: snapshot.key });
  //     }
  //   });
  // }


  //new 

  listenForCallUpdates(callback: (call: any) => void): () => void {
    const since = Date.now() - 24 * 60 * 60 * 1000;

    const recentCalls = query(
      ref(this.database, 'consultation-calls'),
      orderByChild('createdAt'),
      startAt(since)
    );

    return onChildChanged(recentCalls, snapshot => {
      const call = snapshot.val();

      if (call) {
        callback({ ...call, callId: snapshot.key });
      }
    });
  }


  async getConsultationCall(callId: string): Promise<any> {
    const snapshot = await get(ref(this.database, `consultation-calls/${callId}`));

    if (snapshot.exists()) {
      return { ...snapshot.val(), callId };
    }

    return null;
  }


  // =====================================
  // RESCHEDULE (Patient -> Doctor)
  // =====================================

  //old

  // listenForRescheduleRequests(callback: (request: any) => void): () => void {
  //   return onValue(ref(this.database, 'reschedule-requests'), snapshot => {
  //     if (!snapshot.exists()) {
  //       return;
  //     }

  //     snapshot.forEach(childSnapshot => {
  //       const request = childSnapshot.val();

  //       if (request) {
  //         callback({ ...request, requestId: childSnapshot.key });
  //       }
  //     });
  //   });
  // }

  //new 

   listenForRescheduleRequests(callback: (request: any) => void): () => void {
    // push() keys are time-ordered -> latest 200 requests, no field needed
    const requestsQuery = query(
      ref(this.database, 'reschedule-requests'),
      limitToLast(200)
    );

    return onValue(requestsQuery, snapshot => {
      if (!snapshot.exists()) {
        return;
      }

      snapshot.forEach(childSnapshot => {
        const request = childSnapshot.val();

        if (request) {
          callback({ ...request, requestId: childSnapshot.key });
        }
      });
    });
  }

  async updateRescheduleRequest(requestId: string, updates: Record<string, any>): Promise<void> {
    await update(ref(this.database, `reschedule-requests/${requestId}`), {
      ...updates,
      updatedAt: Date.now()
    });
  }

  // Video call screen la patient anuppuna latest request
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

  async updatePatientRescheduleRequest(
    requestId: string,
    status: 'ACCEPTED' | 'REJECTED',
    rejectionReason: string = ''
  ): Promise<void> {

    if (!requestId) {
      throw new Error('Reschedule Request ID is missing');
    }

    const updateData: any = {
      status,
      respondedBy: 'DOCTOR',
      respondedAt: Date.now(),
      updatedAt: Date.now()
    };

    if (status === 'REJECTED') {
      updateData.rejectionReason = rejectionReason.trim();
    }

    await update(ref(this.database, `reschedule-requests/${requestId}`), updateData);
  }


  // =====================================
  // RESCHEDULE (Doctor -> Patient)
  // =====================================

  async sendDoctorRescheduleProposal(proposal: any): Promise<string> {
    const newProposalRef = push(ref(this.database, 'doctor-reschedule-proposals'));

    await set(newProposalRef, {
      ...proposal,
      createdAt: Date.now()
    });

    if (!newProposalRef.key) {
      throw new Error('Unable to generate reschedule proposal ID.');
    }

    return newProposalRef.key;
  }


  //old
  // listenForDoctorRescheduleResponses(callback: (proposal: any) => void): () => void {
  //   return onValue(ref(this.database, 'doctor-reschedule-proposals'), snapshot => {
  //     if (!snapshot.exists()) {
  //       return;
  //     }

  //     snapshot.forEach(childSnapshot => {
  //       callback({ ...childSnapshot.val(), proposalId: childSnapshot.key });
  //     });
  //   });
  // }

  //new 

  listenForDoctorRescheduleResponses(callback: (proposal: any) => void): () => void {
    const since = Date.now() - 30 * 24 * 60 * 60 * 1000;

    const proposalsQuery = query(
      ref(this.database, 'doctor-reschedule-proposals'),
      orderByChild('createdAt'),
      startAt(since)
    );

    return onValue(proposalsQuery, snapshot => {
      if (!snapshot.exists()) {
        return;
      }

      snapshot.forEach(childSnapshot => {
        callback({ ...childSnapshot.val(), proposalId: childSnapshot.key });
      });
    });
  }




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

  async updateDoctorRescheduleResponse(
    proposalId: string,
    status: 'ACCEPTED' | 'REJECTED',
    rejectionReason?: string
  ): Promise<void> {

    if (!proposalId) {
      throw new Error('Proposal ID is missing');
    }

    const updateData: any = {
      status,
      respondedBy: 'PATIENT',
      respondedAt: Date.now(),
      updatedAt: Date.now()
    };

    if (status === 'REJECTED') {
      updateData.rejectionReason = rejectionReason?.trim() || '';
    }

    await update(ref(this.database, `doctor-reschedule-proposals/${proposalId}`), updateData);
  }


  // =====================================
  // CHAT (key = visitKey, e.g. "4167276_283698")
  // =====================================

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
    visitKey: string,
    senderId: string,
    senderRole: 'PATIENT' | 'DOCTOR',
    message: string
  ): Promise<void> {

    const newMessageRef = push(ref(this.database, `consultation-chats/${visitKey}/messages`));

    return set(newMessageRef, {
      senderId,
      senderRole,
      message: message.trim(),
      timestamp: Date.now(),
      readByPatient: senderRole === 'DOCTOR' ? false : true
    });
  }

  listenForUnreadPatientMessages(
    visitKey: string,
    callback: (count: number) => void
  ): () => void {

    return onValue(ref(this.database, `consultation-chats/${visitKey}/messages`), snapshot => {
      let unreadCount = 0;

      snapshot.forEach(childSnapshot => {
        const message = childSnapshot.val();

        if (message.senderRole === 'PATIENT' && message.readByDoctor === false) {
          unreadCount++;
        }
      });

      callback(unreadCount);
    });
  }

  async markMessageAsRead(visitKey: string, messageId: string): Promise<void> {
    await update(
      ref(this.database, `consultation-chats/${visitKey}/messages/${messageId}`),
      { readByDoctor: true }
    );
  }

//old

  // listenForChatMessages(
  //   visitKey: string,
  //   callback: (message: any) => void
  // ): () => void {

  //   const messagesRef = ref(this.database, `consultation-chats/${visitKey}/messages`);

  //   const unsubscribeAdded = onChildAdded(messagesRef, snapshot => {
  //     callback({ id: snapshot.key, ...snapshot.val() });
  //   });

  //   const unsubscribeChanged = onChildChanged(messagesRef, snapshot => {
  //     callback({ id: snapshot.key, ...snapshot.val() });
  //   });

  //   return () => {
  //     unsubscribeAdded();
  //     unsubscribeChanged();
  //   };
  // }



//new 

    listenForChatMessages(
    visitKey: string,
    callback: (message: any) => void
  ): () => void {

    const messagesQuery = query(
      ref(this.database, `consultation-chats/${visitKey}/messages`),
      limitToLast(200)
    );

    const unsubscribeAdded = onChildAdded(messagesQuery, snapshot => {
      callback({ id: snapshot.key, ...snapshot.val() });
    });

    const unsubscribeChanged = onChildChanged(messagesQuery, snapshot => {
      callback({ id: snapshot.key, ...snapshot.val() });
    });

    return () => {
      unsubscribeAdded();
      unsubscribeChanged();
    };
  }





  updateChatStatus(visitKey: string, status: 'ACTIVE' | 'COMPLETED'): Promise<void> {
    return update(ref(this.database, `consultation-chats/${visitKey}`), { status });
  }

  editChatMessage(visitKey: string, messageId: string, newMessage: string): Promise<void> {
    return update(
      ref(this.database, `consultation-chats/${visitKey}/messages/${messageId}`),
      {
        message: newMessage.trim(),
        edited: true,
        editedAt: Date.now()
      }
    );
  }

  deleteChatMessage(visitKey: string, messageId: string): Promise<void> {
    return update(
      ref(this.database, `consultation-chats/${visitKey}/messages/${messageId}`),
      {
        message: 'This message was deleted',
        deleted: true,
        deletedAt: Date.now()
      }
    );
  }


  // =====================================
  // RECORDING NOTIFICATION
  // =====================================

  async updateRecordingStatus(
    visitKey: string,
    startedBy: 'DOCTOR' | 'PATIENT',
    status: 'STARTED' | 'STOPPED'
  ): Promise<void> {

    await set(ref(this.database, `consultation-chats/${visitKey}/recording`), {
      startedBy,
      status,
      timestamp: Date.now()
    });
  }

  listenForRecordingStatus(visitKey: string, callback: (data: any) => void): () => void {
    return onValue(ref(this.database, `consultation-chats/${visitKey}/recording`), snapshot => {
      if (snapshot.exists()) {
        callback(snapshot.val());
      }
    });
  }


  // =====================================
  // HOLD ON / RESUME
  // =====================================

  async updateConsultationHold(
    callId: string,
    isOnHold: boolean,
    heldBy: 'DOCTOR' | 'PATIENT'
  ): Promise<void> {

    if (!callId) {
      throw new Error('Consultation Call ID is missing');
    }

    await set(ref(this.database, `consultation-calls/${callId}/hold`), {
      isOnHold,
      heldBy,
      updatedAt: Date.now()
    });
  }

  listenForConsultationHold(callId: string, callback: (hold: any) => void): () => void {
    return onValue(ref(this.database, `consultation-calls/${callId}/hold`), snapshot => {
      callback(snapshot.val() || { isOnHold: false, heldBy: null });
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
    const doctorInboxRef = push(ref(this.database, `doctor-invitations/${doctorId}`));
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
      ref(this.database, `consultation-calls/${callId}/doctorInvitations/${doctorId}`),
      invitationData
    );
  }

  //old
  // listenForDoctorInvitations(
  //   doctorId: string,
  //   callback: (invitations: any[]) => void
  // ): () => void {

  //   return onValue(ref(this.database, `doctor-invitations/${doctorId}`), snapshot => {
  //     const invitations: any[] = [];

  //     snapshot.forEach(childSnapshot => {
  //       invitations.push({ ...childSnapshot.val(), invitationId: childSnapshot.key });
  //     });

  //     callback(invitations);
  //   });
  // }


  //new 
  listenForDoctorInvitations(
    doctorId: string,
    callback: (invitations: any[]) => void
  ): () => void {

    const pendingQuery = query(
      ref(this.database, `doctor-invitations/${doctorId}`),
      orderByChild('status'),
      equalTo('PENDING')
    );

    return onValue(pendingQuery, snapshot => {
      const invitations: any[] = [];

      snapshot.forEach(childSnapshot => {
        invitations.push({ ...childSnapshot.val(), invitationId: childSnapshot.key });
      });

      callback(invitations);
    });
  }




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


  // =====================================
  // WEBRTC SIGNALING  (call-signals/{callId})
  // Patient Portal um IDHE path use pannudhu
  // =====================================

  async sendOffer(callId: string, offer: RTCSessionDescriptionInit): Promise<void> {
    await set(ref(this.database, `call-signals/${callId}/offer`), offer);
  }

  async sendAnswer(callId: string, answer: RTCSessionDescriptionInit): Promise<void> {
    await set(ref(this.database, `call-signals/${callId}/answer`), answer);
  }

  listenForOffer(
    callId: string,
    callback: (offer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(ref(this.database, `call-signals/${callId}/offer`), snapshot => {
      const offer = snapshot.val();
      if (offer) callback(offer);
    });
  }

  listenForAnswer(
    callId: string,
    callback: (answer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(ref(this.database, `call-signals/${callId}/answer`), snapshot => {
      const answer = snapshot.val();
      if (answer) callback(answer);
    });
  }

  async sendIceCandidate(
    callId: string,
    sender: 'patient' | 'doctor',
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const candidateRef = push(ref(this.database, `call-signals/${callId}/${sender}Candidates`));
    await set(candidateRef, candidate);
  }

  listenForIceCandidates(
    callId: string,
    sender: 'patient' | 'doctor',
    callback: (candidate: RTCIceCandidateInit) => void
  ): () => void {
    return onChildAdded(ref(this.database, `call-signals/${callId}/${sender}Candidates`), snapshot => {
      const candidate = snapshot.val();
      if (candidate) callback(candidate);
    });
  }


  // =====================================
  // MULTI-PARTICIPANT REGISTRATION
  // =====================================

  //old

  // async registerCallParticipant(
  //   callId: string,
  //   participantId: string,
  //   participantName: string,
  //   role: 'PATIENT' | 'DOCTOR'
  // ): Promise<void> {

  //   await set(ref(this.database, `consultation-calls/${callId}/participants/${participantId}`), {
  //     participantId,
  //     participantName,
  //     role,
  //     status: 'JOINED',
  //     joinedAt: Date.now()
  //   });
  // }


  //new 

  async registerCallParticipant(
    callId: string,
    participantId: string,
    participantName: string,
    role: 'PATIENT' | 'DOCTOR'
  ): Promise<void> {

    const participantRef = ref(
      this.database,
      `consultation-calls/${callId}/participants/${participantId}`
    );

    // Browser close / internet cut -> Firebase server automatically marks LEFT
    await onDisconnect(participantRef).update({
      status: 'LEFT',
      leftAt: serverTimestamp()
    });

    await set(participantRef, {
      participantId,
      participantName,
      role,
      status: 'JOINED',
      joinedAt: Date.now()
    });
  }





  async leaveCallParticipant(callId: string, participantId: string): Promise<void> {
    if (!callId || !participantId) {
      throw new Error('Call ID or Participant ID is missing');
    }

    await update(ref(this.database, `consultation-calls/${callId}/participants/${participantId}`), {
      status: 'LEFT',
      leftAt: Date.now()
    });
  }

  listenForCallParticipants(
    callId: string,
    callback: (participants: any[]) => void
  ): () => void {

    return onValue(ref(this.database, `consultation-calls/${callId}/participants`), snapshot => {
      const participants: any[] = [];

      snapshot.forEach(child => {
        participants.push(child.val());
      });

      callback(participants);
    });
  }


  // =====================================
  // MULTI-PARTICIPANT SIGNALING  (call-signals/{callId}/mesh)
  // =====================================

  async sendParticipantOffer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    offer: RTCSessionDescriptionInit
  ): Promise<void> {
    await set(
      ref(this.database, `call-signals/${callId}/mesh/${toParticipantId}/${fromParticipantId}/offer`),
      offer
    );
  }

  listenForParticipantOffer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    callback: (offer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(
      ref(this.database, `call-signals/${callId}/mesh/${toParticipantId}/${fromParticipantId}/offer`),
      snapshot => {
        const offer = snapshot.val();
        if (offer) callback(offer);
      }
    );
  }

  async sendParticipantAnswer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    answer: RTCSessionDescriptionInit
  ): Promise<void> {
    await set(
      ref(this.database, `call-signals/${callId}/mesh/${toParticipantId}/${fromParticipantId}/answer`),
      answer
    );
  }

  listenForParticipantAnswer(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    callback: (answer: RTCSessionDescriptionInit) => void
  ): () => void {
    return onValue(
      ref(this.database, `call-signals/${callId}/mesh/${toParticipantId}/${fromParticipantId}/answer`),
      snapshot => {
        const answer = snapshot.val();
        if (answer) callback(answer);
      }
    );
  }

  async sendParticipantIceCandidate(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    candidate: RTCIceCandidateInit
  ): Promise<void> {
    const candidatesRef = ref(
      this.database,
      `call-signals/${callId}/mesh/${toParticipantId}/${fromParticipantId}/candidates`
    );
    await set(push(candidatesRef), candidate);
  }

  listenForParticipantIceCandidates(
    callId: string,
    fromParticipantId: string,
    toParticipantId: string,
    callback: (candidate: RTCIceCandidateInit) => void
  ): () => void {
    const candidatesRef = ref(
      this.database,
      `call-signals/${callId}/mesh/${toParticipantId}/${fromParticipantId}/candidates`
    );

    return onChildAdded(candidatesRef, snapshot => {
      const candidate = snapshot.val();
      if (candidate) callback(candidate);
    });
  }


  // =====================================
  // DOCTOR -> PATIENT CALL REQUEST
  // =====================================

  async createDoctorCallRequest(visit: any): Promise<string> {
    const regId = Number(visit?.RegID ?? visit?.PK_RegID);
    const visitId = Number(visit?.VisitId);

    if (!regId || !visitId) {
      throw new Error('RegID or VisitId is missing');
    }

    const visitKey = this.buildVisitKey(regId, visitId);

    // Oru visit ku oray oru active call
    if (await this.findActiveCallForVisit(visitKey)) {
      throw new Error('ACTIVE_CALL_EXISTS');
    }

    const callRef = push(ref(this.database, 'consultation-calls'));
    const callId = callRef.key;

    if (!callId) {
      throw new Error('Unable to generate consultation call ID');
    }

    await set(callRef, {
      callId,
      RegID: regId,
      VisitId: visitId,
      visitKey,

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

    return onValue(ref(this.database, `consultation-calls/${callId}`), snapshot => {
      if (snapshot.exists()) {
        callback({ ...snapshot.val(), callId });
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

    const callRef = ref(this.database, `consultation-calls/${callId}`);

    if (status === 'CANCELLED_BY_DOCTOR') {

      const cancellationReason = reason?.trim();

      if (!cancellationReason) {
        throw new Error('Cancellation reason is required');
      }

      const result = await runTransaction(callRef, currentData => {
        if (!currentData) {
          return;
        }

        if (currentData.status !== 'WAITING' && currentData.status !== 'ACCEPTED') {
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

    // Call close aanadhum signaling data cleanup
    await this.clearCallSignals(callId);
  }
}