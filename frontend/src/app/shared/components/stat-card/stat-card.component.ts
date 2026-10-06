import { Component, Input, OnChanges, SimpleChanges, ElementRef, ViewChild, afterNextRender, inject } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-stat-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './stat-card.component.html',
  styleUrls: ['./stat-card.component.scss'],
})
export class StatCardComponent implements OnChanges {
  @Input() icon = 'analytics';
  @Input() value = 0;
  @Input() label = '';
  @Input() color: 'primary' | 'secondary' | 'accent' | 'info' = 'primary';
  @Input() prefix = '';
  @Input() suffix = '';
  @Input() delay = 0;

  displayValue = '0';
  private el = inject(ElementRef);

  ngOnChanges(_changes: SimpleChanges): void {
    afterNextRender(() => {
      this.animateCounter(this.value);
    });
  }

  private animateCounter(target: number): void {
    const duration = 1500;
    const startTime = performance.now() + this.delay;
    const startVal = 0;

    const step = (currentTime: number) => {
      const elapsed = currentTime - startTime;
      if (elapsed < 0) {
        requestAnimationFrame(step);
        return;
      }
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + (target - startVal) * eased);
      this.displayValue = this.prefix + current.toLocaleString('fr-FR') + this.suffix;

      if (progress < 1) {
        requestAnimationFrame(step);
      }
    };

    requestAnimationFrame(step);
  }
}
