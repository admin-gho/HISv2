// session.service.ts
import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class SessionService {
  set(key: string, value: any): void {
    sessionStorage.setItem(key, JSON.stringify(value));
  }

  role = signal(sessionStorage.getItem('rol'));

  setRole(role: string) {
    sessionStorage.setItem('rol', role);
    this.role.set(role);
  }
  

  get<T>(key: string): T | null {
    try{
    const item = sessionStorage.getItem(key);
    return item ? JSON.parse(item) as T : null;
    }
    catch (error) {}
    return "" as T;
  }

  remove(key: string): void {
    sessionStorage.removeItem(key);
  }

  clear(): void {

     //sessionStorage.clear();
  }
}
