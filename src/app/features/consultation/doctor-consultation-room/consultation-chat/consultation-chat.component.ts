import {
  Component, Input, Output, EventEmitter, OnChanges, OnDestroy, SimpleChanges,
  ViewChild, ElementRef, QueryList, ViewChildren, AfterViewInit
} from '@angular/core';
import { FirebaseService } from 'src/core/config/services/firebase.service';

@Component({
  selector: 'app-consultation-chat',
  templateUrl: './consultation-chat.component.html',
  styleUrls: ['./consultation-chat.component.css']
})
export class ConsultationChatComponent implements OnChanges, AfterViewInit, OnDestroy {

  @Input() call: any;
  @Input() senderId: string | number = '';
  @Input() patientName = 'Patient';
  @Input() doctorName = 'Doctor';

  @Output() close = new EventEmitter<void>();

  @ViewChild('chatMessages') chatMessages!: ElementRef;
  @ViewChildren('messageElement') messageElements!: QueryList<ElementRef>;

  messageText = '';
  messages: any[] = [];

  private visitKey = '';
  private observer?: IntersectionObserver;
  private messageElementsChanges?: { unsubscribe: () => void };
  private markedMessageIds = new Set<string>();
  private stopListening?: () => void;

  constructor(private firebaseService: FirebaseService) { }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes['call'] || !this.call) {
      return;
    }

    this.senderId = String(this.call.doctorId || '');

    const visitKey = this.firebaseService.resolveVisitKey(this.call);

    // Same visit ku thirumba thirumba init panna vendam
    if (!visitKey || visitKey === this.visitKey) {
      return;
    }

    this.visitKey = visitKey;
    this.initializeChat();
  }

  ngAfterViewInit(): void {
    this.observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.intersectionRatio < 0.25) return;

        const messageId = (entry.target as HTMLElement).getAttribute('data-message-id');
        if (!messageId || this.markedMessageIds.has(messageId)) return;

        const message = this.messages.find(item => item.id === messageId);

        if (message && message.senderRole === 'PATIENT' && message.readByDoctor === false) {
          this.markedMessageIds.add(messageId);

          this.firebaseService.markMessageAsRead(this.visitKey, messageId).catch(error => {
            this.markedMessageIds.delete(messageId);
            console.error('Mark as read failed:', error);
          });
        }
      });
    }, { root: this.chatMessages.nativeElement, threshold: 0.25 });

    this.messageElementsChanges = this.messageElements.changes.subscribe(() => this.observeMessages());
    this.observeMessages();
  }

  private observeMessages(): void {
    this.messageElements?.forEach(element => this.observer?.observe(element.nativeElement));
  }

  async initializeChat(): Promise<void> {
    if (!this.visitKey) return;

    this.stopListening?.();
    this.messages = [];
    this.markedMessageIds.clear();

    try {
      const chatId = await this.firebaseService.createOrGetChat(this.visitKey);

      this.stopListening = this.firebaseService.listenForChatMessages(chatId, message => {
        const index = this.messages.findIndex(item => item.id === message.id);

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
    return String(msg.senderId) === String(this.senderId) && msg.senderRole === 'DOCTOR';
  }

  async sendMessage(): Promise<void> {
    const message = this.messageText.trim();
    const doctorId = String(this.call?.doctorId || '').trim();

    if (!message) return;

    if (!this.visitKey || !doctorId) {
      console.error('Visit Key or Doctor ID missing');
      return;
    }

    try {
      await this.firebaseService.sendChatMessage(this.visitKey, doctorId, 'DOCTOR', message);
      this.messageText = '';
    } catch (error) {
      console.error('Message sending failed:', error);
    }
  }

  async editMessage(msg: any): Promise<void> {
    const newMessage = window.prompt('Edit your message:', msg.message);
    if (newMessage === null || !newMessage.trim()) return;

    try {
      await this.firebaseService.editChatMessage(this.visitKey, msg.id, newMessage.trim());
    } catch (error) {
      console.error('Message edit failed:', error);
    }
  }

  async deleteMessage(msg: any): Promise<void> {
    if (!window.confirm('Are you sure you want to delete this message?')) return;

    try {
      await this.firebaseService.deleteChatMessage(this.visitKey, msg.id);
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