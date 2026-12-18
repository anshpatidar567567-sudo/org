import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api.js";
import AdminDashboard from "./components/AdminDashboard.jsx";
import AuthModal from "./components/AuthModal.jsx";
import BookingsView from "./components/BookingsView.jsx";
import BrandLogo from "./components/BrandLogo.jsx";
import EventCard from "./components/EventCard.jsx";
import EventModal from "./components/EventModal.jsx";
import { ConfirmDialog, NoticeDialog } from "./components/Dialog.jsx";
import { PAYMENT_WINDOW_MS } from "./utils.js";

const categories = ["All", "Couples", "Singles Meetup", "Close Circle"];
const ageConfirmationKey = "secretServiceAgeConfirmed";

export default function App() {
  const [token, setToken] = useState(() => {
    const storedToken = localStorage.getItem("secretServiceToken");
    if (storedToken) {
      sessionStorage.removeItem("secretServiceToken");
      return storedToken;
    }
    const legacyToken = sessionStorage.getItem("secretServiceToken");
    if (legacyToken) localStorage.setItem("secretServiceToken", legacyToken);
    return legacyToken || "";
  });
  const [user, setUser] = useState(null);
  const [events, setEvents] = useState([]);
  const [eventListTime, setEventListTime] = useState(Date.now());
  const [eventsError, setEventsError] = useState("");
  const [bookings, setBookings] = useState([]);
  const [bookingsError, setBookingsError] = useState("");
  const [activeView, setActiveView] = useState("home");
  const [category, setCategory] = useState("All");
  const [city, setCity] = useState("All");
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const cityMenuRef = useRef(null);
  const [gateOpen, setGateOpen] = useState(
    () => localStorage.getItem(ageConfirmationKey) !== "true",
  );
  const [underAge, setUnderAge] = useState(false);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [ticketUnit, setTicketUnit] = useState("per_person");
  const [paymentBusy, setPaymentBusy] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState("login");
  const [notice, setNotice] = useState("");
  const [confirmation, setConfirmation] = useState(null);

  const askConfirmation = (options) => new Promise((resolve) => {
    setConfirmation({
      ...options,
      resolve,
    });
  });

  const resolveConfirmation = (confirmed) => {
    confirmation?.resolve(confirmed);
    setConfirmation(null);
  };

  const clearSession = useCallback(() => {
    sessionStorage.removeItem("secretServiceToken");
    localStorage.removeItem("secretServiceToken");
    setToken("");
    setUser(null);
    setBookings([]);
    setBookingsError("");
  }, []);

  const request = useCallback(async (path, options) => {
    try {
      return await api(path, options, token);
    } catch (error) {
      if (error.status === 401 && token) clearSession();
      throw error;
    }
  }, [clearSession, token]);

  const loadEvents = useCallback(async () => {
    setEventsError("");
    try {
      const result = await request("/api/events?limit=100");
      setEvents(result.data);
    } catch (error) {
      setEventsError(error.message);
    }
  }, [request]);

  const loadBookings = useCallback(async () => {
    if (!user) {
      setBookings([]);
      setBookingsError("");
      return;
    }
    setBookingsError("");
    try {
      const result = await request("/api/bookings/mine?limit=100");
      setBookings(result.data);
    } catch (error) {
      setBookingsError(error.message);
    }
  }, [request, user]);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setEventListTime(Date.now());
      loadEvents();
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [loadEvents]);

  useEffect(() => {
    if (!events.length) return;

    const openLinkedEvent = () => {
      const eventId = new URL(window.location.href).searchParams.get("event");
      if (!eventId) {
        setSelectedEvent(null);
        return;
      }
      const event = events.find((item) => item._id === eventId);
      if (event) {
        setActiveView("home");
        setSelectedEvent(event);
        setQuantity(1);
        setTicketUnit(
          (event.pricePerPerson != null || event.ticketUnit === "per_person")
            ? "per_person"
            : "per_couple",
        );
      }
    };

    openLinkedEvent();
    window.addEventListener("popstate", openLinkedEvent);
    return () => window.removeEventListener("popstate", openLinkedEvent);
  }, [events]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      return undefined;
    }
    let active = true;
    request("/api/auth/me").then((result) => {
      if (active) setUser(result.data);
    }).catch((error) => {
      if (!active) return;
      if (error.status && error.status !== 401) clearSession();
    });
    return () => { active = false; };
  }, [clearSession, request, token]);

  useEffect(() => {
    if (activeView === "bookings") loadBookings();
  }, [activeView, loadBookings]);

  useEffect(() => {
    if (activeView !== "bookings" || !user) return undefined;
    const interval = window.setInterval(() => { loadBookings(); }, 3_000);
    return () => window.clearInterval(interval);
  }, [activeView, loadBookings, user]);

  const cities = useMemo(
    () => [...new Set(events.map((event) => event.city))].sort(),
    [events],
  );
  useEffect(() => {
    if (city !== "All" && !cities.includes(city)) setCity("All");
  }, [cities, city]);

  useEffect(() => {
    if (!cityMenuOpen) return undefined;

    const closeMenu = (event) => {
      if (!cityMenuRef.current?.contains(event.target)) setCityMenuOpen(false);
    };
    const closeOnEscape = (event) => {
      if (event.key === "Escape") setCityMenuOpen(false);
    };

    document.addEventListener("mousedown", closeMenu);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("mousedown", closeMenu);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [cityMenuOpen]);

  const filteredEvents = useMemo(
    () => events.filter((event) =>
      new Date(event.startsAt).getTime() > eventListTime
      &&
      (category === "All" || event.category === "All" || event.category === category)
      && (city === "All" || event.city === city)),
    [category, city, eventListTime, events],
  );

  const setView = (view) => {
    if (view === "admin" && user?.role !== "admin") return;
    setActiveView(view);
    window.scrollTo(0, 0);
  };

  const openAuth = (mode = "login") => {
    setAuthMode(mode);
    setAuthOpen(true);
  };

  const confirmAge = () => {
    localStorage.setItem(ageConfirmationKey, "true");
    setGateOpen(false);
  };

  const signOut = () => {
    askConfirmation({
      title: "Sign out",
      message: "Kya aap Secret Service se sign out karna chahte hain?",
      confirmLabel: "SIGN OUT",
    }).then((confirmed) => {
      if (!confirmed) return;
      clearSession();
      setView("home");
    });
  };

  async function submitAuth(values) {
    const result = await api(`/api/auth/${authMode === "register" ? "register" : "login"}`, {
      method: "POST",
      body: JSON.stringify(values),
    });
    localStorage.setItem("secretServiceToken", result.data.token);
    sessionStorage.removeItem("secretServiceToken");
    setToken(result.data.token);
    setUser(result.data.user);
    setAuthOpen(false);
    setBookingsError("");
    try {
      const bookingResult = await api("/api/bookings/mine?limit=100", {}, result.data.token);
      setBookings(bookingResult.data);
    } catch (error) {
      setBookingsError(error.message);
    }
    if (result.data.user.role === "admin") {
      setActiveView("admin");
      window.scrollTo(0, 0);
    }
  }

  const selectEvent = (event) => {
    setSelectedEvent(event);
    setQuantity(1);
    setTicketUnit(
      (event.pricePerPerson != null || event.ticketUnit === "per_person")
        ? "per_person"
        : "per_couple",
    );
    const url = new URL(window.location.href);
    url.searchParams.set("event", event._id);
    window.history.pushState({}, "", url);
  };

  const closeEvent = () => {
    setSelectedEvent(null);
    const url = new URL(window.location.href);
    url.searchParams.delete("event");
    window.history.pushState({}, "", url);
  };

  function openLgPayCheckout(data) {
    const payUrl = data?.order?.payUrl;
    if (!payUrl) throw new Error("LGPay payment URL was not returned.");
    window.location.assign(payUrl);
  }

  async function createBooking() {
    if (!user) {
      setSelectedEvent(null);
      openAuth("login");
      return;
    }
    setPaymentBusy(true);
    try {
      const eventTitle = selectedEvent.title;
      const result = await request("/api/bookings", {
        method: "POST",
        body: JSON.stringify({ eventId: selectedEvent._id, quantity, ticketUnit }),
      });
      await loadEvents();
      setSelectedEvent(null);
      setView("bookings");
      openLgPayCheckout(result.data);
    } catch (error) {
      setNotice(error.message);
    } finally {
      setPaymentBusy(false);
    }
  }

  async function resumePayment(bookingId) {
    try {
      const result = await request(`/api/bookings/${encodeURIComponent(bookingId)}/checkout`, {
        method: "POST",
      });
      openLgPayCheckout(result.data);
    } catch (error) {
      await loadBookings();
      throw error;
    }
  }

  async function cancelBooking(bookingId) {
    await request(`/api/bookings/${encodeURIComponent(bookingId)}/cancel`, { method: "PATCH" });
    await loadBookings();
  }

  const isAdmin = user?.role === "admin";

  return (
    <>
      {gateOpen && (
        <div id="gate">
          <div className="gate-art" aria-hidden="true">
            <img src="/image/confirmation.png" alt="" />
          </div>
          <div className="gate-content">
            <h1>Only adults. <em style={{ color: "var(--gold)" }}>Only secret.</em></h1>
            <p className="sub">
              {underAge
                ? "Access is restricted to members aged 21 and above."
                : "An exclusive, invite-only platform for members aged 21 and above. Valid ID and an invitation pass are required for entry."}
            </p>
            {!underAge && <button className="cta" type="button" onClick={confirmAge}>I AM 21 OR OLDER</button>}
          </div>
          {!underAge && <button className="ghost" type="button" onClick={() => setUnderAge(true)}>I AM UNDER 21</button>}
        </div>
      )}

      <main className={`app${activeView === "admin" ? " admin-active" : ""}`}>
        <header className="row">
          <BrandLogo />
          <div className="header-actions">
            <div className="city-select-wrap" ref={cityMenuRef}>
              <button
                className={`city-select${cityMenuOpen ? " open" : ""}`}
                type="button"
                aria-label="Select City"
                aria-haspopup="menu"
                aria-expanded={cityMenuOpen}
                onClick={() => setCityMenuOpen((open) => !open)}
              >
                <span>{city === "All" ? "All Cities" : city}</span>
                <span className="city-select-arrow" aria-hidden="true">⌄</span>
              </button>
              {cityMenuOpen && (
                <div className="city-menu" role="menu" aria-label="Cities">
                  <button
                    className={city === "All" ? "selected" : ""}
                    type="button"
                    role="menuitem"
                    onClick={() => { setCity("All"); setCityMenuOpen(false); }}
                  >
                    All Cities
                  </button>
                  {cities.map((cityName) => (
                    <button
                      className={city === cityName ? "selected" : ""}
                      type="button"
                      role="menuitem"
                      key={cityName}
                      onClick={() => { setCity(cityName); setCityMenuOpen(false); }}
                    >
                      {cityName}
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button className="auth-button" type="button" onClick={user ? signOut : () => openAuth("login")}>
              {user ? "SIGN OUT" : "SIGN IN"}
            </button>
          </div>
        </header>

        <section className={`view${activeView === "home" ? " on" : ""}`} id="home">
          <h1>Secret circles. <em>Curated nights.</em></h1>
          <p className="sub">Vetted couples interactions, stranger meetups aur close-circle gatherings. Location sirf confirmed guests ko milti hai.</p>
          <div className="chips">
            {categories.map((item) => (
              <button
                className={category === item ? "on" : ""}
                type="button"
                key={item}
                onClick={() => setCategory(item)}
              >
                {item}
              </button>
            ))}
          </div>
          <div id="events">
            {eventsError ? (
              <div className="empty">
                {eventsError}<br />
                <button className="secondary" type="button" onClick={loadEvents}>Try again</button>
              </div>
            ) : filteredEvents.length ? filteredEvents.map((event) => (
              <EventCard key={event._id} event={event} onSelect={selectEvent} onNotify={setNotice} />
            )) : (
              <div className="empty" style={{ padding: "40px 10px" }}>
                {events.length
                  ? <>Is filter ke liye abhi koi event nahi hai.<br />Doosri city ya category try karein.</>
                  : "Abhi koi public event listed nahi hai."}
              </div>
            )}
          </div>
          <div className="member">
            <div className="caps">Secret Service Inner Circle</div>
            <h2>Membership by referral only</h2>
            <p className="sub">Secret gatherings par priority access aur verified profile badge.</p>
            <button className="cta" type="button" disabled onClick={() => !user && openAuth("login")}>
              {user ? "MEMBERSHIP APPLICATIONS COMING SOON" : "APPLY FOR VETTING"}
            </button>
          </div>
        </section>

        <BookingsView
          active={activeView === "bookings"}
          user={user}
          bookings={bookings}
          error={bookingsError}
          onSignIn={() => openAuth("login")}
          onBrowse={() => setView("home")}
          onCancel={cancelBooking}
          onResume={resumePayment}
          onConfirm={askConfirmation}
          onNotify={setNotice}
        />

        <section className={`view${activeView === "rules" ? " on" : ""}`} id="rules">
          <h1>Circle <em>etiquette.</em></h1>
          <div className="list">
            <div><b>21+ Verified Entry</b><p>Har guest ka government photo ID aur invite code gate par verify hoga.</p></div>
            <div><b>Strict Consent &amp; Discretion</b><p>No phones/cameras allowed inside. Bina explicit consent ke kisi se interaction ya touch strictly prohibited hai.</p></div>
            <div><b>Curated Guest List</b><p>Couples aur singles ka balanced ratio maintain kiya jata hai. Unruly behavior par permanent ban.</p></div>
            <div><b>Secret Venue Protocol</b><p>Exact address aur pin event se 4 ghante pehle sirf confirmed pass holders ko bheja jata hai.</p></div>
          </div>
        </section>
      </main>

      {isAdmin && activeView === "admin" && (
        <AdminDashboard
          request={request}
          refreshPublicEvents={loadEvents}
          onConfirm={askConfirmation}
          onNotify={setNotice}
        />
      )}

      <nav>
        <button className={activeView === "home" ? "on" : ""} type="button" onClick={() => setView("home")}>Events</button>
        <button className={activeView === "bookings" ? "on" : ""} type="button" onClick={() => setView("bookings")}>Passes</button>
        <button className={activeView === "rules" ? "on" : ""} type="button" onClick={() => setView("rules")}>Rules</button>
        {isAdmin && <button className={activeView === "admin" ? "on" : ""} type="button" onClick={() => setView("admin")}>Admin</button>}
      </nav>

      <EventModal
        event={selectedEvent}
        quantity={quantity}
        user={user}
        busy={paymentBusy}
        onClose={closeEvent}
        onQuantityChange={setQuantity}
        ticketUnit={ticketUnit}
        onTicketUnitChange={setTicketUnit}
        onBook={createBooking}
      />
      {authOpen && (
        <AuthModal
          key={authMode}
          mode={authMode}
          onClose={() => setAuthOpen(false)}
          onToggle={() => setAuthMode((current) => current === "login" ? "register" : "login")}
          onSubmit={submitAuth}
        />
      )}
      <NoticeDialog message={notice} onClose={() => setNotice("")} />
      <ConfirmDialog confirmation={confirmation} onResolve={resolveConfirmation} />
    </>
  );
}
