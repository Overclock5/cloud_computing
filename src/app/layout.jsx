import './globals.css';
import Link from 'next/link';

export const metadata = {
  title: 'CloudWise — Service-Model & Cost Advisor',
  description: 'ABES Cloud rate-card advisor: IaaS, PaaS, SaaS, deployment models and 24-hour elasticity simulation.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>
        <div className="mesh-hero header-mesh no-print">
          <header className="site-header">
            <div className="header-inner">
              <Link href="/" className="brand">
                <span className="brand-mark">CW</span>
                <span>
                  <strong>CloudWise</strong>
                  <small>Service-Model &amp; Cost Advisor · Problem 2</small>
                </span>
              </Link>
              <nav className="nav-links">
                <Link href="/">Workload advisor</Link>
                <Link href="/how-we-decide">How we decide</Link>
                <Link href="/scenarios">Saved scenarios</Link>
                <Link href="/compare">Compare</Link>
                <a className="health-link" href="/health" target="_blank" rel="noreferrer">/health</a>
              </nav>
            </div>
          </header>
        </div>
        <main className="container">{children}</main>
        <footer className="site-footer no-print">
          CloudWise · Fundamental Cloud Computing (25VA302) · Simulated ABES Cloud rate card · No real charges · Next.js on Vercel + Neon Postgres
        </footer>
      </body>
    </html>
  );
}
