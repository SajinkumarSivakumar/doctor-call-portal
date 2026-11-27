
import {
  Component,
  Input,
  Output,
  EventEmitter,
  OnInit,
  OnChanges,
  OnDestroy,
  SimpleChanges,
  ViewChild,
  ElementRef,
  QueryList,
  ViewChildren,
  AfterViewInit
} from '@angular/core';

import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-consultation-chat',
  templateUrl: './consultation-chat.component.html',
  styleUrls: ['./consultation-chat.component.css']
})
export class ConsultationChatComponent implements OnInit, OnChanges, AfterViewInit, OnDestroy {

  @Input() appointmentId: string | number = '';
  @Input() senderId: string | number = '';
  @Input() call: any;
  @Input() patientName: string = 'Patient';

  @Input() selectedCall: any = null;
  @Input() doctorName: string = 'Doctor';


  @Output() close = new EventEmitter<void>();


  @ViewChild('chatMessages') chatMessages!: ElementRef;
  @ViewChildren('messageElement')
  messageElements!: QueryList<ElementRef>;

  private observer?: IntersectionObserver;
  private messageElementsChanges?: { unsubscribe: () => void };

  private markedMessageIds = new Set<string>();


  messageText = '';
  messages: any[] = [];

  private stopListening?: () => void;
  private initializedChatId = '';

  constructor(private firebaseService: FirebaseService) { }

  ngOnInit(): void {

  }



  ngOnChanges(changes: SimpleChanges): void {

    if (changes['call'] && this.call?.appointmentId) {

      // Set Doctor ID
      this.senderId = String(this.call.doctorId || '');

      console.log('DOCTOR APPOINTMENT ID:', this.call.appointmentId);
      console.log('DOCTOR SENDER ID:', this.senderId);

      this.initializeChat();
    }
  }

  ngAfterViewInit(): void {

    this.observer = new IntersectionObserver(
      entries => {

        entries.forEach(entry => {

          if (entry.isIntersecting && entry.intersectionRatio >= 0.25) {

            const element = entry.target as HTMLElement;
            const messageId = element.getAttribute('data-message-id');

            if (messageId && !this.markedMessageIds.has(messageId)) {

              const message = this.messages.find(
                item => item.id === messageId
              );

              if (
                message &&
                message.senderRole === 'PATIENT' &&
                message.readByDoctor === false
              ) {
                this.markedMessageIds.add(messageId);

                this.firebaseService.markMessageAsRead(
                  String(this.call.appointmentId),
                  messageId
                ).catch(error => {
                  this.markedMessageIds.delete(messageId);
                  console.error('Mark as read failed:', error);
                });
              }
            }
          }

        });

      },
      {
        root: this.chatMessages.nativeElement,
        threshold: 0.25
      }
    );

    this.messageElementsChanges =
      this.messageElements.changes.subscribe(() => {
        this.observeMessages();
      });

    this.observeMessages();
  }

  private observeMessages(): void {

    if (!this.observer) {
      return;
    }

    this.messageElements?.forEach(element => {
      this.observer!.observe(element.nativeElement);
    });
  }

  async initializeChat(): Promise<void> {

    const appointmentId = String(this.call?.appointmentId || '');

    if (!appointmentId) return;

    this.stopListening?.();
    this.messages = [];
    this.markedMessageIds.clear();

    try {
      const chatId =
        await this.firebaseService.createOrGetChat(appointmentId);

      console.log('DOCTOR CHAT ID:', chatId);

      this.stopListening =
        this.firebaseService.listenForChatMessages(chatId, message => {

          const index = this.messages.findIndex(
            item => item.id === message.id
          );

          if (index === -1) {
            this.messages.push(message);
          } else {
            this.messages[index] = message;
          }

          this.messages = [...this.messages];

        });

    } catch (error) {
      console.error('Chat initialization failed:', error);
    }
  }

  isOwnMessage(msg: any): boolean {
    return (
      String(msg.senderId) === String(this.senderId) &&
      msg.senderRole === 'DOCTOR'
    );
  }

  async sendMessage(): Promise<void> {

    const message = this.messageText.trim();

    if (!message) {
      return;
    }

    const appointmentId = String(this.call?.appointmentId || '').trim();
    const doctorId = String(this.call?.doctorId || '').trim();

    if (!appointmentId || !doctorId) {
      console.error('Appointment ID or Doctor ID missing');
      return;
    }

    try {

      await this.firebaseService.sendChatMessage(
        appointmentId,
        doctorId,
        'DOCTOR',
        message
      );

      this.messageText = '';



    } catch (error) {
      console.error('Message sending failed:', error);
    }
  }

  async editMessage(msg: any): Promise<void> {
    const newMessage = window.prompt(
      'Edit your message:',
      msg.message
    );

    if (newMessage === null || !newMessage.trim()) return;

    try {
      await this.firebaseService.editChatMessage(
        String(this.call.appointmentId),
        msg.id,
        newMessage.trim()
      );
    } catch (error) {
      console.error('Message edit failed:', error);
    }
  }

  async deleteMessage(msg: any): Promise<void> {
    const confirmed = window.confirm(
      'Are you sure you want to delete this message?'
    );

    if (!confirmed) return;

    try {
      await this.firebaseService.deleteChatMessage(
        String(this.call.appointmentId),
        msg.id
      );
    } catch (error) {
      console.error('Message delete failed:', error);
    }
  }

  closeChat(): void {
    this.close.emit();
  }

  ngOnDestroy(): void {
    this.stopListening?.();
    this.observer?.disconnect();
    this.messageElementsChanges?.unsubscribe();
  }
}
