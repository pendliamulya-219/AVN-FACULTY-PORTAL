# AVNIET Faculty Portal — Complete Source Code

All files of the project (except `public/logo.png`, the binary AVNIET logo image).

```text
avn-faculty-portal/
  package.json
avn-faculty-portal/
  server.js
avn-faculty-portal/
  public/styles.css
avn-faculty-portal/
  data/notices.json
avn-faculty-portal/
  data/attendance.json
avn-faculty-portal/
  data/leave-requests.json
avn-faculty-portal/
  README.md
```


---

## package.json

```json
{
  "name": "avn-college-faculty-portal",
  "version": "1.0.0",
  "private": true,
  "description": "A Node.js faculty portal case-study prototype for AVN Institute of Engineering & Technology (AVNIET).",
  "scripts": {
    "start": "node server.js",
    "dev": "node --watch server.js"
  },
  "engines": {
    "node": ">=18"
  }
}

```

---

## server.js

```js
"use strict";

const http = require("http");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const querystring = require("querystring");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const DATA_DIR = path.join(ROOT, "data");
const PUBLIC_DIR = path.join(ROOT, "public");
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const sessions = new Map();

const college = {
  short: "AVNIET",
  name: "AVN Institute of Engineering & Technology",
  tagline: "An Autonomous Institute Affiliated to JNTU Hyderabad",
  address: "Koheda Road, M.P.Patelguda Post, Ibrahimpatnam, Dist. Hyderabad, Telangana 501510",
  phones: ["+91 924 801 1441", "+91 863 934 0150", "+91 810 655 4009"],
  website: "https://avniet.ac.in",
  officialLogin: "http://103.195.244.234/avnit/"
};

const faculty = {
  id: "SWETHA",
  password: "webcap", // Demo only: any Faculty ID works, password is fixed. Store a hash in a real deployment.
  name: "Swetha",
  department: "Computer Science & Engineering",
  email: "swetha@avniet.ac.in"
};

const defaultNotices = [
  { id: 1, title: "Internal marks submission", body: "Please verify and submit internal assessment marks for the current semester by 15 December.", date: "2026-12-05", category: "Examination" },
  { id: 2, title: "Semester review meeting", body: "Department coordinators will meet on Friday at 2:30 PM in the seminar hall.", date: "2026-12-03", category: "Academic" },
  { id: 3, title: "ATAL Faculty Development Programme", body: "The AICTE ATAL Academy approved FDP on \"Adaptive Intelligent Circuits for Edge AI Devices\" was successfully inaugurated at AVNIET.", date: "2026-08-18", category: "Professional development" },
  { id: 4, title: "MSME Idea Hackathon 6.0", body: "Registrations are open for MSME Idea Hackathon 6.0 with funding up to ₹15 Lakhs. Apply through AVNIET (MSME Host Institute).", date: "2026-07-01", category: "Research" },
  { id: 5, title: "Admissions open — Academic Year 2026–27", body: "Admissions are open for B.Tech programmes in CSE, CSE (AI & ML), CSE (Data Science), CSE (Cyber Security), AI & DS, ECE, Civil and Mechanical.", date: "2026-06-15", category: "Admissions" },
  { id: 6, title: "Centers of Excellence inaugurated", body: "Centers of Excellence in Robotics & Drone Technology, sponsored by e-Yantra, IIT Bombay, were inaugurated on 23 March 2026.", date: "2026-03-23", category: "Achievement" }
];

function ensureDataFiles() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const initialFiles = {
    "attendance.json": [],
    "leave-requests.json": [],
    "notices.json": defaultNotices
  };
  for (const [name, contents] of Object.entries(initialFiles)) {
    const file = path.join(DATA_DIR, name);
    if (!fs.existsSync(file)) fs.writeFileSync(file, JSON.stringify(contents, null, 2));
  }
}

function readData(name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, name), "utf8"));
  } catch {
    return [];
  }
}

function writeData(name, data) {
  fs.writeFileSync(path.join(DATA_DIR, name), JSON.stringify(data, null, 2));
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>'\"]/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
  }[character]));
}

function formatDate(dateValue) {
  const date = new Date(`${dateValue}T00:00:00`);
  return Number.isNaN(date.getTime()) ? escapeHtml(dateValue) : new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "short", year: "numeric"
  }).format(date);
}

function parseCookies(request) {
  return (request.headers.cookie || "").split(";").reduce((cookies, part) => {
    const separator = part.indexOf("=");
    if (separator > -1) cookies[part.slice(0, separator).trim()] = decodeURIComponent(part.slice(separator + 1));
    return cookies;
  }, {});
}

function getSession(request) {
  const token = parseCookies(request).portalSession;
  const session = token && sessions.get(token);
  if (!session || session.expiresAt < Date.now()) {
    if (token) sessions.delete(token);
    return null;
  }
  return { token, ...session };
}

// Display name = the faculty ID the user signed in with.
function displayName(request) {
  return getSession(request)?.facultyId || faculty.name;
}

function createSession(facultyId = faculty.id) {
  const token = crypto.randomBytes(32).toString("hex");
  sessions.set(token, { facultyId, expiresAt: Date.now() + SESSION_TTL_MS });
  return token;
}

function send(response, status, body, headers = {}) {
  response.writeHead(status, { "Content-Type": "text/html; charset=utf-8", ...headers });
  response.end(body);
}

function redirect(response, location, cookie) {
  const headers = { Location: location };
  if (cookie) headers["Set-Cookie"] = cookie;
  response.writeHead(303, headers);
  response.end();
}

function flashFromUrl(url) {
  const message = new URL(url, `http://localhost:${PORT}`).searchParams.get("message");
  return message ? `<div class="flash">${escapeHtml(message)}</div>` : "";
}

