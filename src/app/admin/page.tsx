import type { Metadata } from 'next';
import { supabase } from '@/lib/supabase';
import { getSession } from '@/lib/auth';
import { hydrateAdminUsers } from '@/app/actions';
import { redirect } from 'next/navigation';
import { AdminClientUI } from './AdminClientUI';

export const metadata: Metadata = {
  title: 'Admin',
};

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

  // Fetch users securely server-side and hydrate daily message + voice quotas
  const { data: users, error } = await supabase
    .from('app_users')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Failed to fetch users', error);
  }

  const hydratedUsers = await hydrateAdminUsers(
    (users || []) as Record<string, unknown>[]
  );

  return (
    <AdminClientUI
      initialUsers={hydratedUsers}
      currentAdminId={currentUser.id}
      currentUsername={currentUser.username}
    />
  );
}
