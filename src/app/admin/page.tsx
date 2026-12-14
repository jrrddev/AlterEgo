import { supabase } from '@/lib/supabase';
import { getSession } from '@/lib/auth';
import { redirect } from 'next/navigation';
import { AdminClientUI, AppUser } from './AdminClientUI';

export default async function AdminPage() {
  const session = await getSession();

  if (!session) {
    redirect('/login');
  }

  const { data: currentUser } = await supabase
    .from('app_users')
    .select('id, username, role')
    .eq('id', session.userId)
    .single();

  if (!currentUser) {
    redirect('/login');
  }

  if (currentUser.role !== 'admin') {
    redirect('/chat');
  }

  // Fetch users securely server-side without exposing password hashes/values
  const { data: users, error } = await supabase
    .from('app_users')
    .select('id, username, role, messages_sent, message_limit, created_at')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch users', error);
  }

  return (
    <AdminClientUI
      initialUsers={(users || []) as AppUser[]}
      currentAdminId={currentUser.id}
      currentUsername={currentUser.username}
    />
  );
}
