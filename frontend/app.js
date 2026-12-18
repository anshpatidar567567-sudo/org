const API_BASE = "http://localhost:4000";
const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const rs = (amount) => `₹${Number(amount || 0).toLocaleString("en-IN")}`;
const escapeHtml = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
}[char]));
const state = {
  token: sessionStorage.getItem("secretServiceToken"),
  user: null,
  events: [],
  currentEvent: null,
  quantity: 1,
  category: "All",
  city: "All",
  authMode: "login",
  adminTab: "events",
};

async function api(path, options = {}) {
  const headers = { Accept: "application/json", ...(options.headers || {}) };
  if (state.token) headers.Authorization = `Bearer ${state.token}`;
  if (options.body) headers["Content-Type"] = "application/json";
  let response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new Error(`Backend se connection nahi ho raha. API check karein: ${API_BASE}`);
  }
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && state.token) clearSession();
    throw new Error(payload.error?.message || "Request complete nahi ho saki.");
  }
  return payload;
}

function showMessage(element, message, isError = false) {
  element.textContent = message;
  element.style.color = isError ? "#ef9c91" : "var(--gold)";
}

function clearSession() {
  state.token = null;
  state.user = null;
  sessionStorage.removeItem("secretServiceToken");
  updateAccountUI();
}

function formatEventDate(date, timeZone) {
  const value = new Date(date);
  if (Number.isNaN(value.getTime())) return "Date to be announced";
  const options = { weekday: "short", day: "numeric", month: "short", year: "numeric" };
  try {
    return new Intl.DateTimeFormat("en-IN", { ...options, timeZone }).format(value);
  } catch {
    return new Intl.DateTimeFormat("en-IN", options).format(value);
  }
}

function formatEventTime(start, end, timeZone) {
  const options = { hour: "numeric", minute: "2-digit" };
  try {
    const formatter = new Intl.DateTimeFormat("en-IN", { ...options, timeZone });
    return `${formatter.format(new Date(start))} – ${formatter.format(new Date(end))}`;
  } catch {
    const formatter = new Intl.DateTimeFormat("en-IN", options);
    return `${formatter.format(new Date(start))} – ${formatter.format(new Date(end))}`;
  }
}

function eventDateTime(event) {
  return `${formatEventDate(event.startsAt, event.timeZone)} · ${formatEventTime(event.startsAt, event.endsAt, event.timeZone)}`;
}

function renderCategoryFilters() {
  const categories = ["All", "Couples", "Singles Meetup", "Close Circle"];
  $("#chips").innerHTML = categories.map((category) => `
    <button class="${state.category === category ? "on" : ""}" type="button" data-category="${escapeHtml(category)}">${escapeHtml(category)}</button>
  `).join("");
}

function renderCityFilter() {
  const cities = [...new Set(state.events.map((event) => event.city))].sort();
  if (state.city !== "All" && !cities.includes(state.city)) state.city = "All";
  $("#cityFilter").innerHTML = [
    '<option value="All">All Cities</option>',
    ...cities.map((city) => `<option value="${escapeHtml(city)}">${escapeHtml(city)}</option>`),
  ].join("");
  $("#cityFilter").value = state.city;
}

function renderEvents() {
  const filtered = state.events.filter((event) =>
    (state.category === "All" || event.category === state.category)
    && (state.city === "All" || event.city === state.city));

  if (!filtered.length) {
    $("#events").innerHTML = `<div class="empty" style="padding:40px 10px">${state.events.length
      ? "Is filter ke liye abhi koi event nahi hai.<br>Doosri city ya category try karein."
      : "Abhi koi public event listed nahi hai."}</div>`;
    return;
  }

  $("#events").innerHTML = filtered.map((event) => `
    <button class="event-card" type="button" data-event-id="${escapeHtml(event._id)}">
      <div class="art" style="--a:${escapeHtml(event.artColorA)};--b:${escapeHtml(event.artColorB)}">
        ${event.images?.[0] ? `<img src="${escapeHtml(event.images[0])}" alt="" loading="lazy" referrerpolicy="no-referrer">` : ""}
        <span class="badge">${escapeHtml(event.category)}</span>
        <span class="city-tag">${escapeHtml(event.city)}</span>
      </div>
      <div class="info">
        <h3>${escapeHtml(event.title)}</h3>
        <div class="meta">${escapeHtml(eventDateTime(event))}</div>
        <p class="desc-preview">${escapeHtml(event.description)}</p>
        <div class="row price">
          <div><b>${rs(event.price)}</b> <span class="meta">${event.ticketUnit === "per_couple" ? "per couple" : "per person"}</span></div>
          <span class="go">VIEW & BOOK →</span>
        </div>
      </div>
    </button>
  `).join("");
}

