# Gather — Event Management Portal

## Live Demo

[Launch Event Management Portal](https://eventmanagementportal-1o1j.onrender.com/)

## Internship Details

- **Name:** Adarsh Sharma
- **Intern ID:** CIS931
- **Project:** Event Management Portal
- **Domain:** Full-Stack Web Development

Gather is a responsive, full-stack event management website. Visitors can discover events, search by topic and venue, create an account, register for free events, and manage their tickets. Organizers can publish their own events, manage capacity, view attendees, check people in and export attendee lists.

Six fictional sample events and original generated category photographs are included to make the project easy to demonstrate. The sample events are illustrative, not real events.

## Quick start

**Requirements:** Node.js 22.13 or newer (Node 24 recommended), npm and an internet connection for the initial package installation.

1. Extract the ZIP into a new folder named EventManagementPortal.
2. Open that folder in VS Code. Confirm that package.json, package-lock.json, backend and frontend are visible.
3. Open the integrated terminal and run:

   ```powershell
   npm ci
   npm start
   ```

4. Open **http://localhost:4000**.

The prebuilt website is included in the ZIP, and the SQLite database and starter event catalog are created automatically. You do not need to install MySQL or manually configure the database.

### Run in development mode

```powershell
npm run dev
```

Open http://localhost:5173. The Vite development server and Express backend start together. Alternatively, run npm run server and npm run client in two terminals in the project root.

Rebuild after editing the frontend:

```powershell
npm run build
npm start
```

## Demo walkthrough

1. Open the homepage and browse the starter events, including search and category filters.
2. Create an account using a test email and password of at least eight characters. No email is sent.
3. Open a sample event and select Register for free, then confirm the registration.
4. Open My tickets to access your unique code, download a plain-text ticket, or cancel your registration (before the event or check-in, subject to cancellation status).
5. Open Organizer, create a future event and choose its topic, title, description, venue, date, time (IST), and maximum capacity.
6. To test organizer functionality, sign out, create a second test account, and register for the event you just created.
7. Sign in as the organizer, open Attendees, and check the second account in or export a CSV.

Every account can organize its own events. An organizer cannot register for their own event, edit another user's event, or see another organizer's attendee list.

## Core features

- Public upcoming-event catalog, category photos, search, category filters and availability filter.
- Account registration, sign-in and sign-out.
- Event page with description, organizer, date/time, venue, remaining places and registration.
- Capacity enforcement and duplicate-registration prevention in server transactions.
- Unique ticket codes, downloadable text tickets and attendee cancellation.
- Organizer dashboard with event creation, editing, cancellation and deletion of events without registrations.
- Organizer-only attendee list, check-in/undo check-in, and CSV export.
- Mobile-responsive frontend and SQLite data persistence locally.
- Original generated images stored locally, so the website needs no external image service.

All events are free registration, and times use Asia/Kolkata (IST). Cancelled events are removed from the public upcoming catalog. An event with registrations can be cancelled rather than deleted, so attendees retain their registration information and can see the cancellation. This is not a paid ticketing/payment system.

## Technology stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite, React Router, Lucide icons, CSS |
| Backend | Node.js and Express |
| Database | SQLite using Node's built-in node:sqlite |
| Auth | JWT, bcryptjs, HttpOnly SameSite cookies |
| Testing | Node.js integration tests |

## Project structure

```text
EventManagementPortal/
├── backend/
│   ├── app.js           # REST API and business rules
│   ├── auth.js          # JWT session and auth middleware
│   ├── categories.js    # Categories and IST date helpers
│   ├── db.js            # SQLite schema and sample events
│   └── server.js        # Server startup
├── frontend/
│   ├── public/
│   │   └── event-photos.png
│   ├── src/
│   │   ├── main.jsx
│   │   ├── api.js
│   │   └── styles.css
│   ├── dist/            # Prebuilt production website included
│   ├── index.html
│   └── vite.config.js
├── tests/
│   └── api.test.js
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
└── README.md
```

The database is generated in data/eventhub.sqlite; the local JWT signing secret is generated in data/.jwt-secret. Never commit the data directory or real .env files to GitHub.

### SQL tables

- **users:** account ID, display name, email, password hash and creation date.
- **events:** creator reference, event title, category, description, venue, date/time, capacity, status and sample flag.
- **registrations:** event and user references, unique ticket code, registration date and check-in status. A combined unique constraint prevents the same user registering twice.
- **settings:** seed initialization flag.

## REST API

Requests that change data use JSON (send an empty object for actions without a payload).

| Method | Route | Access |
|---|---|---|
| GET | /api/health | Public |
| POST | /api/auth/register | Public |
| POST | /api/auth/login | Public |
| GET | /api/auth/me | Session-aware |
| POST | /api/auth/logout | Session-aware |
| GET | /api/events | Public catalog |
| GET | /api/events/:id | Public details and own registration |
| POST | /api/events/:id/register | Signed-in attendee |
| DELETE | /api/events/:id/register | Registration owner |
| GET | /api/registrations | Signed-in user |
| GET | /api/organizer/events | Signed-in event organizer |
| POST | /api/organizer/events | Signed-in user |
| PUT | /api/organizer/events/:id | Event owner |
| PATCH | /api/organizer/events/:id/cancel | Event owner |
| DELETE | /api/organizer/events/:id | Event owner (no registrations) |
| GET | /api/organizer/events/:id/attendees | Event owner |
| PATCH | /api/organizer/events/:id/attendees/:regId | Event owner |

## Test

```powershell
npm test
```

The integration test uses an isolated in-memory SQLite database and checks authentication, event creation/edit/deletion, ownership restrictions, registration and capacity limits, duplicate prevention, cancellation and attendee check-in.

## GitHub submission

Create a new empty GitHub repository named EventManagementPortal, then run from the folder containing package.json:

```powershell
git init
git add .
git status
git commit -m "Initial commit - Event Management Portal CIS931"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/EventManagementPortal.git
git push -u origin main
```

Check that node_modules, data, real .env and any credentials are not staged. The built frontend is ignored by Git, so after a fresh git clone, run npm ci and npm run build before npm start.

## Deploy to Render

Connect the repository as a Node Web Service. The React frontend and Express server run together as a single service.

| Setting | Value |
|---|---|
| Build command | npm ci --include=dev && npm run build |
| Start command | npm start |
| Root directory | Leave blank if package.json is at repo root |
| Health check path | /api/health |

Set environment variables:
- NODE_VERSION=24.24.0 (or a supported Node 24 release)
- NODE_ENV=production
- HOST=0.0.0.0
- SECURE_COOKIES=true (for HTTPS hosting)
- TRUST_PROXY=true (only if the application is behind exactly one trusted reverse proxy)
- JWT_SECRET=Your own unique random secret of at least 32 characters.

Generate a secret with:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Do not commit the secret. If deployed on an ephemeral hosting plan, a restart/redeploy can erase SQLite accounts, registrations and user-created events. Persistent storage is needed for lasting data; set SQLITE_FILE to an absolute path on an attached persistent disk. Render deployment has not been performed as part of this ZIP.

Once deployed, add the actual public URL to the README and submit both that and the GitHub repository link.

## Scope and limitations

Gather is an educational project for managing free events. It does not integrate payments, automated email reminders, maps or external identity verification. Ticket codes are plain text rather than machine-scannable QR codes. Registering shares the attendee's name and email with the event organizer. Use test data for an internship demonstration. Before production deployment, configure secure hosting, persistent storage, backups, stronger abuse prevention, email verification and session revocation. Sample listings are fictional and have upcoming dates relative to first startup; they age normally as time passes.

## Troubleshooting

- npm cannot find package.json: open the extracted project folder rather than its parent.
- Port 4000 already in use: stop another app or set PORT=4001 in a local .env and restart. Open http://localhost:4001.
- Node SQLite warning: use Node 24 or newer supported release.
- To reset the local demo, stop the server and remove data/ **only if you are comfortable losing all local records and accounts**. The app creates a fresh sample catalog on its next launch.
