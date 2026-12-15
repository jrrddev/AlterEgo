import type { Metadata } from 'next';
import { getVerifiedUser } from '@/lib/auth';
import { hydrateAdminUsers } from '@/lib/adminHydration';
import { selectAllSafeUsers } from '@/lib/userQueries';
import { redirect } from 'next/navigation';
import { AdminClientUI } from './AdminClientUI';

export const metadata: Metadata = {
  title: 'Admin',
};

export default async function AdminPage() {
  const verified = await getVerifiedUser();

  if (!verified) {
    redirect('/login');
  }

  const currentUser = verified.user;
  if (currentUser.role !== 'admin') {
    redirect('/chat');
  }

  // Fetch users securely server-side without selecting password hashes
  const { data: users, error } = await selectAllSafeUsers();

  if (error) {
    console.error('Failed to fetch users', error);
  }

  const hydratedUsers = await hydrateAdminUsers(users);

  return (
    <AdminClientUI
      initialUsers={hydratedUsers}
      currentAdminId={String(currentUser.id)}
      currentUsername={String(currentUser.username ?? '')}
    />
  );
}