async function loadEvents() {
  try {
    const result = await api("/api/events?limit=100");
    state.events = result.data;
    renderCityFilter();
    renderEvents();
  } catch (error) {
    $("#events").innerHTML = `<div class="empty">${escapeHtml(error.message)}<br><button class="secondary" id="retryEvents">Try again</button></div>`;
  }
}

function updateBill() {
  const event = state.currentEvent;
  if (!event) return;
  const subtotal = event.price * state.quantity;
  const fee = Math.round(subtotal * 0.05);
  const quantityLabel = event.ticketUnit === "per_couple"
    ? (state.quantity > 1 ? "couples" : "couple")
    : (state.quantity > 1 ? "passes" : "pass");
  $("#count").textContent = `${state.quantity} ${quantityLabel}`;
  $("#bill").innerHTML = `
    <div><span>Pass (${state.quantity} × ${rs(event.price)})</span><span>${rs(subtotal)}</span></div>
    <div><span>Vetting & platform fee (5%)</span><span>${rs(fee)}</span></div>
    <div class="total"><span>Total · LGPay online payment</span><span>${rs(subtotal + fee)}</span></div>
  `;
}

function openEvent(event) {
  state.currentEvent = event;
  state.quantity = 1;
  $("#eName").textContent = event.title;
  $("#eMeta").textContent = `${event.category} · ${event.city} · Private location`;
  $("#eDate").textContent = formatEventDate(event.startsAt, event.timeZone);
  $("#eTime").textContent = formatEventTime(event.startsAt, event.endsAt, event.timeZone);
  $("#eDesc").textContent = event.description;
  $("#passLabel").textContent = event.ticketUnit === "per_couple" ? "Number of Couples" : "Number of Passes";
  $("#plus").disabled = event.maxPerBooking <= 1;
  $("#book").disabled = false;
  $("#eImages").innerHTML = (event.images || []).map((image, index) => `
    <img src="${escapeHtml(image)}" alt="${escapeHtml(event.title)} image ${index + 1}" loading="lazy" referrerpolicy="no-referrer">
  `).join("");
  $("#book").textContent = state.user ? "PAY WITH LGPAY" : "SIGN IN TO PAY";
  updateBill();
  $("#sheet").classList.add("on");
  $(".panel").scrollTop = 0;
}

function openLgPayCheckout(data) {
  if (!data?.order?.payUrl) throw new Error("LGPay payment URL was not returned.");
  window.location.assign(data.order.payUrl);
}

function renderBookings(bookings) {
  if (!bookings.length) {
    $("#tickets").innerHTML = `<div class="empty">Abhi koi booking nahi hai.<br>Secret Events se apna pass request karein.</div>`;
    return;
  }
  $("#tickets").innerHTML = bookings.map((booking) => {
    const event = booking.eventId;
    const eventTitle = event?.title || "Event no longer available";
    const dateLine = event?.startsAt
      ? `${formatEventDate(event.startsAt, event.timeZone)} · ${formatEventTime(event.startsAt, event.endsAt, event.timeZone)}`
      : "Event details unavailable";
    const venue = booking.status === "confirmed" && event?.venue
      ? escapeHtml(event.venue)
      : "Private location";
    return `
      <div class="ticket">
        <div class="row"><span class="caps" style="color:var(--gold)">${escapeHtml(booking.passId)}</span><span class="status">${escapeHtml(booking.status)}</span></div>
        <h3 style="font-size:24px;margin:8px 0">${escapeHtml(eventTitle)}</h3>
        <div class="meta">${escapeHtml(event?.city || "")} · ${venue}</div>
        <div class="meta" style="margin-top:4px">${escapeHtml(dateLine)} · ${booking.quantity} pass(es)</div>
        <div class="row price"><span class="meta">Total · ${escapeHtml(booking.paymentStatus)}</span><b>${rs(booking.totalAmount)}</b></div>
       ${booking.status === "pending" && booking.paymentStatus === "unpaid" && booking.lgpayOrderId
    ? `<button class="cta small-cta" type="button" data-resume-payment="${escapeHtml(booking._id)}">PAY WITH LGPAY</button>`
    : ""}
        ${booking.status === "pending" && !booking.lgpayOrderId
    ? `<button class="secondary small-cta" type="button" data-cancel-booking="${escapeHtml(booking._id)}">Cancel request</button>`
    : ""}
      </div>`;
  }).join("");
}

