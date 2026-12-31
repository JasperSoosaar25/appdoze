import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Search, X } from 'lucide-react';
import Magnet from './reactbits/Magnet/Magnet.jsx';
import { Logo } from './Logo';
import { SearchOverlay } from './SearchOverlay';
import { useLockBody, useScrolled } from '../lib/hooks';
import { cx } from '../lib/format';

const NAV = [
  { to: '/category/windows/', label: 'Windows' },
  { to: '/category/mac/', label: 'Mac' },
  { to: '/category/android/', label: 'Android' },
  { to: '/apps/', label: 'All apps' },
  { to: '/api/', label: 'API' }
];

const MOBILE_SECONDARY = [
  { to: '/api/', label: 'API & scraper' },
  { to: '/about/', label: 'About this redesign' },
  { to: '/privacy-policy/', label: 'Privacy Policy' },
  { to: '/copyright/', label: 'Copyright' }
];

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
}

export function SiteHeader() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [shortcut, setShortcut] = useState('Ctrl K');
  const scrolled = useScrolled(14);
  const location = useLocation();
  useLockBody(menuOpen && !searchOpen);

  useEffect(() => {
    const platform = `${navigator.platform || ''} ${navigator.userAgent || ''}`;
    if (/Mac|iPhone|iPad/i.test(platform)) setShortcut('⌘K');
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      } else if (event.key === '/' && !isTyping(event.target) && !searchOpen) {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen]);

  return (
    <header className={cx('site-header', scrolled && 'is-scrolled')}>
      <div className="container header__inner">
        <Magnet padding={22} magnetStrength={3.2} maxOffset={6} wrapperClassName="logo-magnet" innerClassName="logo-magnet__inner">
          <Logo />
        </Magnet>

        <nav className="main-nav" aria-label="Primary">
          {NAV.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => cx('nav-link', isActive && 'is-active')}
              end={item.to === '/api/' || item.to === '/apps/'}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="header__actions">
          <button type="button" className="search-trigger" onClick={() => setSearchOpen(true)} aria-label="Search the archive">
            <Search size={15} aria-hidden="true" />
            <span className="search-trigger__label">Search</span>
            <kbd>{shortcut}</kbd>
          </button>
          <button
            type="button"
            className="menu-toggle"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((value) => !value)}
          >
            {menuOpen ? <X size={20} aria-hidden="true" /> : <Menu size={20} aria-hidden="true" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-menu">
          <nav className="container mobile-menu__inner" aria-label="Mobile">
            <div className="mobile-menu__primary">
              {NAV.map((item, index) => (
                <NavLink key={item.to} to={item.to} className="mobile-link">
                  <span className="mobile-link__index">{String(index + 1).padStart(2, '0')}</span>
                  <span>{item.label}</span>
                </NavLink>
              ))}
            </div>
            <div className="mobile-menu__secondary">
              {MOBILE_SECONDARY.map((item) => (
                <Link key={item.to} to={item.to} className="mobile-sublink">
                  {item.label}
                </Link>
              ))}
            </div>
            <p className="mobile-menu__note">No countdowns. No redirect pages. Direct mirrors.</p>
          </nav>
        </div>
      )}

      {searchOpen && <SearchOverlay onClose={() => setSearchOpen(false)} />}
    </header>
  );
}
