"use strict";

/* ============ DATA ============ */
const SERVICES = [
  { id: "cardiology",  icon: "❤️", name: "Cardiology",    desc: "Heart checkups, ECG, echocardiography and cardiac care." },
  { id: "pediatrics",  icon: "🧸", name: "Pediatrics",    desc: "Child healthcare, vaccinations and growth monitoring." },
  { id: "orthopedics", icon: "🦴", name: "Orthopedics",   desc: "Bone, joint and sports injury treatment." },
  { id: "dermatology", icon: "🧴", name: "Dermatology",   desc: "Skin, hair and nail conditions and treatments." },
  { id: "neurology",   icon: "🧠", name: "Neurology",     desc: "Brain, spine and nervous system disorders." },
  { id: "general",     icon: "🩺", name: "General Medicine", desc: "Routine checkups, fever, infections and preventive care." }
];

// days: 0 = Sunday ... 6 = Saturday
const DOCTORS = [
  { id: 1, name: "Dr. Sarah Johnson", specialty: "cardiology",  exp: 14, fee: 80, days: [1, 3, 5] },
  { id: 2, name: "Dr. Michael Chen",  specialty: "pediatrics",  exp: 9,  fee: 60, days: [1, 2, 4, 6] },
  { id: 3, name: "Dr. Aisha Khan",    specialty: "dermatology", exp: 7,  fee: 70, days: [2, 4, 6] },
  { id: 4, name: "Dr. David Okafor",  specialty: "orthopedics", exp: 18, fee: 90, days: [1, 2, 3, 4, 5] },
  { id: 5, name: "Dr. Priya Sharma",  specialty: "neurology",   exp: 12, fee: 95, days: [3, 5, 6] },
  { id: 6, name: "Dr. Tom Alvarez",   specialty: "general",     exp: 10, fee: 40, days: [1, 2, 3, 4, 5, 6] }
];

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const STORAGE_KEY = "carepoint_appointments";

/* ============ HELPERS ============ */
const $ = (sel) => document.querySelector(sel);
const titleCase = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const serviceName = (id) => (SERVICES.find((s) => s.id === id) || {}).name || titleCase(id);
const getDoctor = (id) => DOCTORS.find((d) => d.id === Number(id));
const initials = (name) => name.replace("Dr. ", "").split(" ").map((w) => w[0]).join("");

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().split("T")[0];
}

function formatDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: "short", year: "numeric", month: "short", day: "numeric"
  });
}

function dayOfWeek(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).getDay();
}

function formatTime(t) {
  const [h, m] = t.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")} ${suffix}`;
}

// 9:00 – 16:30, every 30 minutes, lunch break 13:00–14:00
function generateSlots() {
  const slots = [];
  for (let h = 9; h < 17; h++) {
    if (h === 13) continue;
    ["00", "30"].forEach((m) => slots.push(`${String(h).padStart(2, "0")}:${m}`));
  }
  return slots;
}

/* ============ STORAGE ============ */
function loadAppointments() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveAppointments(list) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); }
  catch { showToast("Could not save – storage unavailable."); }
}

/* ============ RENDER: SERVICES ============ */
function renderServices() {
  const grid = $("#servicesGrid");
  grid.innerHTML = "";
  SERVICES.forEach((s) => {
    const card = el("article", "card");
    card.append(el("div", "icon", s.icon), el("h3", "", s.name), el("p", "", s.desc));
    const btn = el("button", "btn btn-outline small", "Find a doctor");
    btn.type = "button";
    btn.addEventListener("click", () => {
      $("#specialtyFilter").value = s.id;
      $("#doctorSearch").value = "";
      renderDoctors();
      $("#doctors").scrollIntoView();
    });
    card.append(btn);
    grid.append(card);
  });
}

/* ============ RENDER: DOCTORS ============ */
function populateSpecialtyOptions() {
  const filter = $("#specialtyFilter");
  filter.innerHTML = "";
  filter.append(new Option("All specialties", "all"));
  SERVICES.forEach((s) => filter.append(new Option(s.name, s.id)));
}

