import { Injectable, OnDestroy } from '@angular/core';
import { Client, Message } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Observable, Subject } from 'rxjs';
import { ApiService } from './api.service';

export interface PositionMessage { type?: 'POSITION' | 'STOPPED'; latitude?: number; longitude?: number; trajetId: number; timestamp: string; }

@Injectable({ providedIn: 'root' })
export class WebsocketService implements OnDestroy {
  constructor(private api: ApiService) {}

  private client: Client | null = null;
  private positionSubjects: Map<number, Subject<PositionMessage>> = new Map();

  connect(): void {
    if (this.client?.active) return;
    const token = localStorage.getItem('ts_token');
    this.client = new Client({
      webSocketFactory: () => new SockJS('http://localhost:8080/ws'),
      connectHeaders: { Authorization: `Bearer ${token ?? ''}` },
      onConnect: () => {
        console.log('WebSocket connecté');
        for (const [trajetId, subject] of this.positionSubjects) {
          this.subscribe(trajetId, subject);
        }
        if (this.allPositionsSubject) {
          this.client?.subscribe('/topic/positions', (message: Message) => {
            this.allPositionsSubject?.next(JSON.parse(message.body));
          });
        }
      },
      onDisconnect: () => console.log('WebSocket déconnecté')
    });
    this.client.activate();
  }

  private allPositionsSubject: Subject<any> | null = null;

  subscribeToAllPositions(): Subject<any> {
    if (!this.allPositionsSubject) {
      this.allPositionsSubject = new Subject<any>();
      if (this.client?.connected) {
        this.client.subscribe('/topic/positions', (message: Message) => {
          this.allPositionsSubject?.next(JSON.parse(message.body));
        });
      }
    }
    return this.allPositionsSubject;
  }

  subscribeToTrajet(trajetId: number): Subject<PositionMessage> {
    if (!this.positionSubjects.has(trajetId)) {
      const sub = new Subject<PositionMessage>();
      this.positionSubjects.set(trajetId, sub);
      if (this.client?.connected) this.subscribe(trajetId, sub);
    }
    return this.positionSubjects.get(trajetId)!;
  }

  sendPosition(trajetId: number, latitude: number, longitude: number): Observable<{ latitude: number; longitude: number }> {
    return this.api.post<{ latitude: number; longitude: number }>('/position', { trajetId, latitude, longitude });
  }

  private subscribe(trajetId: number, subject: Subject<PositionMessage>): void {
    this.client?.subscribe(`/topic/positions/${trajetId}`, (message: Message) => {
      subject.next(JSON.parse(message.body));
    });
  }

  ngOnDestroy(): void {
    this.client?.deactivate();
  }
}