function siteFooter() {
  return `<footer class="site-footer"><div><strong>${college.name}</strong><small>${college.tagline}</small></div><div><small>${college.address}</small><small>${college.phones.join(" &nbsp;|&nbsp; ")}</small></div><div><a href="${college.website}" target="_blank" rel="noopener">avniet.ac.in</a><small>Copyright © ${college.short} 2026</small></div></footer>`;
}

function layout(title, content, active = "", name = faculty.name) {
  const initials = escapeHtml(name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase());
  const nav = [
    ["dashboard", "Dashboard", "/dashboard"],
    ["attendance", "Attendance", "/attendance"],
    ["leave", "Leave request", "/leave"],
    ["notices", "Notices", "/notices"]
  ].map(([key, label, href]) => `<a class="${key === active ? "active" : ""}" href="${href}">${label}</a>`).join("");

  return `<!doctype html>
  <html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} | ${college.short} Faculty Portal</title><link rel="stylesheet" href="/styles.css"></head>
  <body><div class="app-shell"><aside class="sidebar"><a class="brand" href="/dashboard"><img src="/logo.png" alt="${college.short} logo"><span>${college.short}<small>Faculty Portal</small></span></a>
  <nav>${nav}</nav><div class="profile"><div class="avatar">${initials}</div><div><strong>${escapeHtml(name)}</strong><small>${faculty.department}</small></div></div><a class="logout" href="/logout">Sign out</a></aside>
  <main class="main"><header class="topbar"><div><p class="eyebrow">${college.name}</p><h1>${escapeHtml(title)}</h1></div><time>${new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date())}</time></header>${content}${siteFooter()}</main></div></body></html>`;
}

