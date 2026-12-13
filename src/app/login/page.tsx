import type { Metadata } from 'next';
import { LoginClientUI } from './LoginClientUI';

export const metadata: Metadata = {
  title: 'Sign In | AlterEgo AI',
  description:
    'Sign in to your AlterEgo account to chat with seven adaptive AI personalities.',
};

export default function LoginPage() {
  return <LoginClientUI />;
}
