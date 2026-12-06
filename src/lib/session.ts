import { webStorage } from '@/lib/persist-storage';

/** Stable pseudonymous session id, persisted in localStorage (web analog of expo-secure-store). */
const SESSION_KEY = 'smb_session_id';

/** When storage is blocked the id lives in memory, so it stays the same for the whole page. */
export function getOrCreateSessionId(): string {
  const storage = webStorage();
  const existing = storage.getItem(SESSION_KEY) as string | null;
  if (existing) {
    return existing;
  }
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : `sess_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
  void storage.setItem(SESSION_KEY, id);
  return id;
}
