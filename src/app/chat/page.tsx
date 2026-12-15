import type { Metadata } from 'next';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ensureDailyMessageQuota } from '@/lib/quotaReset';
import { getVoiceV1Quota } from '@/lib/voiceQuota';
import ChatClientUI from '../ChatClientUI';

export const metadata: Metadata = {
  title: 'Chat',
};

export default async function ChatPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const { data: user } = await supabase
    .from('app_users')
    .select('*')
    .eq('id', session.userId)
    .single();

  if (!user) {
    redirect('/login');
  }

  const userRecord = user as Record<string, unknown>;
  const dailyQuota = await ensureDailyMessageQuota(session.userId, userRecord, {
    skipCookieCheck: false,
  });
  const usage = { sent: dailyQuota.messagesSent, limit: user.message_limit };
  const hasServerVoicePreference = typeof user.voice_muted === 'boolean';
  const initialVoiceMuted = hasServerVoicePreference ? user.voice_muted : true;
  const initialVoiceQuota = await getVoiceV1Quota(session.userId, userRecord);

  return (
    <ChatClientUI
      key={session.userId}
      userId={session.userId}
      initialUsage={usage}
      initialQuotaDay={dailyQuota.dayKey}
      initialVoiceQuota={initialVoiceQuota}
      userRole={user.role as 'admin' | 'user'}
      username={user.username}
      createdAt={typeof user.created_at === 'string' ? user.created_at : undefined}
      initialVoiceMuted={initialVoiceMuted}
      hasServerVoicePreference={hasServerVoicePreference}
    />
  );
}
