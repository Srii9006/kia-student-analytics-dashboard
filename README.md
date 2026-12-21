# KIA Dashboard

React and Vite academic dashboard with a Node.js login server.

## Run locally

1. Install Node.js 22 and run `npm ci` in this folder.
2. Copy `.env.example` to `.env` if you do not already have one. Set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and a long random `JWT_SECRET`. Optional student credentials use `STUDENT_EMAIL` and `STUDENT_PASSWORD`.
3. Run `npm run dev` and open http://localhost:3000.
4. For a production build, run `npm run build` followed by `npm start`.

Restart the server after changing .env. The server reads these values at startup. Never prefix passwords or secrets with VITE_. Set `COOKIE_SECURE=true` behind HTTPS. The supplied .env is included for local use and should be kept private and excluded from source control.

## Docker

Run `docker compose up --build` with .env present. Compose passes the variables to the server at runtime.

## Authentication

The server verifies credentials and issues a signed, HttpOnly, SameSite session cookie. The browser restores the session through /api/session and clears it on logout. Login attempts are rate limited in memory. Use HTTPS and a shared rate limiter and session revocation mechanism for a multi-instance production deployment. Dashboard data currently shipped in the frontend is public to anyone who can load the application. Protect sensitive records with authenticated server-side APIs before deployment.

## Checks

Run `npm run lint` and `npm run build`.

## Troubleshoot login

With the app running, open a second terminal in this folder and run `npm run check:login`. This checks the running server against this folder's .env without printing the password. If it fails, stop older servers with Ctrl+C and start this folder again with `npm run dev`. Use ADMIN_EMAIL and ADMIN_PASSWORD from .env exactly.