function renderDoctors() {
  const query = $("#doctorSearch").value.trim().toLowerCase();
  const spec = $("#specialtyFilter").value;
  const grid = $("#doctorsGrid");
  grid.innerHTML = "";

  const results = DOCTORS.filter((d) =>
    d.name.toLowerCase().includes(query) && (spec === "all" || d.specialty === spec)
  );

  results.forEach((d) => {
    const card = el("article", "card");
    card.append(
      el("div", "avatar", initials(d.name)),
      el("h3", "", d.name),
      el("span", "badge", serviceName(d.specialty)),
      el("p", "meta", `${d.exp} yrs experience • Fee $${d.fee}`),
      el("p", "meta", `Available: ${d.days.map((n) => DAY_NAMES[n]).join(", ")}`)
    );
    const btn = el("button", "btn btn-primary small", "Book now");
    btn.type = "button";
    btn.addEventListener("click", () => {
      $("#doctorSelect").value = d.id;
      updateDateHint();
      renderSlots();
      $("#booking").scrollIntoView();
    });
    card.append(btn);
    grid.append(card);
  });

  $("#doctorsEmpty").classList.toggle("hidden", results.length > 0);
}

/* ============ BOOKING FORM ============ */
let selectedTime = "";

function populateDoctorSelect() {
  const select = $("#doctorSelect");
  select.innerHTML = "";
  select.append(new Option("Select a doctor", ""));
  DOCTORS.forEach((d) =>
    select.append(new Option(`${d.name} – ${serviceName(d.specialty)}`, d.id))
  );
}

function updateDateHint() {
  const doc = getDoctor($("#doctorSelect").value);
  $("#dateHint").textContent = doc
    ? `${doc.name} is available on: ${doc.days.map((n) => DAY_NAMES[n]).join(", ")}`
    : "";
}

function renderSlots() {
  const box = $("#slots");
  const doctorId = $("#doctorSelect").value;
  const date = $("#date").value;
  selectedTime = "";
  box.innerHTML = "";

  if (!doctorId || !date) {
    box.append(el("p", "hint", "Select a doctor and date to see available slots."));
    return;
  }

  const doc = getDoctor(doctorId);
  if (!doc.days.includes(dayOfWeek(date))) {
    box.append(el("p", "hint", `${doc.name} is not available on this day. Please pick another date.`));
    return;
  }

  const taken = loadAppointments()
    .filter((a) => a.doctorId === doc.id && a.date === date)
    .map((a) => a.time);

  const now = new Date();
  const isToday = date === todayISO();

  generateSlots().forEach((t) => {
    const [h, m] = t.split(":").map(Number);
    const past = isToday && (h < now.getHours() || (h === now.getHours() && m <= now.getMinutes()));
    const btn = el("button", "slot", formatTime(t));
    btn.type = "button";
    btn.dataset.time = t;
    btn.disabled = taken.includes(t) || past;
    btn.setAttribute("role", "radio");
    btn.setAttribute("aria-checked", "false");
    btn.addEventListener("click", () => {
      box.querySelectorAll(".slot").forEach((s) => {
        s.classList.remove("selected");
        s.setAttribute("aria-checked", "false");
      });
      btn.classList.add("selected");
      btn.setAttribute("aria-checked", "true");
      selectedTime = t;
      setError("time", "");
    });
    box.append(btn);
  });

  if (!box.querySelector(".slot:not(:disabled)")) {
    box.append(el("p", "hint", "No free slots on this date. Try another day."));
  }
}

/* ---- validation ---- */
function setError(field, msg) {
  const err = $(`#${field}Error`);
  if (err) err.textContent = msg;
  const input = $(`#${field}`) || $(`#${field}Select`);
  if (input && input.closest(".field")) input.closest(".field").classList.toggle("invalid", Boolean(msg));
}

