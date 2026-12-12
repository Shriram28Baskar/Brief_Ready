import type { Metadata } from 'next';
import { FillForm } from '@/ui/FillForm';

// The client clarification link (Round 3 improvement 2). Static: the questions arrive in the URL
// after the #, which the browser never sends here, and the answers leave only when the client
// copies or shares them. The page uses no request data, so it is prerendered (cacheComponents).

export const metadata: Metadata = {
  title: 'A few questions about your project · BriefReady',
  description: 'Answer the open questions about your project. Your answers stay on this device until you send them.',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function FillPage() {
  return <FillForm />;
}
