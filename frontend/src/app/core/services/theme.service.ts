import { Injectable } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class ThemeService {
	private theme: 'clair' | 'sombre' = 'clair';

	initTheme(): void {
		this.theme = localStorage.getItem('ts_theme') === 'sombre' ? 'sombre' : 'clair';
		document.documentElement.setAttribute('data-theme', this.theme);
	}

	getTheme(): 'clair' | 'sombre' {
		return this.theme;
	}

	isDark(): boolean {
		return this.theme === 'sombre';
	}

	toggleTheme(): void {
		this.theme = this.isDark() ? 'clair' : 'sombre';
		localStorage.setItem('ts_theme', this.theme);
		document.documentElement.setAttribute('data-theme', this.theme);
	}
}
