import { getSession } from '@/lib/auth';
import { HomepageClient } from '@/components/home/HomepageClient';

export default async function HomePage() {
  const session = await getSession();

  return (
    <HomepageClient
      isAuthenticated={Boolean(session)}
      userRole={session?.role ?? null}
    />
  );
}
