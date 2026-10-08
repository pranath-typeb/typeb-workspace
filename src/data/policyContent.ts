// Long-form content for the seeded policies, kept apart from data/policies.ts because that store is
// replaced by the Supabase `policies` rows (title/body/version only). Policies added in Manage that
// have no entry here simply render their summary text.

export interface PolicySection {
  heading: string
  body?: string
  bullets?: string[]
}

export interface PolicyContent {
  highlights: { label: string; value: string }[]
  sections: PolicySection[]
  changes: { version: string; date: string; note: string }[]
  related: { label: string; to: string }[]
  // Which live panel the reading page shows in its side rail.
  live?: 'leave' | 'remote'
}

export const policyContent: Record<string, PolicyContent> = {
  pl1: {
    highlights: [
      { label: 'Applies to', value: 'Everyone at Type B' },
      { label: 'Report concerns to', value: 'People team or your manager' },
      { label: 'Retaliation', value: 'Never tolerated' },
    ],
    sections: [
      { heading: 'Purpose', body: 'This code sets the standard of professional behavior expected of everyone at Type B — employees, contractors and partners — in every interaction with colleagues, clients and the public.' },
      { heading: 'How we work', bullets: ['Treat people with respect, regardless of role, background or location.', 'Be honest — in timesheets, expenses, estimates and client communication.', 'Take accountability: raise problems early and own the follow-through.', 'Protect client and colleague confidentiality.'] },
      { heading: 'Conflicts of interest', body: 'Disclose any outside work, investment or relationship that could affect your judgment at Type B to your manager before taking it on. Gifts above a nominal value from clients or suppliers must be declined or declared.' },
      { heading: 'Speaking up', body: 'If you see or experience behavior that breaks this code, tell your manager or the People team. Reports are handled confidentially and no one is penalised for raising a concern in good faith.' },
    ],
    changes: [
      { version: 'v3.1', date: '2026-06-01', note: 'Added the conflicts-of-interest section and clarified the speaking-up process.' },
      { version: 'v3.0', date: '2025-11-12', note: 'Rewritten in plain language; merged the old anti-harassment addendum.' },
    ],
    related: [{ label: 'Acceptable Use & Security Policy', to: '/hr/policies/pl3' }],
  },
  pl2: {
    live: 'leave',
    highlights: [
      { label: 'Approval', value: 'Line Manager + HR/Admin' },
      { label: 'Notice for 3+ days', value: '2 weeks' },
      { label: 'Carry-over', value: 'Up to 5 days' },
      { label: 'LIEU days', value: 'Taken within 90 days' },
    ],
    sections: [
      { heading: 'Paid time off (PTO)', body: 'PTO accrues monthly from your start date and runs on a 12-month cycle anchored to your join-date anniversary. You can request PTO as full or half days.' },
      { heading: 'Approvals', body: 'Every request goes through two tracks: your Line Manager confirms the work cover, and HR/Admin confirms the balance and policy fit. A request is approved only when both tracks approve; a rejection on either track declines it.' },
      { heading: 'Sick leave', bullets: ['Tell your manager as early as you can on the first day.', 'A medical note is needed for absences of 3 or more consecutive days.', 'Sick days do not reduce your PTO balance.'] },
      { heading: 'LIEU days', body: 'LIEU days are granted when you work on a public holiday or weekend at the company’s request. They are requested the same way as PTO and should be used within 90 days of being granted.' },
      { heading: 'Public holidays', body: 'Public holidays follow your jurisdiction’s calendar. If you are required to work on one, the day is accrued back to you as an Accrued Public Holiday.' },
      { heading: 'Carry-over and unpaid leave', body: 'Up to 5 unused PTO days carry into the next cycle; the rest lapse. Unpaid time off needs HR approval and reduces pay for the period in proportion to the days taken.' },
    ],
    changes: [
      { version: 'v2.0', date: '2026-08-15', note: 'Introduced dual Line Manager + HR/Admin approval and LIEU tracking.' },
      { version: 'v1.3', date: '2026-01-08', note: 'Raised the carry-over limit from 3 to 5 days.' },
    ],
    related: [
      { label: 'My Leave', to: '/hr/leave' },
      { label: 'Company holidays', to: '/hr/holidays' },
    ],
  },
  pl3: {
    highlights: [
      { label: 'Passwords', value: 'Manager + 2-step sign-in' },
      { label: 'Lost device', value: 'Report within 1 hour' },
      { label: 'Security incident', value: 'Report immediately' },
    ],
    sections: [
      { heading: 'Company devices', bullets: ['Keep laptops encrypted, locked when unattended and updated within a week of patches.', 'Do not install software that bypasses security controls.', 'Return all devices when you leave.'] },
      { heading: 'Accounts and passwords', bullets: ['Use the company password manager; never reuse passwords across services.', 'Two-step sign-in is mandatory on every work account.', 'Never share credentials — not even with colleagues or IT.'] },
      { heading: 'Handling data', body: 'Client and employee data stays in approved systems. Do not copy it to personal email, chat, or unmanaged cloud storage. Share the minimum needed, with the minimum people.' },
      { heading: 'Reporting an incident', body: 'If you lose a device, click something suspicious, or think an account is compromised, report it at once to your manager and the People team. Reporting quickly is always better than reporting perfectly.' },
    ],
    changes: [
      { version: 'v1.4', date: '2026-05-20', note: 'Made two-step sign-in mandatory and added the 1-hour lost-device rule.' },
      { version: 'v1.3', date: '2025-12-02', note: 'Added guidance on handling client data in chat tools.' },
    ],
    related: [
      { label: 'Code of Conduct', to: '/hr/policies/pl1' },
      { label: 'Remote Work Policy', to: '/hr/policies/pl5' },
    ],
  },
  pl5: {
    live: 'remote',
    highlights: [
      { label: 'Core hours', value: '11:00 – 15:00 your time' },
      { label: 'Equipment stipend', value: 'One-off home-office allowance' },
      { label: 'Working abroad', value: 'Needs HR approval' },
    ],
    sections: [
      { heading: 'Core hours', body: 'Be reachable during core hours (11:00–15:00 in your own timezone) so teammates can plan meetings. Outside core hours, work when it suits you, within your agreed schedule.' },
      { heading: 'Equipment', body: 'New starters receive a one-off home-office stipend for a desk setup. Equipment bought with the stipend belongs to you; company laptops stay with the company.' },
      { heading: 'Security at home', bullets: ['Use a password-protected home network (WPA2 or newer).', 'Lock your screen whenever you step away.', 'No work on public Wi-Fi without the company VPN.'] },
      { heading: 'Working from another country', body: 'You may work from another country for up to 4 weeks a year with your manager’s and HR’s approval, because tax and employment rules change by location.' },
      { heading: 'Staying connected', body: 'Keep your calendar and timesheet current so teammates can see your availability, and turn up on camera for team rituals when asked.' },
    ],
    changes: [
      { version: 'v2.2', date: '2026-07-10', note: 'Added the working-abroad allowance and the VPN requirement.' },
      { version: 'v2.1', date: '2026-02-18', note: 'Defined core hours as 11:00–15:00 local time.' },
    ],
    related: [
      { label: 'Acceptable Use & Security Policy', to: '/hr/policies/pl3' },
      { label: 'Time off', to: '/hr/leave' },
    ],
  },
}
