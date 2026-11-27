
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

        if (visibleStatuses.includes(call.status)) {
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

  async createOrGetChat(appointmentId: string): Promise<string> {
    const chatRef = ref(this.database, `consultation-chats/${appointmentId}`);

    const snapshot = await get(chatRef);
    if (snapshot.exists()) {
      return appointmentId;
    }

    await set(chatRef, {
      chatId: appointmentId,
      appointmentId: appointmentId,
      status: 'ACTIVE',
      createdAt: Date.now()
    });
    return appointmentId;

  }

  // when doctor or Patient will sent the message means that message will save on Firebase
  // sendChatMessage(appointmentId: string, senderId: string, senderRole: 'PATIENT' | 'DOCTOR', message: string): Promise<void> {
  //   const messagesRef = ref(this.database, `consultation-chats/${appointmentId}/messages`);

  //   const newMessageRef = push(messagesRef);

  //   return set(newMessageRef, {
  //     senderId,
  //     senderRole,
  //     message: message.trim(),
  //     timestamp: Date.now()

  //       // Patient messages are initially unread by Doctor
  //       readByDoctor: senderRole === 'DOCTOR' ? false : true
  //   });
  // }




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

}
