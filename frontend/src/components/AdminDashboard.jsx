import { useEffect, useMemo, useRef, useState } from "react";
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
  images: [""],
};

function Field({ label, children }) {
  return (
    <label className="block mt-3 text-[10px] font-extrabold uppercase tracking-[0.12em] text-mute">
      {label}
      {children}
    </label>
  );
}

function StatusPill({ status }) {
  const styles =
    status === "confirmed" || status === "published" || status === "paid"
      ? "border-[#326443] bg-[#173522] text-[#92d3a7]"
      : status === "failed" || status === "cancelled"
        ? "border-[#703e3e] bg-[#351c1c] text-[#ef9c91]"
        : "border-[#4a3d28] bg-[#2a2318] text-gold";

  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold uppercase tracking-[0.06em] whitespace-nowrap ${styles}`}>
      {status}
    </span>
  );
}

export default function AdminDashboard({
  activeTab = "dashboard",
  onTabChange,
  onOpenPublic,
  request,
  refreshPublicEvents,
  onConfirm,
  onNotify,
}) {
  const [summary, setSummary] = useState(null);
  const [gatewaySetting, setGatewaySetting] = useState(null);
  const [switchingGateway, setSwitchingGateway] = useState(false);
  const [events, setEvents] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [updatingBookingId, setUpdatingBookingId] = useState("");
  const [notice, setNotice] = useState("");

  const [eventSearch, setEventSearch] = useState("");
  const [eventFilter, setEventFilter] = useState("all");
  const [bookingFilter, setBookingFilter] = useState("all");
  const [bookingSearch, setBookingSearch] = useState("");
  const [userSearch, setUserSearch] = useState("");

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

  async function loadBookingsAndSummary() {
    const [bookingResult, summaryResult] = await Promise.all([
      request("/api/admin/bookings?limit=100"),
      request("/api/admin/summary"),
    ]);
    setBookings(bookingResult.data);
    setSummary(summaryResult.data);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    const jobs = [
      request("/api/admin/summary"),
      ...(activeTab === "dashboard" ? [request("/api/admin/settings/payment-gateway")] : []),
    ];
    if (activeTab === "events" || activeTab === "dashboard") {
      jobs.push(request("/api/admin/events?limit=100"));
    } else if (activeTab === "bookings") {
      jobs.push(request("/api/admin/bookings?limit=100"));
    } else if (activeTab === "users") {
      jobs.push(request("/api/admin/users?limit=100"));
    }

    Promise.all(jobs)
      .then((results) => {
        if (!active) return;
        const summaryResult = results[0];
        setSummary(summaryResult.data);
        if (activeTab === "dashboard") {
          setGatewaySetting(results[1]?.data || null);
          if (results[2]) setEvents(results[2].data);
        } else if (results[1]) {
          if (activeTab === "events") setEvents(results[1].data);
          else if (activeTab === "bookings") setBookings(results[1].data);
          else if (activeTab === "users") setUsers(results[1].data);
        }
        setNotice("");
      })
      .catch((error) => {
        if (active) setNotice(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeTab, request]);

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((item) => {
      const matchesStatus = eventFilter === "all" || item.status === eventFilter;
      const matchesQuery =
        !q ||
        item.title?.toLowerCase().includes(q) ||
        item.city?.toLowerCase().includes(q) ||
        item.area?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [eventFilter, eventSearch, events]);

  const filteredBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    return bookings.filter((item) => {
      const matchesStatus = bookingFilter === "all" || item.status === bookingFilter;
      const matchesQuery =
        !q ||
        item.passId?.toLowerCase().includes(q) ||
        item.eventId?.title?.toLowerCase().includes(q) ||
        item.userId?.name?.toLowerCase().includes(q) ||
        item.userId?.email?.toLowerCase().includes(q) ||
        item.userId?.phone?.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [bookingFilter, bookingSearch, bookings]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (item) =>
        item.name?.toLowerCase().includes(q) ||
        item.email?.toLowerCase().includes(q) ||
        item.phone?.toLowerCase().includes(q),
    );
  }, [userSearch, users]);

  function updateField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function updateImage(index, value) {
    setForm((current) => ({
      ...current,
      images: current.images.map((image, imageIndex) => (imageIndex === index ? value : image)),
    }));
  }

  function uploadImage(index, file) {
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      onNotify("Please choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      onNotify("Image must be smaller than 2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => updateImage(index, String(reader.result));
    reader.onerror = () => onNotify("Could not read the selected image.");
    reader.readAsDataURL(file);
  }

  function resetForm() {
    setForm({ ...emptyForm, images: [""] });
    setFormOpen(false);
  }

  function openCreateForm() {
    setForm({ ...emptyForm, images: [""] });
    setFormOpen(true);
  }

  async function saveEvent(event) {
    event.preventDefault();
    if (!form.pricePerPerson && !form.pricePerCouple) {
      onNotify("Please add at least one price: per person or per couple.");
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
      await request(
        form.eventId
          ? `/api/admin/events/${encodeURIComponent(form.eventId)}`
          : "/api/admin/events",
        {
          method: form.eventId ? "PATCH" : "POST",
          body: JSON.stringify(payload),
        },
      );
      resetForm();
      await Promise.all([loadSummaryAndEvents(), refreshPublicEvents()]);
      onNotify(form.eventId ? "Event updated successfully." : "Event created successfully.");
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
        pricePerPerson: data.pricePerPerson ?? (data.ticketUnit === "per_person" ? data.price : ""),
        pricePerCouple: data.pricePerCouple ?? (data.ticketUnit === "per_couple" ? data.price : ""),
        images: [data.images?.[0] || ""],
      });
      setFormOpen(true);
    } catch (error) {
      onNotify(error.message);
    }
  }

  async function deleteEvent(id) {
    const confirmed = await onConfirm({
      title: "Delete event",
      message: "Permanently delete this event? Events with booking history cannot be deleted.",
      confirmLabel: "DELETE",
      cancelLabel: "KEEP EVENT",
    });
    if (!confirmed) return;
    try {
      await request(`/api/admin/events/${encodeURIComponent(id)}`, { method: "DELETE" });
      await Promise.all([loadSummaryAndEvents(), refreshPublicEvents()]);
      onNotify("Event deleted.");
    } catch (error) {
      onNotify(error.message);
    }
  }

  async function changeBookingStatus(booking, nextStatus) {
    const label = nextStatus === "confirmed" ? "Confirmed" : "Failed";
    const confirmed = await onConfirm({
      title: `Mark as ${label}`,
      message: `Change status for pass ${booking.passId} from "${booking.status}" to "${nextStatus}"?`,
      confirmLabel: `MARK ${label.toUpperCase()}`,
      cancelLabel: "CANCEL",
    });
    if (!confirmed) return;

    setUpdatingBookingId(booking._id);
    try {
      await request(`/api/admin/bookings/${encodeURIComponent(booking._id)}`, {
        method: "PATCH",
        body: JSON.stringify({ status: nextStatus }),
      });
      await Promise.all([loadBookingsAndSummary(), refreshPublicEvents()]);
      onNotify(`Pass ${booking.passId} marked as ${nextStatus}.`);
    } catch (error) {
      onNotify(error.message);
    } finally {
      setUpdatingBookingId("");
    }
  }

  async function switchPaymentGateway(nextGateway) {
    if (!nextGateway || gatewaySetting?.activeGateway === nextGateway) return;
    setSwitchingGateway(true);
    try {
      const result = await request("/api/admin/settings/payment-gateway", {
        method: "PATCH",
        body: JSON.stringify({ activeGateway: nextGateway }),
      });
      setGatewaySetting(result.data);
      const label = nextGateway === "razorpay" ? "Razorpay" : "LGPay";
      onNotify(`${label} is now the active payment gateway.`);
    } catch (error) {
      onNotify(error.message);
    } finally {
      setSwitchingGateway(false);
    }
  }

  return (
    <section className="w-full max-w-[430px] mx-auto min-h-[100dvh] bg-bg px-4 pt-2 pb-[calc(108px+env(safe-area-inset-bottom))]" id="admin">
      {notice && <div className="notice mb-3">{notice}</div>}

      {/* ===================== ADMIN DASHBOARD ===================== */}
      {activeTab === "dashboard" && (
        <div className="space-y-4">
          <div className="pt-2">
            <span className="caps text-gold">Control Center</span>
            <h1 className="font-serif text-[30px] leading-[1.12] mt-1 text-ink">
              Admin <em className="text-gold font-normal italic">dashboard.</em>
            </h1>
            <p className="text-[12.5px] text-mute mt-1">
              Manage your events, bookings, and registered users from here.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenPublic}
            className="w-full flex items-center justify-between gap-3 rounded-2xl border border-[#d9b77a]/40 bg-gradient-to-r from-[#231d13] to-[#141418] px-4 py-3.5 text-left transition-colors hover:border-gold"
          >
            <div>
              <span className="block text-[10px] font-extrabold uppercase tracking-[0.16em] text-gold">
                Live Storefront
              </span>
              <b className="block text-[14px] text-ink mt-0.5">Open Public Events Page</b>
            </div>
            <span className="shrink-0 w-9 h-9 rounded-full border border-gold/40 bg-gold/10 text-gold flex items-center justify-center text-[16px]">
              →
            </span>
          </button>

          {gatewaySetting && (
            <div className="rounded-2xl border border-line bg-card p-3.5 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="caps text-[9px] text-gold">Active Payment Gateway</span>
                <span className="text-[10px] font-bold text-mute">Only 1 active</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { id: "lgpay", label: "LGPay", ready: gatewaySetting.configured?.lgpay },
                  { id: "razorpay", label: "Razorpay", ready: gatewaySetting.configured?.razorpay },
                ].map((gw) => {
                  const isActive = gatewaySetting.activeGateway === gw.id;
                  return (
                    <button
                      key={gw.id}
                      type="button"
                      disabled={switchingGateway}
                      onClick={() => switchPaymentGateway(gw.id)}
                      className={`rounded-xl border px-3 py-2.5 text-left transition-colors disabled:opacity-60 ${
                        isActive
                          ? "border-gold bg-gold/15 text-ink"
                          : "border-line bg-[#0c0c0e] text-mute hover:border-line/80"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <b className={`text-[13px] ${isActive ? "text-gold" : "text-ink/80"}`}>
                          {gw.label}
                        </b>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            isActive ? "bg-[#92d3a7]" : "bg-white/20"
                          }`}
                        />
                      </div>
                      <span
                        className={`block text-[10px] font-bold mt-1 ${
                          gw.ready ? "text-[#92d3a7]" : "text-[#ef9c91]"
                        }`}
                      >
                        {gw.ready ? "Keys ready" : "Keys missing"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {summary && (
            <div className="grid grid-cols-2 gap-2.5">
              <div className="col-span-2 rounded-2xl border border-[#4a3d28] bg-gradient-to-br from-[#261f14] to-card p-4 flex items-center justify-between">
                <div>
                  <span className="caps text-[9px] text-gold">Total Paid Revenue</span>
                  <b className="block font-serif text-[28px] text-ink mt-0.5 leading-tight">
                    {rupees(summary.bookings.paidAmount)}
                  </b>
                </div>
                <div className="text-right">
                  <span className="caps text-[9px]">Confirmed</span>
                  <b className="block text-[20px] text-[#92d3a7] mt-0.5">{summary.bookings.confirmed}</b>
                </div>
              </div>

              {[
                ["Published Events", summary.events.published, "text-gold"],
                ["All Events", summary.events.total, "text-ink"],
                ["Registered Users", summary.users.total, "text-ink"],
                ["Total Bookings", summary.bookings.total, "text-ink"],
                ["Pending", summary.bookings.pending, "text-[#f2d78f]"],
                ["Failed", summary.bookings.failed, "text-[#ef9c91]"],
              ].map(([label, value, color]) => (
                <div key={label} className="rounded-2xl border border-line bg-card p-3.5">
                  <span className="caps block text-[9px]">{label}</span>
                  <b className={`block text-[22px] mt-1 leading-tight ${color}`}>{value}</b>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2">
            <span className="caps block text-[9px] pt-1">Quick Manage</span>
            <div className="grid grid-cols-3 gap-2">
              {[
                ["events", "Events", summary?.events?.total ?? "—"],
                ["bookings", "Bookings", summary?.bookings?.total ?? "—"],
                ["users", "Users", summary?.users?.total ?? "—"],
              ].map(([id, label, count]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => onTabChange?.(id)}
                  className="rounded-2xl border border-line bg-card px-2 py-3 text-center hover:border-gold/50 transition-colors"
                >
                  <b className="block text-[16px] text-gold">{count}</b>
                  <span className="block text-[10.5px] font-bold text-ink mt-0.5">{label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================== ADMIN EVENTS PAGE ===================== */}
      {activeTab === "events" && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <input
              type="search"
              className="field !mt-0 flex-1 min-w-0 text-[12.5px] !py-2.5"
              placeholder="Search event, city, or category…"
              value={eventSearch}
              onChange={(e) => setEventSearch(e.target.value)}
            />
            {!formOpen && (
              <button
                type="button"
                onClick={openCreateForm}
                className="shrink-0 rounded-xl bg-gradient-to-b from-[#e6c88e] to-[#c59d59] text-[#120f08] px-3.5 py-2.5 text-[11px] font-extrabold tracking-[0.05em] shadow-[0_4px_14px_rgba(217,183,122,0.28)] whitespace-nowrap"
              >
                + ADD
              </button>
            )}
          </div>

          {formOpen && (
            <form
              ref={formRef}
              onSubmit={saveEvent}
              className="rounded-2xl border border-[#4a3d28] bg-card p-4 shadow-[0_14px_34px_#0008]"
            >
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-line">
                <h2 className="font-serif text-[22px] text-ink">
                  {form.eventId ? "Edit event" : "Create event"}
                </h2>
                <button
                  type="button"
                  onClick={resetForm}
                  disabled={saving}
                  className="w-8 h-8 rounded-full border border-line bg-[#1a1a1f] text-mute flex items-center justify-center text-[18px]"
                  aria-label="Close form"
                >
                  ×
                </button>
              </div>

              <Field label="Event title">
                <input
                  className="field"
                  name="title"
                  value={form.title}
                  onChange={(e) => updateField("title", e.target.value)}
                  required
                  minLength={3}
                  maxLength={120}
                />
              </Field>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Category">
                  <select
                    className="field"
                    name="category"
                    value={form.category}
                    onChange={(e) => updateField("category", e.target.value)}
                    required
                  >
                    <option>All</option>
                    <option>Couples</option>
                    <option>Singles Meetup</option>
                    <option>Close Circle</option>
                  </select>
                </Field>
                <Field label="City">
                  <input
                    className="field"
                    name="city"
                    value={form.city}
                    onChange={(e) => updateField("city", e.target.value)}
                    required
                    maxLength={80}
                  />
                </Field>
              </div>

              <Field label="Area (shown publicly)">
                <input
                  className="field"
                  name="area"
                  value={form.area}
                  onChange={(e) => updateField("area", e.target.value)}
                  required
                  minLength={2}
                  maxLength={80}
                />
              </Field>

              <Field label="Private venue">
                <input
                  className="field"
                  name="venue"
                  value={form.venue}
                  onChange={(e) => updateField("venue", e.target.value)}
                  required
                  maxLength={240}
                />
              </Field>

              <Field label="Description">
                <textarea
                  className="field"
                  name="description"
                  rows={3}
                  value={form.description}
                  onChange={(e) => updateField("description", e.target.value)}
                  required
                  minLength={10}
                  maxLength={3000}
                />
              </Field>

              {form.images.map((image, index) => (
                <Field key={index} label="Event image (Optional · 16:9 ratio · 1200 × 675 px)">
                  <span className="block mt-1 text-[10.5px] font-normal normal-case tracking-normal text-gold/90">
                    Displayed in 16:9 ratio (1200 × 675 px) on public event cards and modal · JPG, PNG, or WebP, max 2 MB.
                  </span>
                  {image && (
                    <img
                      src={image}
                      alt="Event preview"
                      className="w-full aspect-[16/9] object-cover object-center rounded-xl mt-2 border border-line"
                    />
                  )}
                  <input
                    className="field text-[12px]"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      uploadImage(index, e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  {image && (
                    <button
                      className="mt-2 rounded-full border border-line px-3 py-1 text-[10.5px] font-bold text-[#ef9c91]"
                      type="button"
                      onClick={() => updateImage(index, "")}
                    >
                      Remove image
                    </button>
                  )}
                </Field>
              ))}

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Starts at">
                  <input
                    className="field text-[12px]"
                    type="datetime-local"
                    value={form.startsAt}
                    onChange={(e) => updateField("startsAt", e.target.value)}
                    required
                  />
                </Field>
                <Field label="Ends at">
                  <input
                    className="field text-[12px]"
                    type="datetime-local"
                    value={form.endsAt}
                    onChange={(e) => updateField("endsAt", e.target.value)}
                    required
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Per person (₹)">
                  <input
                    className="field"
                    type="number"
                    min={1}
                    step={1}
                    value={form.pricePerPerson}
                    onChange={(e) => updateField("pricePerPerson", e.target.value)}
                  />
                </Field>
                <Field label="Per couple (₹)">
                  <input
                    className="field"
                    type="number"
                    min={1}
                    step={1}
                    value={form.pricePerCouple}
                    onChange={(e) => updateField("pricePerCouple", e.target.value)}
                  />
                </Field>
              </div>
              <p className="text-[10.5px] text-mute mt-1.5">
                At least one price (per person or per couple) is required.
              </p>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Max per booking">
                  <input
                    className="field"
                    type="number"
                    min={1}
                    max={20}
                    value={form.maxPerBooking}
                    onChange={(e) => updateField("maxPerBooking", e.target.value)}
                    required
                  />
                </Field>
                <Field label="Capacity">
                  <input
                    className="field"
                    type="number"
                    min={1}
                    value={form.capacity}
                    onChange={(e) => updateField("capacity", e.target.value)}
                    required
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <Field label="Status">
                  <select
                    className="field"
                    value={form.status}
                    onChange={(e) => updateField("status", e.target.value)}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </Field>
                <Field label="Timezone">
                  <input
                    className="field"
                    value={form.timeZone}
                    onChange={(e) => updateField("timeZone", e.target.value)}
                    required
                  />
                </Field>
              </div>

              <div className="grid grid-cols-2 gap-2.5 mt-4">
                <button
                  className="rounded-xl border border-line bg-[#18181d] py-3 text-[11px] font-extrabold text-mute"
                  type="button"
                  onClick={resetForm}
                  disabled={saving}
                >
                  CANCEL
                </button>
                <button
                  className="rounded-xl bg-gradient-to-b from-[#e6c88e] to-[#c59d59] py-3 text-[11px] font-extrabold text-[#120f08] disabled:opacity-50"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? "SAVING…" : form.eventId ? "UPDATE EVENT" : "CREATE EVENT"}
                </button>
              </div>
            </form>
          )}

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {["all", "published", "draft", "cancelled"].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setEventFilter(status)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[10.5px] font-extrabold capitalize transition-colors ${
                  eventFilter === status
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-line bg-card text-mute"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {loading && !events.length ? (
            <div className="py-12 text-center text-[12.5px] text-mute">Loading events…</div>
          ) : filteredEvents.length ? (
            <div className="space-y-3">
              {filteredEvents.map((event) => (
                <article
                  key={event._id}
                  className="rounded-2xl border border-line bg-card p-3.5 space-y-2.5"
                >
                  <div className="flex gap-3 items-start">
                    {event.images?.[0] ? (
                      <img
                        src={event.images[0]}
                        alt=""
                        className="w-16 h-16 rounded-xl object-cover border border-line shrink-0"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl border border-line bg-[#1c1a16] flex items-center justify-center text-[10px] font-bold text-gold shrink-0">
                        NO IMG
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <b className="text-[14px] leading-snug text-ink break-words">{event.title}</b>
                        <StatusPill status={event.status} />
                      </div>
                      <p className="text-[11.5px] text-mute mt-1 leading-snug">
                        {event.city}{event.area ? ` · ${event.area}` : ""} · {event.category}
                      </p>
                      <p className="text-[11px] text-gold/90 mt-0.5">{eventDateTime(event)}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0c0c0e] border border-line px-3 py-2 text-[11px]">
                    <div>
                      <span className="caps block text-[8px]">Price</span>
                      <b className="text-ink mt-0.5 block">
                        {event.pricePerPerson ? `${rupees(event.pricePerPerson)} / P` : ""}
                        {event.pricePerPerson && event.pricePerCouple ? " · " : ""}
                        {event.pricePerCouple ? `${rupees(event.pricePerCouple)} / C` : ""}
                        {!event.pricePerPerson && !event.pricePerCouple ? rupees(event.price) : ""}
                      </b>
                    </div>
                    <div className="text-right">
                      <span className="caps block text-[8px]">Booked / Cap</span>
                      <b className="text-gold mt-0.5 block">
                        {event.reservedCount} / {event.capacity}
                      </b>
                    </div>
                  </div>

                  <p className="text-[11px] text-mute truncate">
                    Venue: <span className="text-ink/80">{event.venue}</span>
                  </p>

                  <div className="grid grid-cols-2 gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => editEvent(event._id)}
                      className="rounded-xl border border-line bg-[#18181d] py-2 text-[11px] font-extrabold text-gold"
                    >
                      EDIT
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteEvent(event._id)}
                      className="rounded-xl border border-[#703e3e] bg-[#2a1818] py-2 text-[11px] font-extrabold text-[#ef9c91]"
                    >
                      DELETE
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-[12.5px] text-mute rounded-2xl border border-line bg-card">
              No matching events found.
            </div>
          )}
        </div>
      )}

      {/* ===================== ADMIN BOOKINGS PAGE ===================== */}
      {activeTab === "bookings" && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <input
              type="search"
              className="field !mt-0 flex-1 min-w-0 text-[12.5px] !py-2.5"
              placeholder="Search Pass ID, user, phone, or event…"
              value={bookingSearch}
              onChange={(e) => setBookingSearch(e.target.value)}
            />
            <span className="shrink-0 rounded-xl border border-line bg-card px-3 py-2.5 text-[11px] font-bold text-gold whitespace-nowrap">
              {filteredBookings.length}
            </span>
          </div>

          <div className="flex gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none]">
            {["all", "confirmed", "pending", "failed", "cancelled"].map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setBookingFilter(status)}
                className={`shrink-0 rounded-full border px-3 py-1.5 text-[10.5px] font-extrabold capitalize transition-colors ${
                  bookingFilter === status
                    ? "border-gold bg-gold/15 text-gold"
                    : "border-line bg-card text-mute"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {loading && !bookings.length ? (
            <div className="py-12 text-center text-[12.5px] text-mute">Loading bookings…</div>
          ) : filteredBookings.length ? (
            <div className="space-y-2.5">
              {filteredBookings.map((booking) => {
                const isUpdating = updatingBookingId === booking._id;
                const paymentColor =
                  booking.paymentStatus === "paid"
                    ? "text-[#92d3a7]"
                    : booking.paymentStatus === "failed"
                      ? "text-[#ef9c91]"
                      : "text-gold";
                return (
                  <article
                    key={booking._id}
                    className="rounded-2xl border border-line bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="min-w-0">
                        <b className="block text-[14.5px] text-ink leading-snug break-words">
                          {booking.eventId?.title || "Event unavailable"}
                        </b>
                        <span className="block text-[11px] text-mute mt-0.5 truncate">
                          {booking.eventId?.city || "—"}
                          {booking.eventId?.area ? ` · ${booking.eventId.area}` : ""}
                        </span>
                      </div>
                      <StatusPill status={booking.status} />
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0c0c0e] border border-line px-3 py-2">
                      <div className="min-w-0">
                        <b className="block text-[12.5px] text-ink truncate">
                          {booking.userId?.name || "User unavailable"}
                        </b>
                        <span className="block text-[11px] text-mute truncate">
                          {booking.userId?.email || "—"}
                        </span>
                        <span className="block text-[10.5px] text-mute/90">
                          {booking.userId?.phone || "No phone"}
                        </span>
                      </div>
                      <div className="text-right shrink-0">
                        <b className="block text-[15px] text-gold leading-tight">
                          {rupees(booking.totalAmount)}
                        </b>
                        <span className="block text-[10.5px] text-mute mt-0.5">
                          {booking.quantity} {booking.quantity > 1 ? "passes" : "pass"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 px-0.5 text-[10.5px]">
                      <span className="font-mono text-[11px] font-bold text-ink/90 tracking-[0.02em] whitespace-nowrap">
                        {booking.passId}
                      </span>
                      <span className="text-mute whitespace-nowrap">
                        Payment:{" "}
                        <b className={`uppercase font-extrabold ${paymentColor}`}>
                          {booking.paymentStatus}
                        </b>
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-0.5">
                      {booking.status !== "confirmed" && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => changeBookingStatus(booking, "confirmed")}
                          className={`rounded-xl border border-[#326443] bg-[#173522] py-2 text-[11px] font-extrabold tracking-[0.04em] text-[#92d3a7] disabled:opacity-50 ${
                            booking.status === "failed" || booking.status === "cancelled" ? "col-span-2" : ""
                          }`}
                        >
                          {isUpdating ? "UPDATING…" : "MARK CONFIRMED"}
                        </button>
                      )}
                      {booking.status !== "failed" && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => changeBookingStatus(booking, "failed")}
                          className={`rounded-xl border border-[#703e3e] bg-[#351c1c] py-2 text-[11px] font-extrabold tracking-[0.04em] text-[#ef9c91] disabled:opacity-50 ${
                            booking.status === "confirmed" ? "col-span-2" : ""
                          }`}
                        >
                          {isUpdating ? "UPDATING…" : "MARK FAILED"}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-[12.5px] text-mute rounded-2xl border border-line bg-card">
              No matching bookings found.
            </div>
          )}
        </div>
      )}

      {/* ===================== ADMIN USERS PAGE ===================== */}
      {activeTab === "users" && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <input
              type="search"
              className="field !mt-0 flex-1 min-w-0 text-[12.5px] !py-2.5"
              placeholder="Search name, email, or phone…"
              value={userSearch}
              onChange={(e) => setUserSearch(e.target.value)}
            />
            <span className="shrink-0 rounded-xl border border-line bg-card px-3 py-2.5 text-[11px] font-bold text-gold whitespace-nowrap">
              {filteredUsers.length}
            </span>
          </div>

          {loading && !users.length ? (
            <div className="py-12 text-center text-[12.5px] text-mute">Loading users…</div>
          ) : filteredUsers.length ? (
            <div className="space-y-2.5">
              {filteredUsers.map((member) => {
                const initial = (member.name || "U").trim().charAt(0).toUpperCase();
                const total = member.bookingStats?.total ?? member.bookingCount ?? 0;
                const confirmed = member.bookingStats?.confirmed ?? 0;
                const pending = member.bookingStats?.pending ?? 0;
                const failed = member.bookingStats?.failed ?? 0;
                return (
                  <article
                    key={member._id}
                    className="rounded-2xl border border-line bg-card p-3.5 space-y-2.5"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full border border-gold/40 bg-gold/10 text-gold font-serif text-[17px] font-bold flex items-center justify-center shrink-0">
                        {initial}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <b className="text-[14.5px] text-ink truncate">{member.name}</b>
                          <span className="shrink-0 text-[10px] font-bold text-mute whitespace-nowrap">
                            {formatEventDate(member.createdAt)}
                          </span>
                        </div>
                        <span className="block text-[11.5px] text-mute truncate mt-0.5">
                          {member.email}
                        </span>
                        <span className="block text-[11px] text-gold/90 mt-0.5">
                          {member.phone || "No phone added"}
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5 text-center">
                      {[
                        ["Total", total, "text-ink", "border-line bg-[#0c0c0e]"],
                        ["Confirmed", confirmed, "text-[#92d3a7]", confirmed > 0 ? "border-[#326443]/70 bg-[#173522]/40" : "border-line bg-[#0c0c0e]"],
                        ["Pending", pending, "text-gold", pending > 0 ? "border-[#4a3d28] bg-[#2a2318]/50" : "border-line bg-[#0c0c0e]"],
                        ["Failed", failed, "text-[#ef9c91]", failed > 0 ? "border-[#703e3e]/70 bg-[#351c1c]/40" : "border-line bg-[#0c0c0e]"],
                      ].map(([label, val, color, box]) => (
                        <div key={label} className={`rounded-xl border py-1.5 px-1 ${box}`}>
                          <span className="block text-[8px] font-extrabold uppercase tracking-[0.04em] text-mute">
                            {label}
                          </span>
                          <b className={`block text-[14.5px] mt-0.5 leading-tight ${color}`}>{val}</b>
                        </div>
                      ))}
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <div className="py-12 text-center text-[12.5px] text-mute rounded-2xl border border-line bg-card">
              No matching users found.
            </div>
          )}
        </div>
      )}
    </section>
  );
}