function loginPage(error = "") {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Faculty sign in | ${college.short} Faculty Portal</title><link rel="stylesheet" href="/styles.css"></head>
  <body class="login-page"><main class="login-card"><div class="login-brand"><img src="/logo.png" alt="${college.short} logo"><div><strong>${college.name}</strong><small>${college.tagline}</small></div></div><h1>Faculty sign in</h1><p>Sign in to manage your academic work in one place.</p>${error ? `<div class="error">${escapeHtml(error)}</div>` : ""}
  <form method="post" action="/login"><label>Faculty ID<input name="facultyId" autocomplete="username" placeholder="Any name" required></label><label>Password<input type="password" name="password" autocomplete="current-password" required></label><button type="submit">Sign in</button></form>
  <div class="demo-note"><strong>Demo account</strong><br>Faculty ID: any name &nbsp; Password: webcap</div>
  <a class="official-link" href="${college.officialLogin}" target="_blank" rel="noopener">Faculty / Student / Parent official login →</a></main>
  <footer class="login-footer">${college.address} &nbsp;·&nbsp; ${college.phones[0]} &nbsp;·&nbsp; <a href="${college.website}" target="_blank" rel="noopener">${college.website.replace("https://", "")}</a></footer></body></html>`;
}

function dashboardPage(requestUrl, name = faculty.name) {
  const attendance = readData("attendance.json");
  const leaves = readData("leave-requests.json");
  const notices = readData("notices.json").slice(0, 3);
  const recentAttendance = attendance.slice(-4).reverse();
  const cards = [
    ["Classes marked", attendance.length, "Attendance records submitted"],
    ["Pending leave", leaves.filter((item) => item.status === "Pending").length, "Awaiting HOD action"],
    ["New notices", notices.length, "Latest college updates"]
  ].map(([label, number, helper]) => `<article class="metric"><p>${label}</p><strong>${number}</strong><small>${helper}</small></article>`).join("");
  const activity = recentAttendance.length ? recentAttendance.map((item) => `<li><span class="dot"></span><div><strong>${escapeHtml(item.course)} · ${escapeHtml(item.section)}</strong><small>${formatDate(item.date)} — ${item.present} present of ${item.total}</small></div></li>`).join("") : `<li class="empty">No attendance has been marked yet.</li>`;
  const noticeCards = notices.map((notice) => `<article class="notice"><span>${escapeHtml(notice.category)}</span><h3>${escapeHtml(notice.title)}</h3><p>${escapeHtml(notice.body)}</p><small>${formatDate(notice.date)}</small></article>`).join("");
  return layout(`Good morning, ${name}`, `${flashFromUrl(requestUrl)}<section class="hero"><div><p>Here is your academic overview for today.</p><a class="button secondary" href="/attendance">Mark today’s attendance</a></div><div class="hero-stat"><strong>${new Date().getFullYear()}–${String(new Date().getFullYear() + 1).slice(-2)}</strong><span>Academic year</span></div></section><section class="metrics">${cards}</section><section class="content-grid"><article class="panel"><div class="panel-heading"><div><p class="eyebrow">Recent work</p><h2>Attendance activity</h2></div><a href="/attendance">View all</a></div><ul class="activity">${activity}</ul></article><article class="panel"><div class="panel-heading"><div><p class="eyebrow">Updates</p><h2>Latest notices</h2></div><a href="/notices">View all</a></div><div class="notice-list">${noticeCards}</div></article></section>`, "dashboard", name);
}

function attendancePage(requestUrl, name = faculty.name) {
  const records = readData("attendance.json").slice(-8).reverse();
  const rows = records.length ? records.map((item) => `<tr><td>${formatDate(item.date)}</td><td>${escapeHtml(item.course)}</td><td>${escapeHtml(item.section)}</td><td>${item.present}/${item.total}</td><td><span class="status success">Submitted</span></td></tr>`).join("") : `<tr><td colspan="5" class="empty">No attendance records yet.</td></tr>`;
  const today = new Date().toISOString().slice(0, 10);
  return layout("Attendance", `${flashFromUrl(requestUrl)}<section class="two-column"><article class="panel"><div class="panel-heading"><div><p class="eyebrow">Class register</p><h2>Mark attendance</h2></div></div><form class="form-grid" method="post" action="/attendance"><label>Date<input type="date" name="date" value="${today}" required></label><label>Course<select name="course" required><option value="CSE — Data Structures">CSE — Data Structures</option><option value="CSE (AI &amp; ML) — Machine Learning">CSE (AI &amp; ML) — Machine Learning</option><option value="CSE (Data Science) — Data Analytics">CSE (Data Science) — Data Analytics</option><option value="CSE (Cyber Security) — Cryptography">CSE (Cyber Security) — Cryptography</option><option value="AI &amp; DS — Python Programming">AI &amp; DS — Python Programming</option><option value="ECE — Digital Circuits">ECE — Digital Circuits</option><option value="Civil — Structural Analysis">Civil — Structural Analysis</option><option value="Mechanical — Thermodynamics">Mechanical — Thermodynamics</option></select></label><label>Section<select name="section" required><option>A</option><option>B</option><option>C</option></select></label><label>Students present<input type="number" name="present" min="0" max="200" placeholder="e.g. 42" required></label><label>Total students<input type="number" name="total" min="1" max="200" placeholder="e.g. 48" required></label><button type="submit">Submit attendance</button></form></article><aside class="tip"><h3>Quick check</h3><p>Confirm the date, course, and section before submitting. A record cannot have more students present than the class total.</p></aside></section><section class="panel"><div class="panel-heading"><div><p class="eyebrow">History</p><h2>Recent submissions</h2></div></div><div class="table-wrap"><table><thead><tr><th>Date</th><th>Course</th><th>Section</th><th>Present</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></section>`, "attendance", name);
}

function leavePage(requestUrl, name = faculty.name) {
  const requests = readData("leave-requests.json").slice().reverse();
  const rows = requests.length ? requests.map((item) => `<tr><td>${formatDate(item.fromDate)} – ${formatDate(item.toDate)}</td><td>${escapeHtml(item.type)}</td><td>${escapeHtml(item.reason)}</td><td><span class="status ${item.status.toLowerCase()}">${escapeHtml(item.status)}</span></td></tr>`).join("") : `<tr><td colspan="4" class="empty">No leave requests have been submitted.</td></tr>`;
  return layout("Leave request", `${flashFromUrl(requestUrl)}<section class="two-column"><article class="panel"><div class="panel-heading"><div><p class="eyebrow">Request time away</p><h2>Apply for leave</h2></div></div><form class="form-grid" method="post" action="/leave"><label>Leave type<select name="type" required><option>Casual leave</option><option>Medical leave</option><option>On duty</option></select></label><label>From date<input type="date" name="fromDate" required></label><label>To date<input type="date" name="toDate" required></label><label class="full-width">Reason<textarea name="reason" maxlength="300" placeholder="Briefly state the reason for your request" required></textarea></label><button type="submit">Submit request</button></form></article><aside class="tip"><h3>Leave policy</h3><p>Submit requests as early as possible. Approval is a sample workflow in this prototype and is shown as pending.</p></aside></section><section class="panel"><div class="panel-heading"><div><p class="eyebrow">Your requests</p><h2>Leave history</h2></div></div><div class="table-wrap"><table><thead><tr><th>Dates</th><th>Type</th><th>Reason</th><th>Status</th></tr></thead><tbody>${rows}</tbody></table></div></section>`, "leave", name);
}

function noticesPage(name = faculty.name) {
  const notices = readData("notices.json").sort((a, b) => b.date.localeCompare(a.date));
  const content = notices.map((notice) => `<article class="notice large"><div><span>${escapeHtml(notice.category)}</span><small>${formatDate(notice.date)}</small></div><h2>${escapeHtml(notice.title)}</h2><p>${escapeHtml(notice.body)}</p></article>`).join("");
  return layout("College notices", `<section class="panel"><div class="panel-heading"><div><p class="eyebrow">Communication desk</p><h2>Announcements for faculty</h2></div></div><div class="notice-feed">${content}</div></section>`, "notices", name);
}

function parseBody(request) {
  return new Promise((resolve, reject) => {
    let body = "";
    request.on("data", (chunk) => {
      body += chunk;
      if (body.length > 20_000) { reject(new Error("Request too large")); request.destroy(); }
    });
    request.on("end", () => resolve(querystring.parse(body)));
    request.on("error", reject);
  });
}

function requireAuth(request, response) {
  if (!getSession(request)) { redirect(response, "/"); return false; }
  return true;
}

function serveStatic(request, response) {
  const file = path.join(PUBLIC_DIR, path.basename(new URL(request.url, `http://localhost:${PORT}`).pathname));
  if (!file.startsWith(PUBLIC_DIR) || !fs.existsSync(file)) return false;
  const extension = path.extname(file);
  const types = { ".css": "text/css; charset=utf-8", ".js": "application/javascript; charset=utf-8", ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".webp": "image/webp" };
  response.writeHead(200, { "Content-Type": types[extension] || "application/octet-stream", "X-Content-Type-Options": "nosniff" });
  fs.createReadStream(file).pipe(response);
  return true;
}

