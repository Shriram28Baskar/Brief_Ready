/** Sample requests (invented; no real client text). Spec §11 / Appendix A. */
import type { ProjectType } from '@/core/types';

export interface Sample {
  id: string;
  label: string;
  text: string;
  projectType: ProjectType | 'auto';
  chat: boolean;
  clientSpeaker?: string;
}

export const SAMPLES: readonly Sample[] = [
  { id: 'a', label: 'Vague website', text: 'Build a modern website quickly.', projectType: 'auto', chat: false },
  { id: 'b', label: 'Hinglish', text: 'ek simple site chahiye, jaldi', projectType: 'auto', chat: false },
  {
    id: 'c',
    label: 'WhatsApp chat',
    text: [
      '[03/12/26, 10:01:05] Meera: Hi! We need a landing page for our pottery workshop',
      '[03/12/26, 10:02:11] Arjun: Sure, I can do it for ₹15k',
      '[03/12/26, 10:03:40] Meera: budget is 20k. 1 page only, no blog. Photos we will send.',
    ].join('\n'),
    projectType: 'auto',
    chat: true,
    clientSpeaker: 'Meera',
  },
  {
    id: 'd',
    label: 'Dashboard',
    text: 'Need a Power BI dashboard for our sales data, easy to understand, showing all critical parameters. Managers only.',
    projectType: 'auto',
    chat: false,
  },
  {
    id: 'e',
    label: 'Well specified',
    text:
      'We need a website for our bakery with 5 pages, an online menu and a contact form. I will provide the content and photos. ' +
      'Deadline 20 Dec 2026, budget ₹40,000, 2 revisions. Build it in WordPress. Done means live on our domain.',
    projectType: 'auto',
    chat: false,
  },
];
