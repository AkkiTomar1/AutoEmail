import { NavLink, Outlet } from 'react-router-dom';
import { FileText, History, Info, Mail, Send } from 'lucide-react';

const navItems = [
  { to: '/', label: 'Send Email', icon: Send, end: true },
  { to: '/templates', label: 'Templates', icon: FileText, end: false },
  { to: '/history', label: 'History', icon: History, end: false },
];

export function Layout() {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-white border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-blue-600 text-white flex items-center justify-center shadow-sm">
              <Mail className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-slate-900 tracking-tight text-lg leading-none block">
                AutoEmail
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Local Template Sender
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 sm:gap-2">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                <span className="hidden sm:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <div className="bg-blue-50 border-b border-blue-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex items-start sm:items-center gap-2.5 text-sm text-blue-900">
          <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5 sm:mt-0" />
          <p>
            <strong className="font-semibold">Gmail SMTP Mode:</strong> Sends
            directly from your Gmail using a Google App Password in{' '}
            <code className="px-1 py-0.5 rounded bg-blue-100 text-blue-950 text-xs font-mono">
              apps/api/.env
            </code>{' '}
            (free up to ~500 emails/day, attachments up to 25 MB total).
          </p>
        </div>
      </div>

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