function validateForm() {
  let ok = true;
  const name = $("#name").value.trim();
  const phone = $("#phone").value.trim();
  const email = $("#email").value.trim();
  const doctorId = $("#doctorSelect").value;
  const date = $("#date").value;

  if (name.length < 3) { setError("name", "Please enter your full name (min 3 characters)."); ok = false; } else setError("name", "");
  if (!/^\+?[0-9\s\-]{7,15}$/.test(phone)) { setError("phone", "Enter a valid phone number."); ok = false; } else setError("phone", "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { setError("email", "Enter a valid email address."); ok = false; } else setError("email", "");
  if (!doctorId) { setError("doctor", "Please choose a doctor."); ok = false; } else setError("doctor", "");

  if (!date) { setError("date", "Please choose a date."); ok = false; }
  else if (date < todayISO()) { setError("date", "Date cannot be in the past."); ok = false; }
  else if (doctorId && !getDoctor(doctorId).days.includes(dayOfWeek(date))) {
    setError("date", "Doctor is not available on this day."); ok = false;
  } else setError("date", "");

  if (!selectedTime) { setError("time", "Please select a time slot."); ok = false; } else setError("time", "");
  return ok;
}

function handleSubmit(e) {
  e.preventDefault();
  if (!validateForm()) return;

  const doctorId = Number($("#doctorSelect").value);
  const date = $("#date").value;
  const list = loadAppointments();

  // Double-booking guard (re-check at submit time)
  if (list.some((a) => a.doctorId === doctorId && a.date === date && a.time === selectedTime)) {
    showToast("That slot was just taken. Please choose another.");
    renderSlots();
    return;
  }

  const appt = {
    id: Date.now(),
    name: $("#name").value.trim(),
    phone: $("#phone").value.trim(),
    email: $("#email").value.trim(),
    reason: $("#reason").value.trim(),
    doctorId, date, time: selectedTime
  };
  list.push(appt);
  saveAppointments(list);

  showConfirmation(appt);
  $("#bookingForm").reset();
  selectedTime = "";
  updateDateHint();
  renderSlots();
  renderAppointments();
}

/* ============ APPOINTMENTS LIST ============ */
function renderAppointments() {
  const box = $("#appointmentList");
  box.innerHTML = "";
  const list = loadAppointments().sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));

  if (!list.length) {
    box.append(el("p", "empty", "You have no appointments yet."));
    return;
  }

  list.forEach((a) => {
    const doc = getDoctor(a.doctorId);
    const row = el("div", "appt");
    const info = el("div");
    info.append(
      el("h4", "", `${doc.name} • ${serviceName(doc.specialty)}`),
      el("p", "", `${formatDate(a.date)} at ${formatTime(a.time)}`),
      el("p", "", `Patient: ${a.name}`)
    );
    const cancel = el("button", "btn btn-danger small", "Cancel");
    cancel.type = "button";
    cancel.addEventListener("click", () => {
      if (!confirm("Cancel this appointment?")) return;
      saveAppointments(loadAppointments().filter((x) => x.id !== a.id));
      renderAppointments();
      renderSlots();
      showToast("Appointment cancelled.");
    });
    row.append(info, cancel);
    box.append(row);
  });
}

/* ============ MODAL / TOAST ============ */
function showConfirmation(a) {
  const doc = getDoctor(a.doctorId);
  const body = $("#modalBody");
  body.innerHTML = "";
  [
    ["Patient", a.name],
    ["Doctor", doc.name],
    ["Department", serviceName(doc.specialty)],
    ["Date", formatDate(a.date)],
    ["Time", formatTime(a.time)],
    ["Fee", `$${doc.fee}`]
  ].forEach(([k, v]) => {
    const p = el("p");
    p.append(el("strong", "", `${k}: `), document.createTextNode(v));
    body.append(p);
  });
  $("#modal").classList.remove("hidden");
  $("#modalClose").focus();
}

function closeModal() { $("#modal").classList.add("hidden"); }

let toastTimer;
function showToast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2800);
}

/* ============ INIT ============ */
function init() {
  $("#year").textContent = new Date().getFullYear();

  // mobile menu
  const toggle = $("#menuToggle");
  const menu = $("#navMenu");
  toggle.addEventListener("click", () => {
    const open = menu.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  menu.addEventListener("click", (e) => {
    if (e.target.tagName === "A") { menu.classList.remove("open"); toggle.setAttribute("aria-expanded", "false"); }
  });

  // render
  renderServices();
  populateSpecialtyOptions();
  renderDoctors();
  populateDoctorSelect();
  renderAppointments();

  // doctor filters
  $("#doctorSearch").addEventListener("input", renderDoctors);
  $("#specialtyFilter").addEventListener("change", renderDoctors);
  $("#clearFilters").addEventListener("click", () => {
    $("#doctorSearch").value = "";
    $("#specialtyFilter").value = "all";
    renderDoctors();
  });

  // booking form
  $("#date").min = todayISO();
  $("#doctorSelect").addEventListener("change", () => { updateDateHint(); renderSlots(); });
  $("#date").addEventListener("change", renderSlots);
  $("#bookingForm").addEventListener("submit", handleSubmit);

  // modal
  $("#modalClose").addEventListener("click", closeModal);
  $("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") closeModal(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeModal(); });
}

document.addEventListener("DOMContentLoaded", init);