async function loadBookings() {
  if (!state.user) {
    $("#tickets").innerHTML = `<div class="empty">Apne passes dekhne ke liye <button class="secondary" id="signInForPasses">sign in</button> karein.</div>`;
    return;
  }
  try {
    const result = await api("/api/bookings/mine?limit=100");
    renderBookings(result.data);
  } catch (error) {
    $("#tickets").innerHTML = `<div class="empty">${escapeHtml(error.message)}</div>`;
  }
}

function updateAccountUI() {
  const signedIn = Boolean(state.user);
  $("#authButton").textContent = signedIn ? "SIGN OUT" : "SIGN IN";
  $("#adminNav").hidden = state.user?.role !== "admin";
  $("#join").textContent = signedIn ? "MEMBERSHIP APPLICATIONS COMING SOON" : "SIGN IN TO APPLY";
  $("#join").disabled = true;
}

function openAuth(mode = "login") {
  state.authMode = mode;
  const register = mode === "register";
  $("#authTitle").textContent = register ? "Create account" : "Sign in";
  $("#authHint").textContent = register
    ? "Account banane ke liye 21+ confirmation zaroori hai."
    : "Apne account se sign in karein.";
  $("#nameField").hidden = !register;
  $("#phoneField").hidden = !register;
  $("#adultField").hidden = !register;
  $("#authForm").elements.name.required = register;
  $("#authForm").elements.confirmAdult.required = register;
  $("#authForm").elements.password.autocomplete = register ? "new-password" : "current-password";
  $("#authSubmit").textContent = register ? "CREATE ACCOUNT" : "SIGN IN";
  $("#authToggle").textContent = register ? "Pehle se account hai? Sign in" : "Naya account banayein";
  $("#authMessage").textContent = "";
  $("#authForm").reset();
  $("#authSheet").classList.add("on");
}

async function loadAdminSummary() {
  const result = await api("/api/admin/summary");
  const { events, users, bookings } = result.data;
  $("#adminStats").innerHTML = [
    ["Published events", events.published],
    ["All events", events.total],
    ["Registered users", users.total],
    ["Bookings", bookings.total],
    ["Pending requests", bookings.pending],
    ["Paid amount", rs(bookings.paidAmount)],
  ].map(([label, value]) => `<div class="stat"><span class="caps">${escapeHtml(label)}</span><b>${escapeHtml(value)}</b></div>`).join("");
}

function renderAdminEvents(events) {
  $("#adminEventList").innerHTML = events.length ? events.map((event) => `
    <div class="admin-item">
      <div class="row"><b>${escapeHtml(event.title)}</b><span class="status">${escapeHtml(event.status)}</span></div>
      <p>${escapeHtml(event.city)} · ${escapeHtml(event.category)} · ${escapeHtml(eventDateTime(event))}</p>
      <p>${escapeHtml(event.venue)} · ${rs(event.price)} · ${event.reservedCount}/${event.capacity} reserved</p>
      <div class="admin-actions">
        <button type="button" data-edit-event="${escapeHtml(event._id)}">Edit</button>
        ${event.status !== "archived" ? `<button class="danger" type="button" data-archive-event="${escapeHtml(event._id)}">Archive</button>` : ""}
      </div>
    </div>`).join("") : `<div class="empty">Abhi koi event nahi hai. Upar form se event create karein.</div>`;
}

