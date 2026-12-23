import { inject, Injectable, signal } from '@angular/core';
import { GHOService } from '../services/ghosrvs';

export interface AppTab {
  id: string;
  label: string;
  path: string;
  icon?: string;
  closable?: boolean;
}

export const DEFAULT_TAB_ID = 'dashboard';

@Injectable({ providedIn: 'root' })
export class TabsService {
  private srv = inject(GHOService);

  tabs = signal<AppTab[]>([this.defaultTab()]);
  activeTabId = signal<string | null>(DEFAULT_TAB_ID);

  /** Home page of the signed-in user (srv.home, quotes and slashes removed). */
  homePath(): string {
    return String(this.srv.home ?? '')
      .replace(/^["']|["']$/g, '')
      .split('?')[0]
      .replace(/^\/+|\/+$/g, '') || DEFAULT_TAB_ID;
  }

  /** The fixed first tab; its path is read each time, so it follows the user who is signed in now. */
  defaultTab(): AppTab {
    return { id: DEFAULT_TAB_ID, label: 'Dashboard', path: this.homePath(), icon: 'dashboard', closable: false };
  }

  /** After login: point the Dashboard tab at this user's home page. */
  refreshDefault(): void {
    const home = this.defaultTab();
    this.tabs.update(list => {
      const rest = list.filter(t => t.id !== DEFAULT_TAB_ID);
      return [home, ...rest];
    });
  }

  addTab(tab: AppTab): void {
    if (!this.tabs().some(t => t.id === tab.id)) {
      this.tabs.update(list => [...list, tab]);
    }
    this.activeTabId.set(tab.id);
  }

  clearTabs(): void {
    this.tabs.set([this.defaultTab()]);
    this.activeTabId.set(DEFAULT_TAB_ID);
  }

  removeTab(id: string): void {
    const current = this.tabs();
    const index = current.findIndex(t => t.id === id);
    if (index < 0 || current[index].closable === false) return;

    const updated = current.filter(t => t.id !== id);
    this.tabs.set(updated);

    if (this.activeTabId() === id) {
      const next = updated[index] ?? updated[index - 1] ?? updated[0] ?? null;
      this.activeTabId.set(next?.id ?? null);
    }
  }

  setActive(id: string): void {
    this.activeTabId.set(id);
  }

  activeTab(): AppTab | null {
    return this.tabs().find(t => t.id === this.activeTabId()) ?? null;
  }
}
