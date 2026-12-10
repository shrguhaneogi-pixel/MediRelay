'use client';

import { useEffect, useRef, useState } from 'react';
import { KeyRound, LogOut, UserCheck } from 'lucide-react';
import { useDialogEscape } from '@/hooks/use-dialog-escape';
import type { SessionUser, UserRole } from '@/lib/auth';

interface SessionState {
  authenticated: boolean;
  user: SessionUser | null;
  passcodeRequired: boolean;
}

const ROLE_OPTIONS: Array<{ role: UserRole; label: string }> = [
  { role: 'ops_lead', label: 'Ops Lead' },
  { role: 'analyst', label: 'Analyst' },
  { role: 'viewer', label: 'Viewer' },
];

export function SessionAuthControl(): React.ReactElement {
  const [session, setSession] = useState<SessionState | null>(null);
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [passcode, setPasscode] = useState<string>('');
  const [busy, setBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useDialogEscape(menuOpen, () => setMenuOpen(false));

  useEffect(() => {
    if (!menuOpen) {
      return undefined;
    }
    function handlePointerDown(event: PointerEvent): void {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setMenuOpen(false);
      }
    }
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [menuOpen]);

  useEffect(() => {
    let active = true;
    void fetch('/api/auth/session')
      .then((res) => (res.ok ? (res.json() as Promise<SessionState>) : null))
      .then((data) => {
        if (active && data) {
          setSession(data);
        }
      })
      .catch(() => {
        // Ignore transient network errors on initial session check
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSignIn(role: UserRole): Promise<void> {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/auth/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role,
          passcode: passcode.trim() ? passcode.trim() : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? `Sign-in failed (${res.status})`);
        return;
      }
      const refresh = await fetch('/api/auth/session');
      if (refresh.ok) {
        const refreshed = (await refresh.json()) as SessionState;
        setSession(refreshed);
      }
      setMenuOpen(false);
      setPasscode('');
    } catch {
      setError('Unable to reach session endpoint');
    } finally {
      setBusy(false);
    }
  }

  async function handleSignOut(): Promise<void> {
    setBusy(true);
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
      setSession((prev) =>
        prev
          ? { ...prev, authenticated: false, user: null }
          : { authenticated: false, user: null, passcodeRequired: false }
      );
      setMenuOpen(false);
    } finally {
      setBusy(false);
    }
  }

  if (!session) {
    return <span className="sr-only">Checking session</span>;
  }

  if (session.authenticated && session.user) {
    return (
      <div className="inline-flex items-center gap-1.5 rounded-md border border-healthy/40 bg-healthy/10 px-2.5 py-1 text-xs font-medium text-healthy">
        <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{session.user.name}</span>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          disabled={busy}
          aria-label="Sign out"
          title="Sign out"
          className="ml-1 rounded p-0.5 text-healthy/80 hover:bg-healthy/20 hover:text-healthy"
        >
          <LogOut className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        aria-expanded={menuOpen}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1.5 rounded-md border border-signal/40 bg-signal/10 px-3 py-1.5 text-xs font-medium text-signal transition-colors hover:bg-signal/20"
      >
        <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
        Sign In
      </button>

      {menuOpen ? (
        <div
          role="dialog"
          aria-label="Sign in as clinical role"
          className="absolute right-0 z-40 mt-2 w-60 rounded-md border border-border bg-surface-elevated p-3 shadow-lg"
        >
          <p className="text-[11px] font-medium text-muted-foreground">
            Select RBAC Role
          </p>

          {session.passcodeRequired ? (
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Demo access passcode"
              aria-label="Demo access passcode"
              className="mt-2 w-full rounded border border-border bg-background px-2.5 py-1 text-xs text-foreground placeholder:text-muted-foreground"
            />
          ) : null}

          <div className="mt-2 flex flex-col gap-1.5">
            {ROLE_OPTIONS.map((opt) => (
              <button
                key={opt.role}
                type="button"
                disabled={busy}
                onClick={() => void handleSignIn(opt.role)}
                className="flex items-center justify-between rounded border border-border bg-background px-2.5 py-1.5 text-xs font-medium text-foreground hover:border-signal/50 hover:text-signal disabled:opacity-50"
              >
                <span>{opt.label}</span>
                <span className="font-mono text-[10px] text-muted-foreground">
                  {opt.role}
                </span>
              </button>
            ))}
          </div>

          {error ? (
            <p role="alert" className="mt-2 text-[11px] text-critical">
              {error}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
