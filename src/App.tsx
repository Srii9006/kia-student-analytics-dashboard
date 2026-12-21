import React, { useEffect, useState } from 'react';
import { LoginView } from './components/LoginView';
import { StudentPortal } from './components/StudentPortal';
import { ThemeMode, UserRole } from './types';
import { getSession, logout } from './auth';
import { AdminDashboard } from './components/admin/AdminDashboard';

export default function App() {
  const [role, setRole] = useState<UserRole | null>(null);
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    let active = true;
    getSession().then(value => { if (active) setRole(value); })
      .catch(() => {}).finally(() => { if (active) setChecking(false); });
    return () => { active = false; };
  }, []);
  const handleLogout = async () => {
    try { await logout(); setRole(null); }
    catch { window.alert('Unable to log out. Please try again.'); }
  };
  const [adminTheme, setAdminTheme] = useState<ThemeMode>(() => {
    const savedTheme = window.localStorage.getItem('kia-admin-theme')
      ?? window.localStorage.getItem('kia-dashboard-theme');
    return savedTheme === 'dark' ? 'dark' : 'light';
  });
  const [studentTheme, setStudentTheme] = useState<ThemeMode>(() => {
    const savedTheme = window.localStorage.getItem('kia-student-theme')
      ?? window.localStorage.getItem('kia-dashboard-theme');
    return savedTheme === 'dark' ? 'dark' : 'light';
  });

  useEffect(() => {
    window.localStorage.setItem('kia-admin-theme', adminTheme);
  }, [adminTheme]);
  useEffect(() => {
    window.localStorage.setItem('kia-student-theme', studentTheme);
  }, [studentTheme]);

  if (checking) return null;

  if (!role) {
    return <LoginView onLogin={setRole} />;
  }

  if (role === 'admin') {
    return (
      <AdminDashboard
        students={[]}
        onLogout={handleLogout}
        theme={adminTheme}
        onToggleTheme={() => setAdminTheme(currentTheme => currentTheme === 'light' ? 'dark' : 'light')}
      />
    );
  }

  return (
    <StudentPortal
      onLogout={handleLogout}
      theme={studentTheme}
      onToggleTheme={() => setStudentTheme(currentTheme => currentTheme === 'light' ? 'dark' : 'light')}
    />
  );
}