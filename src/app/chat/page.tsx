import type { Metadata } from 'next';
import { getVerifiedUser } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { ensureDailyMessageQuota } from '@/lib/quotaReset';
import { getVoiceV1Quota } from '@/lib/voiceQuota';
import ChatClientUI from '../ChatClientUI';

export const metadata: Metadata = {
  title: 'Chat',
};

export default async function ChatPage() {
  const verified = await getVerifiedUser();

  if (!verified) {
    redirect('/login');
  }

  const { session, user } = verified;
  const dailyQuota = await ensureDailyMessageQuota(session.userId, user, {
    skipCookieCheck: false,
  });
  const usage = {
    sent: dailyQuota.messagesSent,
    limit: Number(user.message_limit ?? 0),
  };
  const hasServerVoicePreference = typeof user.voice_muted === 'boolean';
  const initialVoiceMuted = hasServerVoicePreference
    ? (user.voice_muted as boolean)
    : true;
  const initialVoiceQuota = await getVoiceV1Quota(session.userId, user);

  return (
    <ChatClientUI
      key={session.userId}
      userId={session.userId}
      initialUsage={usage}
      initialQuotaDay={dailyQuota.dayKey}
      initialVoiceQuota={initialVoiceQuota}
      userRole={user.role === 'admin' ? 'admin' : 'user'}
      username={String(user.username ?? session.username)}
      createdAt={typeof user.created_at === 'string' ? user.created_at : undefined}
      initialVoiceMuted={initialVoiceMuted}
      hasServerVoicePreference={hasServerVoicePreference}
    />
  );
}
