import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-loading',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './loading.component.html',
  styleUrls: ['./loading.component.scss'],
})
export class LoadingComponent {
  @Input() type: 'spinner' | 'skeleton' | 'cards' | 'table' | 'text' = 'spinner';
  @Input() count = 3;

  arr(n: number): number[] {
    return Array.from({ length: n }, (_, i) => i);
  }
}