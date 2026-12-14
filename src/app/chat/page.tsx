import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import ChatClientUI from '../ChatClientUI';

export default async function ChatPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const { data: user } = await supabase
    .from('app_users')
    .select('messages_sent, message_limit, role, username')
    .eq('id', session.userId)
    .single();

  if (!user) {
    redirect('/login');
  }

  const usage = { sent: user.messages_sent, limit: user.message_limit };

  return (
    <ChatClientUI
      initialUsage={usage}
      userRole={user.role as 'admin' | 'user'}
      username={user.username}
    />
  );
}
