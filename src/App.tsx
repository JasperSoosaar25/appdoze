import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import ClickSpark from './components/reactbits/ClickSpark/ClickSpark.jsx';
import { SiteHeader } from './components/SiteHeader';
import { SiteFooter } from './components/SiteFooter';
import { HomePage } from './pages/HomePage';
import { BrowsePage } from './pages/BrowsePage';
import { CategoryPage } from './pages/CategoryPage';
import { SearchPage } from './pages/SearchPage';
import { TagPage } from './pages/TagPage';
import { AppPage } from './pages/AppPage';
import { StaticPage } from './pages/StaticPage';
import { ApiPage } from './pages/ApiPage';
import { AboutPage } from './pages/AboutPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SITE_ROOT } from './lib/api';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter basename={SITE_ROOT || '/'}>
      <ScrollManager />
      <ClickSpark sparkColor="#ff6a45" sparkSize={11} sparkRadius={24} sparkCount={8} sparkWidth={2} duration={460} easing="ease-out" extraScale={1} shape="line" randomness={0.3} gravity={120} layer="front" style={{ minHeight: '100vh', height: 'auto' }}>
        <div className="app-shell">
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <SiteHeader />
          <main id="main">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/apps" element={<BrowsePage />} />
              <Route path="/apps/*" element={<BrowsePage />} />
              <Route path="/category/*" element={<CategoryPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/tag/:slug" element={<TagPage />} />
              <Route path="/privacy-policy" element={<StaticPage slug="privacy-policy" eyebrow="Legal" />} />
              <Route path="/copyright" element={<StaticPage slug="copyright" eyebrow="Legal" />} />
              <Route path="/sample-page" element={<StaticPage slug="sample-page" eyebrow="Site page" />} />
              <Route path="/api" element={<ApiPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/:slug" element={<AppPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          <SiteFooter />
        </div>
      </ClickSpark>
    </BrowserRouter>
  );
}
