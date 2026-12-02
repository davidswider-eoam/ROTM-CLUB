import React from 'react';

// Short, plain-language staff guide. Keep each step to one line.
const sections: { icon: string; title: string; when: string; steps: string[] }[] = [
  {
    icon: '📅',
    title: 'Start of each month',
    when: 'First thing every month',
    steps: [
      'Pick the month at the top of the Dashboard.',
      'Catalog tab: fill in the artist, album, and cost. "Suggested" tells you how many records to order.',
      'Action Center: if a red "wrong end month" box appears, click Review & Fix.',
    ],
  },
  {
    icon: '📦',
    title: 'Shipping (3, 6 & 12-month subs)',
    when: 'Monthly subs are shipped from BigCommerce as usual, not here.',
    steps: [
      'Click 📦 Export Clean Batch → upload the file to Pirate Ship.',
      'In Pirate Ship use: Box, 13×13×1 in, 1 lb 4 oz, USPS Media Mail. Buy labels.',
      'In Pirate Ship, download the shipments file (it includes tracking numbers).',
      'Back here, click 📥 Import Pirate Ship Results → check the list → Mark Shipped.',
    ],
  },
  {
    icon: '⭐',
    title: 'Subscribers with notes or flags',
    when: 'These are left out of the Clean Batch on purpose.',
    steps: [
      'Read the yellow note on their row.',
      'New address? Open them (View) → Ship-To Address Override → Save Address.',
      'When they look right, click + Add to Export.',
      'Click ⭐ Export Attention Batch → Pirate Ship → then import results like above.',
    ],
  },
  {
    icon: '📧',
    title: 'Renewals',
    when: 'Once a month',
    steps: [
      'Action Center → Renewal Outreach → pick Ending This Month or Ended Last Month.',
      'Click ✉️ Open Email. People who already renewed are left out automatically.',
      'Print Golden Tickets and slip them in each final-month package.',
    ],
  },
  {
    icon: '🏪',
    title: 'In-store pickups',
    when: 'Whenever someone picks up',
    steps: [
      'Check the box next to their name on the Dashboard.',
      'Contacts tab → Copy Pickup Emails to tell everyone the record is in.',
    ],
  },
  {
    icon: '➕',
    title: 'Adding a subscriber',
    when: 'New order that isn\'t in the app yet',
    steps: [
      'Click + Add Sub. Pick the type and start month; the end month fills in by itself.',
      'Notes = permanent. Monthly Note = this month only.',
    ],
  },
  {
    icon: '🛟',
    title: 'If something goes wrong',
    when: 'Boxes checked or unchecked by mistake',
    steps: [
      'Settings → Daily Backups → pick an earlier day → Preview → Restore.',
      'The History tab shows every change and who made it.',
    ],
  },
  {
    icon: '👤',
    title: 'Staff logins (owner only)',
    when: 'There is no public sign-up. Only the owner can add people.',
    steps: [
      'Add: open supabase.com/dashboard/project/vnudfpwwjzyuodomouiz/auth/users → Add user → Create new user.',
      'Enter their email and a password, leave "Auto Confirm User" checked → Create user.',
      'Give them the email and password. They can change it with "Reset" on the login screen.',
      'Remove: same page → ⋯ next to their name → Delete user. Do this the day someone leaves.',
    ],
  },
];

export const HowToGuide: React.FC = () => (
  <div style={{ maxWidth: 820, margin: '0 auto', padding: '28px 24px 80px' }}>
    <h1 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 900 }}>How-To Guide</h1>
    <p style={{ margin: '0 0 24px', color: 'var(--text3)', fontSize: 13 }}>
      The short version. Every button that changes data shows you a preview first.
    </p>

    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 16 }}>
      {sections.map(s => (
        <div key={s.title} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '16px 18px' }}>
          <div style={{ fontWeight: 800, fontSize: 15 }}>{s.icon} {s.title}</div>
          <div style={{ fontSize: 11, color: 'var(--text3)', margin: '2px 0 10px' }}>{s.when}</div>
          <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, lineHeight: 1.6, color: 'var(--text2)' }}>
            {s.steps.map(step => <li key={step}>{step}</li>)}
          </ol>
        </div>
      ))}
    </div>
  </div>
);

export default HowToGuide;
