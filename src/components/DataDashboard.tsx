import React, { useEffect, useState } from 'react';
import { Student, ThemeMode, UserRole } from '../types';
import { getStudentProfile } from '../studentData';
import { AdminDashboard } from './admin/AdminDashboard';
import { StudentPortal } from './StudentPortal';

export function DataDashboard({ role, onLogout, theme, onToggleTheme }: {
  role: UserRole;
  onLogout: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}) {
  const [students, setStudents] = useState<Student[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setStudents(null);
    setError('');
    fetch(role === 'admin' ? '/api/students' : '/api/student', {
      credentials: 'same-origin', signal: controller.signal
    }).then(async response => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to load student records.');
      const records = role === 'admin' ? data.students : data.student ? [data.student] : null;
      if (!Array.isArray(records)) throw new Error('The server returned an invalid student response.');
      setStudents(records);
    }).catch(err => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Unable to load student records.');
    });
    return () => controller.abort();
  }, [role, attempt]);
  if (error || !students) {
    return <main className="min-h-screen flex items-center justify-center bg-slate-50 p-6">
      <section className="rounded-xl bg-white p-8 shadow-sm" role={error ? 'alert' : 'status'}>
        <h1 className="text-xl font-semibold">{error ? 'Student data unavailable' : 'Loading student records…'}</h1>
        {error && <><p className="mt-3">{error}</p><div className="mt-5 flex gap-4">
          <button onClick={() => setAttempt(n => n + 1)}>Retry</button>
          <button onClick={onLogout}>Log out</button>
        </div></>}
      </section>
    </main>;
  }
  if (role === 'admin') return <AdminDashboard students={students} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme} />;
  const student = students[0];
  if (!student) return <main>No linked student record. <button onClick={onLogout}>Log out</button></main>;
  return <StudentPortal student={student} profile={getStudentProfile(student)} onLogout={onLogout} theme={theme} onToggleTheme={onToggleTheme} />;
}
