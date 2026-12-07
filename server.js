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
