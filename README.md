# KIA Dashboard

React/Vite dashboard with a Node authentication server and an Excel-backed student directory.

## Local development

Keep `master_students (1).xlsx` in the parent directory of `kia`, then run

```powershell
npm ci
npm run dev
```

Open http://localhost:3000. Admin credentials are read from `.env`. Restart after changing environment variables.

The server reads the first worksheet on request and caches it until the file changes. Set `STUDENT_WORKBOOK_PATH` to use a different workbook. Required columns are `student_name`, `id_number` and `batch_year`.

## Docker

```powershell
docker compose up --build
```

Compose mounts the parent workbook read-only at `/data/master_students.xlsx`. If your workbook has a different name or location, update the volume source in `compose.yaml`. The workbook and `.env` are excluded from the image build context.

For a production build without Docker, run `npm run build` followed by `npm start`.

## Data availability

The supplied workbook contains admission, contact, family and school information. College CGPA, attendance, semester grades, department and arrears are not present. These values are shown as unavailable. Three rows have no recorded name and remain accessible by student ID.

The admin directory requires an authenticated admin session. Bank account and Aadhaar columns are not returned by the API. Keep the workbook and `.env` private.

A student login must be configured with `STUDENT_EMAIL`, `STUDENT_PASSWORD` and `STUDENT_ID` in `.env`. The ID must match the workbook's `id_number`. This configuration links one account to one record. Admins can browse the complete directory.

## Checks

```powershell
npm run lint
npm run build
npm run check:login
```

The login check expects the server to be running on port 3000.
