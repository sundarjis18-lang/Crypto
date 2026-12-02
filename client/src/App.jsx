import React, { useEffect, useState } from 'react';
import { AuthCard } from './components/AuthCard';
import { BrandPanel } from './components/BrandPanel';
import { AdminLoginPage } from './components/admin/AdminLoginPage';
import { AdminShell } from './components/admin/AdminShell';
import { DashboardShell } from './components/dashboard/DashboardShell';
import { fetchAdminSession } from './utils/adminApi';
import { fetchSession } from './utils/api';

function isAdminPath() {
  return window.location.pathname.toLowerCase().startsWith('/admin');
}

export default function App() {
  const [routeIsAdmin, setRouteIsAdmin] = useState(isAdminPath);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [welcomeBanner, setWelcomeBanner] = useState('');
  const [isCheckingSession, setIsCheckingSession] = useState(true);

  const [adminUser, setAdminUser] = useState(null);
  const [isCheckingAdmin, setIsCheckingAdmin] = useState(true);

  useEffect(() => {
    let active = true;

    function syncRouteState() {
      setRouteIsAdmin(isAdminPath());
    }

    function handleUnauthorized() {
      setIsAuthenticated(false);
      setWelcomeBanner('');
      if (!window.location.pathname.toLowerCase().startsWith('/admin')) {
        navigateTo('/');
      }
    }

    window.addEventListener('popstate', syncRouteState);
    window.addEventListener('auth:unauthorized', handleUnauthorized);

    fetchSession()
      .then((res) => {
        if (active && res?.authenticated) {
          setIsAuthenticated(true);
          if (!isAdminPath() && !window.location.pathname.startsWith('/dashboard')) {
            window.history.replaceState({}, '', '/dashboard');
          }
        } else if (active && window.location.pathname.startsWith('/dashboard')) {
          window.history.replaceState({}, '', '/');
        }
      })
      .catch(() => {
        if (active && window.location.pathname.startsWith('/dashboard')) {
          window.history.replaceState({}, '', '/');
        }
      })
      .finally(() => {
        if (active) {
          setIsCheckingSession(false);
        }
      });

    fetchAdminSession()
      .then((res) => {
        if (active && res?.authenticated && res.admin) {
          setAdminUser(res.admin);
        }
      })
      .catch(() => {
        // Not signed in as admin.
      })
      .finally(() => {
        if (active) {
          setIsCheckingAdmin(false);
        }
      });

    return () => {
      active = false;
      window.removeEventListener('popstate', syncRouteState);
      window.removeEventListener('auth:unauthorized', handleUnauthorized);
    };
  }, []);

  function navigateTo(path) {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
    }
    setRouteIsAdmin(path.toLowerCase().startsWith('/admin'));
  }

  function handleAuthenticated(_team, message) {
    setWelcomeBanner(message || '');
    setIsAuthenticated(true);
    navigateTo('/dashboard');
  }

  function handleSignedOut() {
    setIsAuthenticated(false);
    setWelcomeBanner('');
    navigateTo('/');
  }

  function handleAdminAuthenticated(admin) {
    setAdminUser(admin);
    navigateTo('/admin');
  }

  function handleAdminSignedOut() {
    setAdminUser(null);
    navigateTo('/admin');
  }

  if (routeIsAdmin) {
    if (isCheckingAdmin) {
      return (
        <main className="portal-shell">
          <div className="admin-login-wrap">
            <div className="auth-card">
              <div className="auth-card__body">
                <div className="session-skeleton">
                  <div className="skeleton-line skeleton-line--title" />
                  <div className="skeleton-line skeleton-line--sub" />
                  <div className="skeleton-line skeleton-line--field" />
                </div>
              </div>
            </div>
          </div>
        </main>
      );
    }

    if (adminUser) {
      return (
        <AdminShell admin={adminUser} onSignedOut={handleAdminSignedOut} />
      );
    }

    return (
      <AdminLoginPage
        onAuthenticated={handleAdminAuthenticated}
        onBackToPlayerPortal={() => navigateTo(isAuthenticated ? '/dashboard' : '/')}
      />
    );
  }

  if (isAuthenticated) {
    return <DashboardShell initialBanner={welcomeBanner} onSignedOut={handleSignedOut} />;
  }

  return (
    <main className="portal-shell">
      <div className="portal-grid">
        <BrandPanel />
        <AuthCard
          isCheckingSession={isCheckingSession}
          onAuthenticated={handleAuthenticated}
          onOpenAdmin={() => navigateTo('/admin')}
        />
      </div>
    </main>
  );
}
