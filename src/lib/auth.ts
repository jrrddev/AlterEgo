import 'server-only';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { getJwtSecretKey } from '@/lib/jwtSecret';
import { selectSafeUserById } from '@/lib/userQueries';

export interface SessionPayload {
  userId: string;
  username: string;
  role: 'admin' | 'user';
  messageLimit: number;
  sessionVersion?: number;
}

export async function encrypt(payload: SessionPayload) {
  return await new SignJWT(payload as unknown as Record<string, unknown>)
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecretKey());
}

export async function decrypt(input: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(input, getJwtSecretKey(), {
      algorithms: ['HS256'],
    });
    return payload as unknown as SessionPayload;
  } catch {
    return null;
  }
}

export async function getSession() {
  const cookieStore = await cookies();
  const session = cookieStore.get('session')?.value;
  if (!session) return null;
  return await decrypt(session);
}

export function isSessionVersionValid(
  session: SessionPayload,
  userRecord: Record<string, unknown>
): boolean {
  if ('session_version' in userRecord && typeof userRecord.session_version === 'number') {
    return userRecord.session_version === (session.sessionVersion ?? 1);
  }
  return true;
}

export async function getVerifiedUser(): Promise<{
  session: SessionPayload;
  user: Record<string, unknown>;
} | null> {
  const session = await getSession();
  if (!session || typeof session.userId !== 'string' || !session.userId) {
    return null;
  }

  const user = await selectSafeUserById(session.userId);
  if (!user || !isSessionVersionValid(session, user)) {
    return null;
  }

  return { session, user };
}

export async function setSession(payload: SessionPayload) {
  const encryptedSession = await encrypt(payload);
  const cookieStore = await cookies();
  cookieStore.set('session', encryptedSession, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 7 * 24 * 60 * 60, // 1 week
  });
}

export async function clearSession() {
  const cookieStore = await cookies();
  cookieStore.delete('session');
}
