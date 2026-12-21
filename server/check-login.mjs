import 'dotenv/config';
const base = process.argv[2] || 'http://localhost:3000';
if (!process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  console.error('ADMIN_EMAIL or ADMIN_PASSWORD is missing from .env.');
  process.exit(1);
}
try {
  const response = await fetch(new URL('/api/login', base), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
    }),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) {
    console.error('This URL is not serving the KIA login API. Start the fixed project with npm run dev.');
    process.exit(1);
  }
  const data = await response.json();
  if (response.ok && data.role === 'admin') {
    console.log('PASS: The running server accepts the admin credentials in this .env.');
  } else {
    console.error('FAIL: Server returned HTTP ' + response.status + '. ' + (data.error || 'Check server configuration.'));
    console.error('Run the server from this folder and restart it after editing .env.');
    process.exitCode = 1;
  }
} catch {
  console.error('Cannot reach the server. Start npm run dev, then run this check in a second terminal.');
  process.exitCode = 1;
}