function renderAdminBookings(bookings) {
  $("#adminBookingList").innerHTML = bookings.length ? bookings.map((booking) => `
    <div class="admin-item">
      <div class="row"><b>${escapeHtml(booking.eventId?.title || "Event unavailable")}</b><span class="status">${escapeHtml(booking.status)}</span></div>
      <p>${escapeHtml(booking.userId?.name || "User")} · ${escapeHtml(booking.userId?.email || "")} · ${escapeHtml(booking.userId?.phone || "No phone")}</p>
      <p>${escapeHtml(booking.passId)} · ${booking.quantity} pass(es) · ${rs(booking.totalAmount)} · ${escapeHtml(booking.paymentStatus)}</p>
      <p>${escapeHtml(booking.eventId?.city || "")} · ${escapeHtml(booking.eventId?.venue || "")}</p>
      <div class="admin-actions">
        ${booking.status === "pending" && !booking.lgpayOrderId
    ? `<button class="danger" type="button" data-booking-status="${escapeHtml(booking._id)}" data-status="cancelled">Cancel unpaid request</button>`
    : ""}
      </div>
    </div>`).join("") : `<div class="empty">Abhi koi booking nahi hai.</div>`;
}

function renderAdminUsers(users) {
  $("#adminUserList").innerHTML = users.length ? users.map((user) => `
    <div class="admin-item">
      <b>${escapeHtml(user.name)}</b>
      <p>${escapeHtml(user.email)} · ${escapeHtml(user.phone || "No phone")}</p>
      <p>${Number(user.bookingCount)} booking(s) · Joined ${escapeHtml(formatEventDate(user.createdAt))}</p>
    </div>`).join("") : `<div class="empty">Abhi koi registered user nahi hai.</div>`;
}

async function loadAdminEvents() {
  const result = await api("/api/admin/events?limit=100");
  renderAdminEvents(result.data);
}

async function loadAdminBookings() {
  const result = await api("/api/admin/bookings?limit=100");
  renderAdminBookings(result.data);
}

async function loadAdminUsers() {
  const result = await api("/api/admin/users?limit=100");
  renderAdminUsers(result.data);
}

async function loadAdmin() {
  if (state.user?.role !== "admin") return;
  try {
    await Promise.all([loadAdminSummary(), loadAdminEvents()]);
    if (state.adminTab === "bookings") await loadAdminBookings();
    if (state.adminTab === "users") await loadAdminUsers();
  } catch (error) {
    $("#adminStats").innerHTML = `<div class="notice">${escapeHtml(error.message)}</div>`;
  }
}

function selectAdminTab(tab) {
  state.adminTab = tab;
  $$("#adminTabs button").forEach((button) => button.classList.toggle("on", button.dataset.adminTab === tab));
  $("#adminEvents").hidden = tab !== "events";
  $("#adminBookings").hidden = tab !== "bookings";
  $("#adminUsers").hidden = tab !== "users";
  if (tab === "bookings") loadAdminBookings().catch((error) => showMessage($("#adminBookingList"), error.message, true));
  if (tab === "users") loadAdminUsers().catch((error) => showMessage($("#adminUserList"), error.message, true));
}

async function restoreSession() {
  if (!state.token) return;
  try {
    const result = await api("/api/auth/me");
    state.user = result.data;
  } catch (error) {
    if (!state.token) return;
    if (error.message.startsWith("Backend se connection")) {
      $("#authMessage").textContent = error.message;
      return;
    }
    clearSession();
  }
}

$("#chips").addEventListener("click", (event) => {
  const button = event.target.closest("[data-category]");
  if (!button) return;
  state.category = button.dataset.category;
  renderCategoryFilters();
  renderEvents();
});

$("#cityFilter").addEventListener("change", (event) => {
  state.city = event.target.value;
  renderEvents();
});

$("#events").addEventListener("click", (event) => {
  if (event.target.closest("#retryEvents")) return loadEvents();
  const card = event.target.closest("[data-event-id]");
  if (!card) return;
  const selected = state.events.find((item) => item._id === card.dataset.eventId);
  if (selected) openEvent(selected);
});

$("#minus").addEventListener("click", () => {
  state.quantity = Math.max(1, state.quantity - 1);
  $("#plus").disabled = false;
  updateBill();
});

$("#plus").addEventListener("click", () => {
  state.quantity = Math.min(state.currentEvent.maxPerBooking, state.quantity + 1);
  $("#plus").disabled = state.quantity >= state.currentEvent.maxPerBooking;
  updateBill();
});

