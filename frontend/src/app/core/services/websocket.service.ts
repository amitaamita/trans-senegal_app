import { Injectable } from '@angular/core';
import { Client, IMessage } from '@stomp/stompjs';
import SockJS from 'sockjs-client';
import { Observable, ReplaySubject, switchMap } from 'rxjs';

export interface PositionMessage {
	trajetId: number;
	latitude: number;
	longitude: number;
	timestamp: string;
}

@Injectable({ providedIn: 'root' })
export class WebsocketService {
	private readonly client = new Client({
		webSocketFactory: () => new SockJS('http://localhost:8080/ws'),
		reconnectDelay: 5000,
	});
	private readonly connected = new ReplaySubject<void>(1);

	constructor() {
		this.client.onConnect = () => this.connected.next();
	}

	connect(): void {
		if (this.client.active) return;
		this.client.connectHeaders = {
			Authorization: `Bearer ${localStorage.getItem('ts_token') ?? ''}`,
		};
		this.client.activate();
	}

	subscribeToTrajet(trajetId: number): Observable<PositionMessage> {
		return this.connected.pipe(switchMap(() => new Observable<PositionMessage>(observer => {
			const subscription = this.client.subscribe(`/topic/positions/${trajetId}`, (message: IMessage) => {
				observer.next(JSON.parse(message.body) as PositionMessage);
			});
			return () => subscription.unsubscribe();
		})));
	}
}
