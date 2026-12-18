import { useEffect, useRef, useState } from "react";
import { dateTimeLocalValue, eventDateTime, formatEventDate, rupees } from "../utils.js";

const emptyForm = {
  eventId: "",
  title: "",
  category: "Couples",
  city: "",
  area: "",
  venue: "",
  description: "",
  startsAt: "",
  endsAt: "",
  timeZone: "Asia/Kolkata",
  pricePerPerson: "",
  pricePerCouple: "",
  maxPerBooking: "",
  capacity: "",
  status: "draft",
  images: ["", "", ""],
};

function Field({ label, children }) {
  return <label className="field-label">{label}{children}</label>;
}

export default function AdminDashboard({ request, refreshPublicEvents, onConfirm, onNotify }) {
  const [adminTab, setAdminTab] = useState("events");
  const [summary, setSummary] = useState(null);
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const formRef = useRef(null);

  useEffect(() => {
    if (formOpen) formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [formOpen, form.eventId]);

  async function loadSummaryAndEvents() {
    const [summaryResult, eventsResult] = await Promise.all([
      request("/api/admin/summary"),
      request("/api/admin/events?limit=100"),
    ]);
    setSummary(summaryResult.data);
    setEvents(eventsResult.data);
  }

  useEffect(() => {
    let active = true;
    Promise.all([
      request("/api/admin/summary"),
      request("/api/admin/events?limit=100"),
    ]).then(([summaryResult, eventsResult]) => {
      if (!active) return;
      setSummary(summaryResult.data);
      setEvents(eventsResult.data);
      setNotice("");
    }).catch((error) => {
      if (active) setNotice(error.message);
    });
    return () => { active = false; };
  }, [request]);

  useEffect(() => {
    let active = true;
    let path;
    if (adminTab === "bookings") path = "/api/admin/bookings?limit=100";
    if (adminTab === "users") path = "/api/admin/users?limit=100";
    if (!path) return undefined;
    request(path).then((result) => {
      if (!active) return;
      if (adminTab === "bookings") setBookings(result.data);
      else setUsers(result.data);
      setNotice("");
    }).catch((error) => {
      if (active) setNotice(error.message);
    });
    return () => { active = false; };
  }, [adminTab, request]);

  function updateField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updateImage(index, value) {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) => imageIndex === index ? value : image),
    }));
  }

  function uploadImage(index, file) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      onNotify("Sirf JPG, PNG ya WebP image choose karein.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify("Har image 2 MB se chhoti honi chahiye.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateImage(index, String(reader.result));
    reader.onerror = () => onNotify("Image read nahi ho saki.");
    reader.readAsDataURL(file);
  }

  function resetForm() {
    setForm({ ...emptyForm, images: [...emptyForm.images] });
    setFormOpen(false);
  }

  function openCreateForm() {
    setForm({ ...emptyForm, images: [...emptyForm.images] });
    setFormOpen(true);
  }

  async function saveEvent(event) {
    event.preventDefault();
    if (!form.pricePerPerson && !form.pricePerCouple) {
      onNotify("Per person ya per couple me se kam se kam ek price add karein.");
      return;
    }
    const pricePerPerson = form.pricePerPerson ? Number(form.pricePerPerson) : undefined;
    const pricePerCouple = form.pricePerCouple ? Number(form.pricePerCouple) : undefined;
    const legacyPrice = pricePerPerson ?? pricePerCouple;
    const legacyTicketUnit = pricePerPerson !== undefined ? "per_person" : "per_couple";
    const payload = {
      title: form.title,
      category: form.category,
      city: form.city,
      area: form.area,
      venue: form.venue,
      description: form.description,
      startsAt: new Date(form.startsAt).toISOString(),
      endsAt: new Date(form.endsAt).toISOString(),
      timeZone: form.timeZone,
      price: legacyPrice,
      ticketUnit: legacyTicketUnit,
      pricePerPerson,
      pricePerCouple,
      maxPerBooking: Number(form.maxPerBooking),
      capacity: Number(form.capacity),
      status: form.status,
      images: form.images.map((image) => image.trim()).filter(Boolean),
    };
    setSaving(true);
    try {
      await request(form.eventId
        ? `/api/admin/events/${encodeURIComponent(form.eventId)}`
        : "/api/admin/events", {
        method: form.eventId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      resetForm();
      await Promise.all([loadSummaryAndEvents(), refreshPublicEvents()]);
    } catch (error) {
      onNotify(error.message);
    } finally {
      setSaving(false);
    }
  }

  async function editEvent(id) {
    try {
      const { data } = await request(`/api/admin/events/${encodeURIComponent(id)}`);
      setForm({
        ...emptyForm,
        ...data,
        eventId: data._id,
        startsAt: dateTimeLocalValue(data.startsAt),
        endsAt: dateTimeLocalValue(data.endsAt),
        pricePerPerson: data.pricePerPerson
          ?? (data.ticketUnit === "per_person" ? data.price : "") ,
        pricePerCouple: data.pricePerCouple
          ?? (data.ticketUnit === "per_couple" ? data.price : ""),
        images: [0, 1, 2].map((index) => data.images?.[index] || ""),
      });
      setFormOpen(true);
    } catch (error) {
      onNotify(error.message);
    }
  }

  async function deleteEvent(event) {
    const button = event.currentTarget;
    const confirmed = await onConfirm({
      title: "Delete event",
      message: "Is event ko permanently delete karna hai? Booking history wale events delete nahi honge.",
      confirmLabel: "DELETE",
      cancelLabel: "KEEP EVENT",
    });
    if (!confirmed) return;
    button.disabled = true;
    try {
      await request(`/api/admin/events/${encodeURIComponent(event.currentTarget.dataset.eventId)}`, {
        method: "DELETE",
      });
      await Promise.all([loadSummaryAndEvents(), refreshPublicEvents()]);
    } catch (error) {
      onNotify(error.message);
      button.disabled = false;
    }
  }

  async function cancelUnpaidBooking(event) {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await request(`/api/admin/bookings/${encodeURIComponent(button.dataset.bookingId)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: "cancelled" }),
      });
      const [bookingResult, summaryResult] = await Promise.all([
        request("/api/admin/bookings?limit=100"),
        request("/api/admin/summary"),
      ]);
      setBookings(bookingResult.data);
      setSummary(summaryResult.data);
    } catch (error) {
      onNotify(error.message);
      button.disabled = false;
    }
  }

  return (
    <section className="view on" id="admin">
      <h1 className="admin-title">Admin <em>dashboard.</em></h1>
      <p className="sub">Events, bookings aur registered users manage karein.</p>
      {summary && (
        <div className="stats">
          {[
            ["Published events", summary.events.published],
            ["All events", summary.events.total],
            ["Registered users", summary.users.total],
            ["Bookings", summary.bookings.total],
            ["Pending requests", summary.bookings.pending],
            ["Failed bookings", summary.bookings.failed],
            ["Paid amount", rupees(summary.bookings.paidAmount)],
          ].map(([label, value]) => (
            <div className="stat" key={label}>
              <span className="caps">{label}</span>
              <b>{value}</b>
            </div>
          ))}
        </div>
      )}
      {notice && <div className="notice">{notice}</div>}
      <div className="admin-tabs">
        {["events", "bookings", "users"].map((tab) => (
          <button
            className={adminTab === tab ? "on" : ""}
            type="button"
            key={tab}
            onClick={() => setAdminTab(tab)}
          >
            {tab === "users" ? "Users" : `${tab[0].toUpperCase()}${tab.slice(1)}`}
          </button>
        ))}
      </div>

      {adminTab === "events" && (
        <section className="admin-section">
          <h2>Event management</h2>
          {!formOpen && (
            <button className="cta small-cta" type="button" onClick={openCreateForm}>ADD EVENT</button>
          )}
          {formOpen && <form ref={formRef} onSubmit={saveEvent}>
            <h3>{form.eventId ? "Edit event" : "Create event"}</h3>
            <Field label="Event title">
              <input className="field" name="title" value={form.title} onChange={(event) => updateField("title", event.target.value)} required minLength={3} maxLength={120} />
            </Field>
            <div className="two">
              <Field label="Category">
                <select className="field" name="category" value={form.category} onChange={(event) => updateField("category", event.target.value)} required>
                  <option>All</option><option>Couples</option><option>Singles Meetup</option><option>Close Circle</option>
                </select>
              </Field>
              <Field label="City">
                <input className="field" name="city" value={form.city} onChange={(event) => updateField("city", event.target.value)} required maxLength={80} />
              </Field>
            </div>
            <Field label="Area (shown publicly)">
              <input className="field" name="area" value={form.area} onChange={(event) => updateField("area", event.target.value)} required minLength={2} maxLength={80} />
            </Field>
            <Field label="Private venue">
              <input className="field" name="venue" value={form.venue} onChange={(event) => updateField("venue", event.target.value)} required maxLength={240} />
            </Field>
            <Field label="Description">
              <textarea className="field" name="description" rows={3} value={form.description} onChange={(event) => updateField("description", event.target.value)} required minLength={10} maxLength={3000} />
            </Field>
            {form.images.map((image, index) => (
              <Field key={index} label={`Event image ${index + 1} (JPG, PNG or WebP, max 2 MB)`}>
                {image && <img src={image} alt={`Event image ${index + 1}`} style={{ width: "100%", height: 120, objectFit: "cover", borderRadius: 12, marginTop: 8 }} />}
                <input className="field" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => uploadImage(index, event.target.files?.[0])} />
                {image && (
                  <button className="secondary" type="button" style={{ marginTop: 8 }} onClick={() => updateImage(index, "")}>Remove image</button>
                )}
              </Field>
            ))}
            <div className="two">
              <Field label="Starts at">
                <input className="field" type="datetime-local" value={form.startsAt} onChange={(event) => updateField("startsAt", event.target.value)} required />
              </Field>
              <Field label="Ends at">
                <input className="field" type="datetime-local" value={form.endsAt} onChange={(event) => updateField("endsAt", event.target.value)} required />
              </Field>
            </div>
            <div className="two">
              <Field label="Price per person (₹)">
                <input className="field" type="number" min={1} step={1} value={form.pricePerPerson} onChange={(event) => updateField("pricePerPerson", event.target.value)} />
              </Field>
              <Field label="Price per couple (₹)">
                <input className="field" type="number" min={1} step={1} value={form.pricePerCouple} onChange={(event) => updateField("pricePerCouple", event.target.value)} />
              </Field>
            </div>
            <p className="meta">Per person aur per couple me se kam se kam ek price compulsory hai.</p>
            <div className="two">
              <Field label="Max per booking">
                <input className="field" type="number" min={1} max={20} value={form.maxPerBooking} onChange={(event) => updateField("maxPerBooking", event.target.value)} required />
              </Field>
              <Field label="Capacity">
                <input className="field" type="number" min={1} value={form.capacity} onChange={(event) => updateField("capacity", event.target.value)} required />
              </Field>
            </div>
            <div className="two">
              <Field label="Status">
                <select className="field" value={form.status} onChange={(event) => updateField("status", event.target.value)}>
                  <option value="draft">Draft</option><option value="published">Published</option><option value="cancelled">Cancelled</option>
                </select>
              </Field>
              <Field label="Timezone">
                <input className="field" value={form.timeZone} onChange={(event) => updateField("timeZone", event.target.value)} required />
              </Field>
            </div>
            <button className="cta small-cta" type="submit" disabled={saving}>
              {saving ? "SAVING…" : form.eventId ? "UPDATE EVENT" : "CREATE EVENT"}
            </button>
            <button className="secondary small-cta" type="button" onClick={resetForm} disabled={saving}>Cancel</button>
          </form>}
          {events.length ? events.map((event) => (
            <div className="admin-item" key={event._id}>
              <div className="row"><b>{event.title}</b><span className="status">{event.status}</span></div>
              <p>{event.city}{event.area ? ` · ${event.area}` : ""} · {event.category} · {eventDateTime(event)}</p>
              <p>
                {event.venue} · {
                  event.pricePerPerson
                    ? `Person ${rupees(event.pricePerPerson)}`
                    : event.pricePerCouple
                      ? `Couple ${rupees(event.pricePerCouple)}`
                      : rupees(event.price)
                }{event.pricePerPerson && event.pricePerCouple
                  ? ` · Couple ${rupees(event.pricePerCouple)}`
                  : ""} · {event.reservedCount}/{event.capacity} reserved
              </p>
              <div className="admin-actions">
                <button type="button" onClick={() => editEvent(event._id)}>Edit</button>
                <button className="danger" type="button" data-event-id={event._id} onClick={deleteEvent}>Delete</button>
              </div>
            </div>
          )) : <div className="empty">Abhi koi event nahi hai. Add Event par click karke event banayein.</div>}
        </section>
      )}

      {adminTab === "bookings" && (
        <section className="admin-section">
          <h2>Bookings</h2>
          {bookings.length ? bookings.map((booking) => (
            <div className="admin-item booking-item" key={booking._id}>
              <div className="row booking-header">
                <div>
                  <span className="caps">Event</span>
                  <b>{booking.eventId?.title || "Event unavailable"}</b>
                </div>
                <span className={`status status-${booking.status}`}>{booking.status}</span>
              </div>
              <div className="booking-user">
                <span className="caps">Booked by</span>
                <b>{booking.userId?.name || "User details unavailable"}</b>
                <span>{booking.userId?.email || "Email unavailable"}</span>
                <span>{booking.userId?.phone || "No phone number"}</span>
              </div>
              <div className="booking-summary">
                <div><span className="caps">Pass ID</span><b>{booking.passId}</b></div>
                <div><span className="caps">Quantity</span><b>{booking.quantity} pass</b></div>
                <div><span className="caps">Total</span><b>{rupees(booking.totalAmount)}</b></div>
              </div>
              <div className="row booking-footer">
                <span className={`status status-${booking.paymentStatus}`}>Payment · {booking.paymentStatus}</span>
                <span className="meta">{booking.eventId?.city || "City unavailable"}{booking.eventId?.area ? ` · ${booking.eventId.area}` : ""} · {booking.eventId?.venue || "Venue unavailable"}</span>
              </div>
              {booking.status === "pending" && !booking.lgpayOrderId && (
                <div className="admin-actions">
                  <button className="danger" type="button" data-booking-id={booking._id} onClick={cancelUnpaidBooking}>Cancel unpaid request</button>
                </div>
              )}
            </div>
          )) : <div className="empty">Abhi koi booking nahi hai.</div>}
        </section>
      )}

      {adminTab === "users" && (
        <section className="admin-section">
          <h2>Registered users</h2>
          {users.length ? users.map((user) => (
            <div className="admin-item" key={user._id}>
              <div className="registered-user">
                <b>{user.name}</b>
                <p>{user.email} · {user.phone || "No phone"}</p>
                <p>Joined {formatEventDate(user.createdAt)}</p>
              </div>
              <div className="user-booking-stats">
                <div><span>Total bookings</span><b>{user.bookingStats?.total ?? user.bookingCount ?? 0}</b></div>
                <div className="confirmed-count"><span>Confirmed</span><b>{user.bookingStats?.confirmed ?? 0}</b></div>
                <div className="failed-count"><span>Failed</span><b>{user.bookingStats?.failed ?? 0}</b></div>
                <div><span>Pending</span><b>{user.bookingStats?.pending ?? 0}</b></div>
                <div><span>Cancelled</span><b>{user.bookingStats?.cancelled ?? 0}</b></div>
              </div>
            </div>
          )) : <div className="empty">Abhi koi registered user nahi hai.</div>}
        </section>
      )}
    </section>
  );
}