$("#x").addEventListener("click", () => $("#sheet").classList.remove("on"));
$("#sheet").addEventListener("click", (event) => {
  if (event.target.id === "sheet") $("#sheet").classList.remove("on");
});
$("#authClose").addEventListener("click", () => $("#authSheet").classList.remove("on"));
$("#authSheet").addEventListener("click", (event) => {
  if (event.target.id === "authSheet") $("#authSheet").classList.remove("on");
});

$("#book").addEventListener("click", async () => {
  if (!state.user) {
    $("#sheet").classList.remove("on");
    openAuth("login");
    return;
  }
  $("#book").disabled = true;
  try {
    const result = await api("/api/bookings", {
      method: "POST",
      body: JSON.stringify({ eventId: state.currentEvent._id, quantity: state.quantity }),
    });
    $("#sheet").classList.remove("on");
    tab("bookings");
    openLgPayCheckout(result.data);
  } catch (error) {
    alert(error.message);
  } finally {
    $("#book").disabled = !state.user;
  }
});

$("#tickets").addEventListener("click", async (event) => {
  const signIn = event.target.closest("#signInForPasses");
  if (signIn) return openAuth("login");
  const resumePayment = event.target.closest("[data-resume-payment]");
  if (resumePayment) {
    resumePayment.disabled = true;
    try {
      const result = await api(`/api/bookings/${encodeURIComponent(resumePayment.dataset.resumePayment)}/checkout`, {
        method: "POST",
      });
      openLgPayCheckout(result.data);
    } catch (error) {
      alert(error.message);
      await loadBookings();
    }
    return;
  }
  const cancel = event.target.closest("[data-cancel-booking]");
  if (!cancel) return;
  if (!window.confirm("Is pending booking request ko cancel karein?")) return;
  cancel.disabled = true;
  try {
    await api(`/api/bookings/${encodeURIComponent(cancel.dataset.cancelBooking)}/cancel`, { method: "PATCH" });
    await loadBookings();
  } catch (error) {
    alert(error.message);
    cancel.disabled = false;
  }
});

function tab(view) {
  if (view === "admin" && state.user?.role !== "admin") return;
  $$(".view").forEach((section) => section.classList.toggle("on", section.id === view));
  [...$("nav").children].forEach((button) => button.classList.toggle("on", button.dataset.v === view));
  scrollTo(0, 0);
  if (view === "bookings") loadBookings();
  if (view === "admin") loadAdmin();
}

$("nav").addEventListener("click", (event) => {
  const button = event.target.closest("[data-v]");
  if (button) tab(button.dataset.v);
});

$("#authButton").addEventListener("click", () => {
  if (!state.user) return openAuth("login");
  if (!window.confirm("Sign out karna hai?")) return;
  clearSession();
  tab("home");
});

$("#authToggle").addEventListener("click", () => {
  openAuth(state.authMode === "login" ? "register" : "login");
});

