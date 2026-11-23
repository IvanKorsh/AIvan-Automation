import { useEffect, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { AdminDashboard } from '../components/AdminDashboard';
import { AdminLogin } from '../components/AdminLogin';
import { getAdminUser, subscribeAuthChanges, type AdminUser } from '../services/auth';

export function AdminPage() {
  const [user, setUser] = useState<AdminUser | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    getAdminUser()
      .then((u) => {
        if (active) setUser(u);
      })
      .finally(() => {
        if (active) setChecking(false);
      });

    const unsubscribe = subscribeAuthChanges((nextUser) => {
      if (active) setUser(nextUser);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  if (checking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#09090B] text-zinc-400">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-indigo-400" />
        Checking session...
      </div>
    );
  }

  if (!user) {
    return <AdminLogin onSuccess={setUser} />;
  }

  return <AdminDashboard user={user} onSignOut={() => setUser(null)} />;
}
