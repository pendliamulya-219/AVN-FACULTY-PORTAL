# AVNIET Faculty Portal — Node.js Case Study

> Branding, colours, notices, and contact details follow the official college website [avniet.ac.in](https://avniet.ac.in) (AVN Institute of Engineering & Technology, Ibrahimpatnam, Hyderabad).

> **Academic prototype:** This is a demonstration project created for a case study. It is not an official AVNIET system. Replace the sample faculty account, branding, policies, and data before any real use.

## 1. Abstract

The **AVNIET Faculty Portal** is a web-based internal portal designed to reduce manual academic administration. It brings the faculty member’s routine tasks—taking attendance, applying for leave, and reading college notices—into one authenticated dashboard. The prototype uses Node.js and built-in platform modules, so it can be run locally without downloading packages.

## 2. Problem statement

Faculty members often rely on separate paper registers, notice boards, email threads, and leave forms. That makes information slower to find, creates duplicate work, and makes the submission status of routine tasks unclear. The portal provides one place for these actions and gives faculty a current overview when they sign in.

## 3. Objectives

- Provide a secure sign-in entry point for faculty.
- Let faculty enter class attendance and retain the submission history.
- Let faculty submit a dated leave request with a reason.
- Show recent college notices in a readable dashboard.
- Demonstrate a responsive, accessible user interface suitable for desktop and mobile screens.
- Use simple local storage that can later be replaced with a database.

## 4. Scope and users

This prototype covers one faculty role. It includes authentication, dashboard metrics, attendance submission, leave application, notices, logout, input validation, and a simple session cookie.

| User | Main permissions |
|---|---|
| Faculty member | Sign in, view notices, mark class attendance, submit leave requests, view own history |
| Department administrator *(future role)* | Review leave requests, publish notices, edit faculty/course records |
| System administrator *(future role)* | Manage roles, reset accounts, audit activity, configure data retention |

## 5. Functional requirements

1. The user shall sign in with a faculty ID and password.
2. The system shall show a dashboard after successful authentication.
3. The user shall submit attendance only when present students are not greater than total students.
4. The user shall submit a leave request only with valid start/end dates and a reason.
5. The system shall list previously entered attendance and leave records.
6. The system shall show notices, including date and category.
7. The user shall be able to sign out.

## 6. Non-functional requirements

- **Usability:** Short forms, feedback messages, readable layout, and responsive design.
- **Performance:** Local requests complete quickly with small JSON data sets.
- **Security:** Session cookie uses `HttpOnly` and `SameSite=Lax`; HTML output is escaped; server-side input validation is used.
- **Maintainability:** Routes and page functions are kept in one commented Node.js file for easy study.
- **Reliability:** Data files are created automatically on first run.

## 7. Technology stack and architecture

- **Backend:** Node.js built-in `http`, `fs`, `crypto`, `path`, and `querystring` modules.
- **Frontend:** HTML rendered by the Node server and responsive CSS.
- **Storage:** JSON files in `data/` for the prototype.
- **Authentication:** In-memory session map and cookie. Sessions end when the server restarts.

```text
Browser
  │  HTTPS in production
  ▼
Node.js HTTP server ──→ Route and validation logic
  │                         │
  │                         ├── Session map + secure cookie
  │                         └── JSON data files (prototype)
  ▼
Responsive HTML + CSS
```

For a production portal, replace the JSON files with PostgreSQL/MySQL, password text with bcrypt/Argon2 hashes, memory sessions with Redis/database sessions, and run the app behind HTTPS.

## 8. Data model

### Attendance record

`id`, `date`, `course`, `section`, `present`, `total`, `facultyId`

### Leave request

`id`, `type`, `fromDate`, `toDate`, `reason`, `status`, `facultyId`

### Notice

`id`, `title`, `body`, `date`, `category`

## 9. Main workflow

1. Faculty member opens the portal and signs in.
2. The server verifies the demonstration credentials and stores an authenticated session.
3. The dashboard shows current totals and recent activity.
4. The faculty member submits attendance or a leave request.
5. Server validation checks the input, saves valid data, and returns a confirmation.
6. The member can check notices or sign out.

## 10. Run the project

### Prerequisite

Install [Node.js 18 or later](https://nodejs.org/). Check with:

```powershell
node --version
```

### Start

From this project folder, run:

```powershell
npm start
```

If PowerShell blocks `npm.ps1` (execution policy), run the server directly instead:

```powershell
node server.js
```

Then open [http://localhost:3000](http://localhost:3000) in your browser.

### Demonstration login

| Field | Value |
|---|---|
| Faculty ID | any name |
| Password | `webcap` |

For automatic restart while editing the server file, run `npm run dev` instead.

## 11. Suggested testing checklist

- Sign in with the demo credentials; confirm that the dashboard appears.
- Sign in with an incorrect password; confirm that an error is shown.
- Submit valid attendance; confirm it appears in history and dashboard activity.
- Try present students greater than total students; confirm that submission is rejected.
- Submit a leave request with an end date before its start date; confirm that submission is rejected.
- Sign out; visit `/dashboard`; confirm that the login page is shown.
- Resize the browser below 850px; confirm the navigation and forms remain usable.

## 12. Limitations and future enhancements

This is a case-study prototype. A complete institutional system should add faculty self-registration controlled by HR, separate administrator/HOD dashboards, real role-based access control, database migrations, password hashing, CSRF protection, HTTPS, audit logs, file attachments, notifications, course schedules, marks entry, and automated tests.

## 13. Project structure

```text
avn-faculty-portal/
├── data/                 # Created automatically; prototype records
├── public/
│   ├── logo.png           # AVNIET logo (from avniet.ac.in)
│   └── styles.css         # Responsive user interface
├── package.json           # Start scripts
├── README.md              # This case study
└── server.js              # Node.js server, pages, routes, and validation
```
