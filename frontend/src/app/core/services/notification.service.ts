import { Injectable } from '@angular/core';
import { BehaviorSubject } from 'rxjs';

export interface Toast {
	id: number;
	type: 'success' | 'error' | 'warning' | 'info';
	message: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
	private nextId = 0;
	private readonly toastSubject = new BehaviorSubject<Toast[]>([]);
	readonly toasts$ = this.toastSubject.asObservable();

	success(message: string): void { this.add('success', message); }
	error(message: string): void { this.add('error', message); }
	warning(message: string): void { this.add('warning', message); }
	info(message: string): void { this.add('info', message); }

	dismiss(id: number): void {
		this.toastSubject.next(this.toastSubject.value.filter(t => t.id !== id));
	}

	private add(type: Toast['type'], message: string, duration = 4000): void {
		const id = ++this.nextId;
		this.toastSubject.next([...this.toastSubject.value, { id, type, message }]);
		setTimeout(() => this.dismiss(id), duration);
	}
}