ensureDataFiles();
http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || `localhost:${PORT}`}`);
  const route = url.pathname;
  try {
    if (request.method === "GET" && (route === "/styles.css" || path.extname(route))) return void serveStatic(request, response);
    if (request.method === "GET" && route === "/") return send(response, 200, loginPage());
    if (request.method === "POST" && route === "/login") {
      const form = await parseBody(request);
      const enteredId = String(form.facultyId || "").trim();
      if (enteredId && form.password === faculty.password) {
        return redirect(response, "/dashboard", `portalSession=${createSession(enteredId.slice(0, 40))}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_MS / 1000}`);
      }
      return send(response, 401, loginPage(enteredId ? "The password is incorrect." : "Please enter a faculty ID."));
    }
    if (request.method === "GET" && route === "/logout") {
      const session = getSession(request); if (session) sessions.delete(session.token);
      return redirect(response, "/", "portalSession=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0");
    }
    if (!requireAuth(request, response)) return;
    if (request.method === "GET" && route === "/dashboard") return send(response, 200, dashboardPage(request.url, displayName(request)));
    if (request.method === "GET" && route === "/attendance") return send(response, 200, attendancePage(request.url, displayName(request)));
    if (request.method === "POST" && route === "/attendance") {
      const form = await parseBody(request);
      const present = Number(form.present), total = Number(form.total);
      if (!form.date || !form.course || !form.section || !Number.isInteger(present) || !Number.isInteger(total) || present < 0 || total < 1 || present > total) {
        return redirect(response, "/attendance?message=Please+enter+valid+attendance+figures.");
      }
      const records = readData("attendance.json");
      records.push({ id: crypto.randomUUID(), date: form.date, course: String(form.course).slice(0, 80), section: String(form.section).slice(0, 10), present, total, facultyId: getSession(request)?.facultyId || faculty.id });
      writeData("attendance.json", records);
      return redirect(response, "/dashboard?message=Attendance+has+been+submitted.");
    }
    if (request.method === "GET" && route === "/leave") return send(response, 200, leavePage(request.url, displayName(request)));
    if (request.method === "POST" && route === "/leave") {
      const form = await parseBody(request);
      if (!form.type || !form.fromDate || !form.toDate || !form.reason || form.fromDate > form.toDate) return redirect(response, "/leave?message=Please+enter+a+valid+leave+request.");
      const requests = readData("leave-requests.json");
      requests.push({ id: crypto.randomUUID(), type: String(form.type).slice(0, 40), fromDate: form.fromDate, toDate: form.toDate, reason: String(form.reason).trim().slice(0, 300), status: "Pending", facultyId: getSession(request)?.facultyId || faculty.id });
      writeData("leave-requests.json", requests);
      return redirect(response, "/leave?message=Your+leave+request+was+submitted.");
    }
    if (request.method === "GET" && route === "/notices") return send(response, 200, noticesPage(displayName(request)));
    return send(response, 404, layout("Page not found", `<section class="panel"><h2>This page does not exist.</h2><p><a href="/dashboard">Return to dashboard</a></p></section>`, "", displayName(request)));
  } catch (error) {
    console.error(error);
    return send(response, 500, "<h1>Something went wrong</h1><p>Please restart the portal and try again.</p>");
  }
}).listen(PORT, () => console.log(`AVN Faculty Portal is running at http://localhost:${PORT}`));

