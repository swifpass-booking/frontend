'use client';

import { useRouter } from 'next/navigation';
import AdminView from '@/views/AdminView';
import GateView from '@/views/GateView';
import StaffLoginView from '@/views/StaffLoginView';
import { useAuth } from '@/context/AuthContext';

/** Company staff get their company's dashboard, gate agents only the scanner. Admins have their own console. */
export default function Page() {
  const { user, token, ready, logout } = useAuth();
  const router = useRouter();
  if (!ready) return <div className="min-h-screen bg-slate-50" />;
  if (user?.role === 'admin') { router.replace('/admin'); return null; }
  if (user?.role !== 'operator_staff' && user?.role !== 'gate_agent') return <StaffLoginView area="ops" />;
  if (user.role === 'operator_staff') {
    return (
      <AdminView
        user={user}
        token={token}
        onSignOut={logout}
        scanner={<GateView user={user} token={token} onBack={() => undefined} onSignIn={() => undefined} embedded />}
      />
    );
  }
  return <div className="min-h-screen bg-slate-50"><GateView user={user} token={token} onBack={logout} onSignIn={() => undefined} backLabel="Sign out" /></div>;
}
