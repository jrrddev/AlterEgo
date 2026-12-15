import type { Metadata } from 'next';
import { LoginClientUI } from './LoginClientUI';

export const metadata: Metadata = {
  title: 'Login',
  description:
    'Sign in to your AlterEgo account to chat with adaptive AI personalities.',
};

export default function LoginPage() {
  return <LoginClientUI />;
}
