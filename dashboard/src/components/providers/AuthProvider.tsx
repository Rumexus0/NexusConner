'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { secureFetch } from '@/lib/secureFetch';

const AuthContext = createContext<any>({
  user: null,
  loading: true,
  login: () => {},
  logout: () => {},
});

export function AuthProvider({ children }) {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const pathname = usePathname();

  const [maintData, setMaintData] = useState({ maintenance: false, allowedUsers: [] });

  useEffect(() => {
    async function checkAuth() {
      try {
        const [authRes, maintRes] = await Promise.all([
          secureFetch('/api/auth/me', {
            headers: {
              'ngrok-skip-browser-warning': '69420'
            }
          }),
          secureFetch('/api/maintenance', {
            headers: {
              'ngrok-skip-browser-warning': '69420'
            }
          })
        ]);

        const data = await authRes.json();
        const maint = await maintRes.json();
        setMaintData(maint);
        
        let currentUser = null;
        if (data.authenticated) {
          setUser(data.user);
          currentUser = data.user;
        } else {
          setUser(null);
          if (window.location.pathname.startsWith('/dashboard')) {
            router.push('/?error=unauthorized');
          }
        }

        // Check maintenance mode
        if (maint.maintenance && window.location.pathname !== '/maintenance') {
          const isAllowed = currentUser && (maint.allowedUsers || []).includes(currentUser.id);
          if (!isAllowed) {
            router.push('/maintenance');
          }
        } else if (!maint.maintenance && window.location.pathname === '/maintenance') {
          router.push('/');
        }

      } catch (error) {
        console.error('Failed to check auth/maintenance:', error);
        setUser(null);
      } finally {
        setLoading(false);
      }
    }
    
    checkAuth();
  }, []);

  // Client-side lightweight route protection check on pathname changes without re-fetching network APIs
  useEffect(() => {
    if (loading) return;
    
    if (!user && pathname.startsWith('/dashboard')) {
      router.push('/?error=unauthorized');
    }
    
    if (maintData.maintenance && pathname !== '/maintenance') {
      const isAllowed = user && (maintData.allowedUsers || []).includes(user.id);
      if (!isAllowed) {
        router.push('/maintenance');
      }
    } else if (!maintData.maintenance && pathname === '/maintenance') {
      router.push('/');
    }
  }, [pathname, user, loading, maintData, router]);

  const login = () => {
    window.location.href = '/api/auth/login';
  };

  const logout = async () => {
    try {
      await secureFetch('/api/auth/logout', { method: 'POST' });
      setUser(null);
      router.push('/');
    } catch (error) {
      console.error('Failed to logout:', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
