export async function getSession() {
  const response = await fetch('/api/session', { credentials: 'same-origin' });
  if (!response.ok) return null;
  return (await response.json()).role as 'admin' | 'student' | null;
}
export async function login(identifier: string, password: string, remember: boolean) {
  const response = await fetch('/api/login', {
    method: 'POST', credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ identifier, password, remember }),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('Login server unavailable. Start the KIA project with npm run dev.');
  }
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Login failed.');
  return data.role as 'admin' | 'student';
}
export async function logout() {
  const response = await fetch('/api/logout', { method: 'POST', credentials: 'same-origin' });
  if (!response.ok) throw new Error('Logout failed.');
}