```

---

## public/styles.css

```css
:root { --ink:#18263b; --muted:#66758a; --line:#e5eaf0; --navy:#253c6c; --blue:#0b73a8; --accent:#f5c911; --red:#df5454; --pale:#f4f8fc; --white:#fff; --green:#197a58; --amber:#9f6815; }
* { box-sizing:border-box; } body { margin:0; background:var(--pale); color:var(--ink); font-family:Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; } a { color:var(--blue); text-decoration:none; } button,.button { border:0; border-radius:9px; background:var(--blue); color:#fff; cursor:pointer; display:inline-flex; font:inherit; font-weight:700; justify-content:center; padding:12px 17px; } button:hover,.button:hover { background:#095a86; } small { color:var(--muted); display:block; } .app-shell { min-height:100vh; display:grid; grid-template-columns:248px 1fr; } .sidebar { background:var(--navy); color:#dfeaf5; display:flex; flex-direction:column; min-height:100vh; padding:25px 15px 20px; position:sticky; top:0; height:100vh; } .brand { align-items:center; color:#fff; display:flex; font-size:17px; font-weight:800; gap:10px; line-height:1.2; margin:0 10px 39px; } .brand small,.profile small { color:#b8c8d8; font-size:12px; font-weight:500; margin-top:3px; } .brand-mark { align-items:center; background:#fff; border-radius:10px; color:var(--navy); display:inline-flex; font-family:Georgia,serif; font-size:21px; font-weight:800; height:38px; justify-content:center; width:38px; } nav { display:grid; gap:5px; } nav a { border-radius:8px; color:#c8d7e5; font-size:14px; font-weight:650; padding:11px 12px; } nav a:hover,nav a.active { background:var(--blue); color:#fff; } .profile { align-items:center; border-top:1px solid #315b81; display:flex; gap:10px; margin-top:auto; padding:20px 10px 16px; } .profile strong { color:#fff; display:block; font-size:13px; } .avatar { align-items:center; background:#d5e6f6; border-radius:50%; color:var(--navy); display:flex; font-size:11px; font-weight:800; height:34px; justify-content:center; width:34px; } .logout { color:#d2e1ef; font-size:13px; font-weight:650; padding:10px; } .main { padding:36px clamp(22px, 5vw, 70px) 56px; max-width:1570px; width:100%; } .topbar { align-items:flex-start; display:flex; justify-content:space-between; margin-bottom:28px; } .topbar h1 { font-size:29px; letter-spacing:-.7px; margin:4px 0 0; } .topbar time { color:var(--muted); font-size:13px; padding-top:10px; } .eyebrow { color:#66809a; font-size:11px; font-weight:800; letter-spacing:1.05px; margin:0; text-transform:uppercase; } .hero { align-items:center; background:linear-gradient(110deg,#10395e,#1d669e); border-radius:16px; color:#fff; display:flex; justify-content:space-between; margin-bottom:22px; overflow:hidden; padding:27px 31px; } .hero p { color:#d3e3f0; margin:7px 0 20px; } .secondary { background:#fff; color:var(--navy); font-size:14px; } .secondary:hover { background:#e7f1f9; } .hero-stat { border-left:1px solid #6694bb; padding-left:31px; } .hero-stat strong { display:block; font-size:25px; } .hero-stat span { color:#d3e3f0; font-size:12px; } .metrics { display:grid; gap:17px; grid-template-columns:repeat(3,1fr); margin-bottom:22px; } .metric,.panel,.tip { background:#fff; border:1px solid var(--line); border-radius:13px; } .metric { padding:20px 22px; } .metric p { color:var(--muted); font-size:13px; margin:0 0 9px; } .metric strong { display:block; font-size:28px; letter-spacing:-.5px; margin-bottom:3px; } .metric small { font-size:12px; } .content-grid { display:grid; gap:22px; grid-template-columns:1.05fr .95fr; } .panel { padding:24px; } .panel-heading { align-items:flex-start; display:flex; justify-content:space-between; margin-bottom:18px; } .panel-heading h2 { font-size:18px; letter-spacing:-.25px; margin:4px 0 0; } .panel-heading a { font-size:13px; font-weight:700; padding-top:7px; } .activity { list-style:none; margin:0; padding:0; } .activity li { align-items:center; border-top:1px solid var(--line); display:flex; gap:11px; padding:13px 0; } .activity li strong { display:block; font-size:13px; margin-bottom:3px; } .activity li small { font-size:12px; } .dot { background:#39a978; border-radius:50%; height:8px; width:8px; } .notice-list { display:grid; gap:12px; } .notice { border-left:3px solid #4a95cb; padding:1px 0 2px 12px; } .notice span { color:#3176a9; display:block; font-size:10px; font-weight:800; letter-spacing:.5px; text-transform:uppercase; } .notice h3 { font-size:13px; margin:4px 0; } .notice p { color:var(--muted); font-size:12px; line-height:1.45; margin:0 0 4px; } .notice small { font-size:11px; } .two-column { align-items:start; display:grid; gap:22px; grid-template-columns:minmax(0,1fr) 270px; margin-bottom:22px; } .tip { background:#edf6fc; border-color:#d6e9f7; padding:21px; } .tip h3 { font-size:15px; margin:0 0 9px; } .tip p { color:#54728d; font-size:13px; line-height:1.55; margin:0; } .form-grid { display:grid; gap:16px; grid-template-columns:repeat(2,minmax(0,1fr)); } label { color:#42546a; display:grid; font-size:12px; font-weight:750; gap:7px; } input,select,textarea { background:#fff; border:1px solid #cfd9e3; border-radius:8px; color:var(--ink); font:inherit; font-size:14px; outline:none; padding:11px 12px; width:100%; } input:focus,select:focus,textarea:focus { border-color:#408ac0; box-shadow:0 0 0 3px #ddecf8; } textarea { min-height:92px; resize:vertical; } .form-grid button { grid-column:1 / -1; justify-self:start; margin-top:4px; } .full-width { grid-column:1 / -1; } .table-wrap { overflow-x:auto; } table { border-collapse:collapse; font-size:13px; min-width:620px; width:100%; } th { color:#708095; font-size:11px; letter-spacing:.6px; padding:0 12px 11px; text-align:left; text-transform:uppercase; } td { border-top:1px solid var(--line); padding:13px 12px; } td:first-child,th:first-child { padding-left:0; } .status { border-radius:20px; display:inline-block; font-size:11px; font-weight:750; padding:4px 8px; } .status.success { background:#e5f6ee; color:var(--green); } .status.pending { background:#fff4df; color:var(--amber); } .empty { color:var(--muted); font-size:13px; padding:20px 0!important; text-align:center; } .flash { background:#e5f6ee; border:1px solid #bce5d0; border-radius:9px; color:#166746; font-size:13px; font-weight:650; margin-bottom:18px; padding:11px 13px; } .notice-feed { display:grid; gap:15px; } .notice.large { border:1px solid var(--line); border-left:4px solid #4a95cb; border-radius:8px; padding:17px 19px; } .notice.large > div { align-items:center; display:flex; justify-content:space-between; } .notice.large h2 { font-size:16px; margin:9px 0 5px; } .notice.large p { font-size:13px; max-width:780px; } .login-page { align-items:center; background:linear-gradient(135deg,#e9f2f9,#f9fbfd); display:flex; justify-content:center; min-height:100vh; padding:20px; } .login-card { background:#fff; border:1px solid #dae4ed; border-radius:17px; box-shadow:0 16px 46px #2547651d; max-width:420px; padding:38px; width:100%; } .login-brand { align-items:center; color:var(--navy); display:flex; font-size:16px; gap:10px; } .login-brand strong { display:block; } .login-brand small { font-size:12px; } .login-card h1 { font-size:25px; letter-spacing:-.5px; margin:34px 0 7px; } .login-card > p { color:var(--muted); font-size:14px; line-height:1.5; margin:0 0 23px; } .login-card form { display:grid; gap:15px; } .login-card button { margin-top:4px; width:100%; } .demo-note { background:#f0f7fc; border-radius:8px; color:#4d6580; font-size:12px; line-height:1.7; margin-top:24px; padding:11px 13px; } .error { background:#fdeeee; border:1px solid #f1c8c8; border-radius:8px; color:#a23a3a; font-size:13px; margin-bottom:15px; padding:10px 12px; }
@media (max-width:850px) { .app-shell { grid-template-columns:1fr; } .sidebar { height:auto; min-height:0; padding:15px 18px; position:static; } .brand { margin:0 0 14px; } nav { display:flex; overflow-x:auto; } nav a { white-space:nowrap; } .profile,.logout { display:none; } .main { padding:26px 20px 40px; } .content-grid,.two-column { grid-template-columns:1fr; } .topbar time { display:none; } } @media (max-width:560px) { .metrics,.form-grid { grid-template-columns:1fr; } .hero { align-items:flex-start; flex-direction:column; gap:21px; padding:23px; } .hero-stat { border-left:0; border-top:1px solid #6694bb; padding-left:0; padding-top:17px; width:100%; } .panel { padding:18px; } .topbar h1 { font-size:25px; } }

/* --- AVNIET branding --- */
.brand img { background:#fff; border-radius:8px; height:38px; object-fit:contain; padding:3px; width:38px; }
.brand span { line-height:1.15; }
.eyebrow { color:var(--blue); font-weight:700; letter-spacing:.06em; text-transform:uppercase; }
.panel-heading h2 { border-left:4px solid var(--accent); padding-left:10px; }
.site-footer { align-items:flex-start; border-top:1px solid var(--line); color:var(--muted); display:flex; flex-wrap:wrap; gap:18px 40px; justify-content:space-between; margin-top:34px; padding-top:20px; font-size:13px; }
.site-footer strong { color:var(--navy); display:block; font-size:14px; margin-bottom:4px; }
.site-footer a { color:var(--blue); font-weight:700; }
.login-page { flex-direction:column; gap:20px; justify-content:center; }
.login-brand img { height:54px; width:auto; }
.login-brand strong { font-size:15px; line-height:1.3; }
.official-link { border-top:1px dashed var(--line); color:var(--blue); display:block; font-size:13px; font-weight:700; margin-top:16px; padding-top:14px; text-align:center; }
.login-footer { color:var(--muted); font-size:12px; line-height:1.6; max-width:560px; text-align:center; }

```

---

## data/notices.json

```json
[
  {
    "id": 1,
    "title": "Internal marks submission",
    "body": "Please verify and submit internal assessment marks for the current semester by 15 December.",
    "date": "2026-12-05",
    "category": "Examination"
  },
  {
    "id": 2,
    "title": "Semester review meeting",
    "body": "Department coordinators will meet on Friday at 2:30 PM in the seminar hall.",
    "date": "2026-12-03",
    "category": "Academic"
  },
  {
    "id": 3,
    "title": "ATAL Faculty Development Programme",
    "body": "The AICTE ATAL Academy approved FDP on \"Adaptive Intelligent Circuits for Edge AI Devices\" was successfully inaugurated at AVNIET.",
    "date": "2026-08-18",
    "category": "Professional development"
  },
  {
    "id": 4,
    "title": "MSME Idea Hackathon 6.0",
    "body": "Registrations are open for MSME Idea Hackathon 6.0 with funding up to ₹15 Lakhs. Apply through AVNIET (MSME Host Institute).",
    "date": "2026-07-01",
    "category": "Research"
  },
  {
    "id": 5,
    "title": "Admissions open — Academic Year 2026–27",
    "body": "Admissions are open for B.Tech programmes in CSE, CSE (AI & ML), CSE (Data Science), CSE (Cyber Security), AI & DS, ECE, Civil and Mechanical.",
    "date": "2026-06-15",
    "category": "Admissions"
  },
  {
    "id": 6,
    "title": "Centers of Excellence inaugurated",
    "body": "Centers of Excellence in Robotics & Drone Technology, sponsored by e-Yantra, IIT Bombay, were inaugurated on 23 March 2026.",
    "date": "2026-03-23",
    "category": "Achievement"
  }
]

```

---

## data/attendance.json

```json
[
  {
    "id": "c81b8ada-37af-4085-b34a-00378db76393",
    "date": "2026-12-07",
    "course": "CSE — Data Structures",
    "section": "A",
    "present": 42,
    "total": 48,
    "facultyId": "SWETHA"
  },
  {
    "id": "6695904e-c21e-45e9-b924-ffb54b5405ca",
    "date": "2026-12-07",
    "course": "CSE (Data Science) — Data Analytics",
    "section": "A",
    "present": 45,
    "total": 50,
    "facultyId": "SWETHA"
  },
  {
    "id": "04ad0af7-f674-4cad-b73b-fefe233e9ae4",
    "date": "2026-12-07",
    "course": "CSE (AI & ML) — Machine Learning",
    "section": "C",
    "present": 49,
    "total": 60,
    "facultyId": "SWETHA"
  },
  {
    "id": "3aa28a9d-e05e-4563-8307-afc915011b27",
    "date": "2026-12-08",
    "course": "CSE (AI & ML) — Machine Learning",
    "section": "A",
    "present": 35,
    "total": 60,
    "facultyId": "SWETHA"
  }
]
```

---

## data/leave-requests.json

```json
[
  {
    "id": "d2ce85f0-3b91-492a-8394-17cfd759f57d",
    "type": "Casual leave",
    "fromDate": "2026-12-10",
    "toDate": "2026-12-17",
    "reason": "I need to attend a marriage ceremony.Kindly grant me leave for these seven days.",
    "status": "Pending",
    "facultyId": "SWETHA"
  }
]
```

---

## README.md

```markdown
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

```
