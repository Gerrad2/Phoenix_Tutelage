import Link from "next/link";
import type { ReactNode } from "react";

const groups = [
  { title: "Overview", items: [{ href: "/dashboard", label: "Dashboard", icon: "▦" }] },
  { title: "Learning", items: [{ href: "/subjects", label: "My subjects", icon: "◇" }, { href: "/next-lesson", label: "Next lesson", icon: "↗" }] },
  { title: "Practice and exams", items: [{ href: "/practice", label: "Practice questions", icon: "◉" }, { href: "/arena", label: "Arena", icon: "✦" }] },
  { title: "Ask Pheo", items: [{ href: "/ask-pheo", label: "Ask Pheo", icon: "✳" }] },
  { title: "Account", items: [{ href: "/profile", label: "Profile", icon: "○" }, { href: "/settings/appearance", label: "Appearance", icon: "◌" }] },
];

export function StudentShell({ children }: { children: ReactNode }) {
  return (
    <div className="student-app">
      <aside className="student-sidebar" aria-label="Main navigation">
        <Link className="wordmark sidebar-wordmark" href="/"><span className="brand-mark">P</span><span>PHOENIX</span></Link>
        <nav className="side-nav">{groups.map((group) => <div className="nav-group" key={group.title}><span className="nav-heading">{group.title}</span>{group.items.map((item) => <Link className="side-link" href={item.href} key={item.href}><span className="side-icon" aria-hidden="true">{item.icon}</span>{item.label}</Link>)}</div>)}</nav>
        <div className="sidebar-bottom"><div className="sidebar-help"><span className="help-orb">?</span><span><b>Need a hand?</b><small>Ask Pheo for help</small></span></div><Link className="student-mini-profile" href="/profile"><span className="profile-avatar">D</span><span><b>Daniel</b><small>Student account</small></span><span className="more-dots">···</span></Link></div>
      </aside>
      <div className="student-main">
        <header className="student-topbar">
          <div className="mobile-wordmark"><span className="brand-mark">P</span><b>PHOENIX</b></div>
          <label className="student-search"><span aria-hidden="true">⌕</span><span className="sr-only">Search lessons, questions, and Pheo</span><input placeholder="Search lessons, questions, Pheo" /></label>
          <div className="topbar-actions"><Link className="topbar-pheo" href="/ask-pheo"><span>✳</span> Ask Pheo</Link><button className="round-button" type="button" aria-label="Notifications">♧</button><Link className="profile-avatar top-avatar" href="/profile" aria-label="Open Daniel's profile">D</Link></div>
        </header>
        <main className="student-content">{children}</main>
        <nav className="mobile-bottom-nav" aria-label="Mobile navigation"><Link href="/dashboard"><span>▦</span>Home</Link><Link href="/subjects"><span>◇</span>Learn</Link><Link href="/arena"><span>✦</span>Arena</Link><Link href="/ask-pheo"><span>✳</span>Pheo</Link></nav>
      </div>
    </div>
  );
}
