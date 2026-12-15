import type { Metadata } from 'next';
import { LegalPageShell } from '@/components/LegalPageShell';

export const metadata: Metadata = {
  title: 'Privacy Policy',
  description:
    'Learn how AlterEgo handles your account, messages, and preferences.',
};

export default function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      lastUpdated="December 15, 2026"
      summary="AlterEgo is built to be simple and respectful of your privacy. This policy explains in plain words what information we collect, how we use it, and the choices you have."
      activePage="privacy"
    >
      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          1. Information We Collect
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          We only collect the basic information needed to run AlterEgo and keep
          your workspace working properly:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300 leading-relaxed">
          <li>
            <span className="font-medium text-white">Account details:</span> Your
            username, password, basic account settings, and daily message and
            voice usage counts.
          </li>
          <li>
            <span className="font-medium text-white">Saved conversations:</span>{' '}
            The messages you send and the replies you receive, stored so you can
            continue your chats across visits.
          </li>
          <li>
            <span className="font-medium text-white">
              Display and voice preferences:
            </span>{' '}
            Your chosen theme, voice settings, speed, pitch, and chat box
            preferences saved on your device.
          </li>
          <li>
            <span className="font-medium text-white">Essential cookies:</span>{' '}
            Small browser files used solely to keep you signed in and manage
            daily usage resets. We do not use advertising or tracking cookies.
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          2. How We Use Your Information
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          We use your information only to provide and maintain AlterEgo,
          including:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300 leading-relaxed">
          <li>Signing you in and keeping your account secure.</li>
          <li>Generating chat replies and optional spoken voice playback.</li>
          <li>
            Saving your chat history and keeping your workspace preferences the
            way you set them.
          </li>
          <li>Applying fair daily usage limits and daily automatic resets.</li>
          <li>Keeping the site reliable and fixing issues when they come up.</li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          3. How Messages Are Processed
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          When you send a message or play a spoken reply, your message text is
          sent securely to trusted outside service partners solely to create the
          chat reply or spoken audio. We never sell your personal information or
          chat history, and we do not show third-party advertisements.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          4. Shared &amp; Test Accounts
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          AlterEgo is an independent personal project, and some visitors use
          shared or test accounts to try it out. If you sign in with a shared or
          test account, other people using that same account may be able to see
          or clear its saved chats. Please avoid entering sensitive personal,
          financial, medical, or confidential information in your messages.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          5. Your Choices &amp; Data Controls
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          You stay in control of your account and chat history at all times:
        </p>
        <ul className="list-disc pl-5 space-y-2 text-sm text-zinc-300 leading-relaxed">
          <li>
            Clear your chat history for a single persona from the chat workspace,
            or clear all saved chats at once inside Settings.
          </li>
          <li>
            Update your username or password anytime in Account Settings.
          </li>
          <li>Sign out whenever you finish using a shared device.</li>
          <li>
            Request full account or data removal by reaching out through{' '}
            <a
              href="https://jrrd.dev"
              target="_blank"
              rel="noopener noreferrer"
              className="text-white underline underline-offset-4 hover:text-zinc-300 transition-colors"
            >
              jrrd.dev
            </a>
            .
          </li>
        </ul>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          6. Children&apos;s Privacy
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          AlterEgo is not intended for children under 13 (or the minimum age
          required by law in your region). We do not knowingly collect personal
          information from children. If you believe a child has provided
          information here, please contact us so we can remove it.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          7. Changes to This Policy
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          We may update this Privacy Policy from time to time as AlterEgo
          improves. Whenever we make changes, we will post the updated version
          on this page and revise the date at the top.
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg sm:text-xl font-semibold text-white">
          8. Contact
        </h2>
        <p className="text-sm text-zinc-300 leading-relaxed">
          If you have any questions about this Privacy Policy or would like to
          request data removal, please get in touch at{' '}
          <a
            href="https://jrrd.dev"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline underline-offset-4 hover:text-zinc-300 transition-colors"
          >
            jrrd.dev
          </a>
          .
        </p>
      </section>
    </LegalPageShell>
  );
}
