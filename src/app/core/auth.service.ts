import { Injectable, computed, signal } from '@angular/core';

export type LoginRole = 'user' | 'superuser';

export type AuthSession = {
  username: string;
  role: LoginRole;
};

const SESSION_KEY = 'salebill.auth.session';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly sessionSignal = signal<AuthSession | null>(this.loadSession());

  readonly session = computed(() => this.sessionSignal());
  readonly isLoggedIn = computed(() => this.sessionSignal() !== null);
  readonly currentUsername = computed(() => this.sessionSignal()?.username ?? '');
  readonly currentRole = computed(() => this.sessionSignal()?.role ?? null);

  login(username: string, role: LoginRole, password: string): boolean {
    const normalizedUser = username.trim();
    if (!normalizedUser || !password.trim()) {
      return false;
    }

    const session: AuthSession = {
      username: normalizedUser,
      role
    };

    this.sessionSignal.set(session);
    this.persistSession(session);
    return true;
  }

  logout(): void {
    this.sessionSignal.set(null);
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore storage errors
    }
  }

  private loadSession(): AuthSession | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<AuthSession> | null;
      if (!parsed?.username) return null;
      const role: LoginRole = parsed.role === 'superuser' ? 'superuser' : 'user';
      return { username: parsed.username, role };
    } catch {
      return null;
    }
  }

  private persistSession(session: AuthSession): void {
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    } catch {
      // ignore storage errors
    }
  }
}