$("#authForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const register = state.authMode === "register";
  const payload = {
    email: values.get("email"),
    password: values.get("password"),
  };
  if (register) {
    if (!form.elements.confirmAdult.checked) {
      showMessage($("#authMessage"), "Account banane ke liye 21+ confirmation zaroori hai.", true);
      return;
    }
    Object.assign(payload, {
      name: values.get("name"),
      phone: values.get("phone"),
      confirmAdult: true,
    });
  }
  $("#authSubmit").disabled = true;
  showMessage($("#authMessage"), "Please wait…");
  try {
    const result = await api(`/api/auth/${register ? "register" : "login"}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    state.token = result.data.token;
    state.user = result.data.user;
    sessionStorage.setItem("secretServiceToken", state.token);
    $("#authSheet").classList.remove("on");
    updateAccountUI();
    await loadBookings();
    if (state.user.role === "admin") {
      $("#adminNav").hidden = false;
      tab("admin");
    }
  } catch (error) {
    showMessage($("#authMessage"), error.message, true);
  } finally {
    $("#authSubmit").disabled = false;
  }
});

$("#adminTabs").addEventListener("click", (event) => {
  const button = event.target.closest("[data-admin-tab]");
  if (button) selectAdminTab(button.dataset.adminTab);
});

function resetEventForm() {
  const form = $("#eventForm");
  form.reset();
  form.elements.eventId.value = "";
  form.elements.timeZone.value = "Asia/Kolkata";
  $("#eventSave").textContent = "CREATE EVENT";
  $("#eventReset").hidden = true;
}

function dateTimeLocalValue(value) {
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

$("#eventForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const values = new FormData(form);
  const eventId = values.get("eventId");
  const payload = {
    title: values.get("title"),
    category: values.get("category"),
    city: values.get("city"),
    venue: values.get("venue"),
    description: values.get("description"),
    startsAt: new Date(values.get("startsAt")).toISOString(),
    endsAt: new Date(values.get("endsAt")).toISOString(),
    timeZone: values.get("timeZone"),
    price: Number(values.get("price")),
    images: ["image1", "image2", "image3"]
      .map((key) => String(values.get(key) || "").trim())
      .filter(Boolean),
    ticketUnit: values.get("ticketUnit"),
    maxPerBooking: Number(values.get("maxPerBooking")),
    capacity: Number(values.get("capacity")),
    status: values.get("status"),
  };
  $("#eventSave").disabled = true;
  try {
    await api(eventId ? `/api/admin/events/${encodeURIComponent(eventId)}` : "/api/admin/events", {
      method: eventId ? "PATCH" : "POST",
      body: JSON.stringify(payload),
    });
    resetEventForm();
    await Promise.all([loadAdminEvents(), loadAdminSummary(), loadEvents()]);
  } catch (error) {
    alert(error.message);
  } finally {
    $("#eventSave").disabled = false;
  }
});

$("#eventReset").addEventListener("click", resetEventForm);

$("#adminEventList").addEventListener("click", async (event) => {
  const edit = event.target.closest("[data-edit-event]");
  const archive = event.target.closest("[data-archive-event]");
  if (edit) {
    edit.disabled = true;
    try {
      const selected = await api(`/api/admin/events/${encodeURIComponent(edit.dataset.editEvent)}`);
      const eventData = selected.data;
      const form = $("#eventForm");
      for (const key of ["title", "category", "city", "venue", "description", "price", "ticketUnit", "maxPerBooking", "capacity", "status", "timeZone"]) {
        form.elements[key].value = eventData[key];
      }
      ["image1", "image2", "image3"].forEach((key, index) => {
        form.elements[key].value = eventData.images?.[index] || "";
      });
      form.elements.eventId.value = eventData._id;
      form.elements.startsAt.value = dateTimeLocalValue(eventData.startsAt);
      form.elements.endsAt.value = dateTimeLocalValue(eventData.endsAt);
      $("#eventSave").textContent = "SAVE EVENT";
      $("#eventReset").hidden = false;
      form.scrollIntoView({ behavior: "smooth", block: "start" });
    } catch (error) {
      alert(error.message);
    } finally {
      edit.disabled = false;
    }
  }
  if (archive && window.confirm("Event archive karein? Existing booking history safe rahegi.")) {
    archive.disabled = true;
    try {
      await api(`/api/admin/events/${encodeURIComponent(archive.dataset.archiveEvent)}`, { method: "DELETE" });
      await Promise.all([loadAdminEvents(), loadAdminSummary(), loadEvents()]);
    } catch (error) {
      alert(error.message);
      archive.disabled = false;
    }
  }
});

$("#adminBookingList").addEventListener("click", async (event) => {
  const button = event.target.closest("[data-booking-status]");
  if (!button) return;
  button.disabled = true;
  try {
    await api(`/api/admin/bookings/${encodeURIComponent(button.dataset.bookingStatus)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: button.dataset.status }),
    });
    await Promise.all([loadAdminBookings(), loadAdminSummary()]);
  } catch (error) {
    alert(error.message);
    button.disabled = false;
  }
});

$("#join").addEventListener("click", () => {
  if (!state.user) openAuth("login");
});

$("#yes").addEventListener("click", () => $("#gate").remove());
$("#no").addEventListener("click", () => {
  $("#gateMsg").textContent = "Sorry, ye private circle sirf 21+ members ke liye hai.";
  $("#yes").remove();
  $("#no").remove();
});

async function startApp() {
  renderCategoryFilters();
  await restoreSession();
  updateAccountUI();
  await loadEvents();
}

startApp();
