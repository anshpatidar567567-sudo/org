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
const USER_STORAGE_KEY = "secretServiceUser";
const EVENTS_PAGE_SIZE = 6;
const EVENTS_CACHE_TTL_MS = 2 * 60 * 1000;

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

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
  const [user, setUser] = useState(readStoredUser);
  const [events, setEvents] = useState([]);
  const [eventsPage, setEventsPage] = useState(1);
  const [eventsHasMore, setEventsHasMore] = useState(false);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsLoadingMore, setEventsLoadingMore] = useState(false);
  const [availableCities, setAvailableCities] = useState([]);
  const [eventListTime, setEventListTime] = useState(Date.now());
  const [eventsError, setEventsError] = useState("");
  const eventsCacheRef = useRef(new Map());
  const skipNextMeCheckRef = useRef(false);
  const loadMoreSentinelRef = useRef(null);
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
    localStorage.removeItem(USER_STORAGE_KEY);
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

  const loadEvents = useCallback(async ({ page = 1, append = false, force = false } = {}) => {
    const cacheKey = `${city}|${category}`;
    if (!append && !force) {
      const cached = eventsCacheRef.current.get(cacheKey);
      if (cached && Date.now() - cached.cachedAt < EVENTS_CACHE_TTL_MS) {
        setEvents(cached.items);
        setEventsPage(cached.page);
        setEventsHasMore(cached.hasMore);
        if (cached.cities?.length) setAvailableCities(cached.cities);
        setEventsError("");
        setEventsLoading(false);
        return;
      }
    }

    setEventsError("");
    if (append) setEventsLoadingMore(true);
    else setEventsLoading(true);

    try {
      const params = new URLSearchParams({
        page: String(page),
        limit: String(EVENTS_PAGE_SIZE),
      });
      if (city !== "All") params.set("city", city);
      if (category !== "All") params.set("category", category);

      const result = await api(`/api/events?${params.toString()}`);
      const nextItems = result.data || [];
      const hasMore = Boolean(result.pagination?.hasMore);
      const nextCities = result.meta?.cities;

      setEvents((prev) => {
        const merged = append
          ? [...prev, ...nextItems.filter((item) => !prev.some((existing) => existing._id === item._id))]
          : nextItems;
        eventsCacheRef.current.set(cacheKey, {
          items: merged,
          page,
          hasMore,
          cities: nextCities,
          cachedAt: Date.now(),
        });
        return merged;
      });
      setEventsPage(page);
      setEventsHasMore(hasMore);
      if (Array.isArray(nextCities)) setAvailableCities(nextCities);
    } catch (error) {
      setEventsError(error.message);
    } finally {
      setEventsLoading(false);
      setEventsLoadingMore(false);
    }
  }, [category, city]);

  const refreshPublicEvents = useCallback(async () => {
    eventsCacheRef.current.clear();
    await loadEvents({ page: 1, append: false, force: true });
  }, [loadEvents]);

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
    loadEvents({ page: 1, append: false });
  }, [loadEvents]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setEventListTime(Date.now());
      eventsCacheRef.current.clear();
      loadEvents({ page: 1, append: false, force: true });
    }, 120_000);
    return () => window.clearInterval(timer);
  }, [loadEvents]);

  useEffect(() => {
    const sentinel = loadMoreSentinelRef.current;
    if (!sentinel || activeView !== "home" || !eventsHasMore || eventsLoading || eventsLoadingMore) {
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadEvents({ page: eventsPage + 1, append: true });
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [activeView, eventsHasMore, eventsLoading, eventsLoadingMore, eventsPage, loadEvents]);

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
      } else {
        api(`/api/events/${encodeURIComponent(eventId)}`).then((result) => {
          if (!result.data) return;
          setActiveView("home");
          setSelectedEvent(result.data);
          setQuantity(1);
          setTicketUnit(
            (result.data.pricePerPerson != null || result.data.ticketUnit === "per_person")
              ? "per_person"
              : "per_couple",
          );
        }).catch(() => {});
      }
    };

    openLinkedEvent();
    window.addEventListener("popstate", openLinkedEvent);
    return () => window.removeEventListener("popstate", openLinkedEvent);
  }, [events]);

  useEffect(() => {
    if (!token) {
      setUser(null);
      localStorage.removeItem(USER_STORAGE_KEY);
      return undefined;
    }
    if (skipNextMeCheckRef.current) {
      skipNextMeCheckRef.current = false;
      return undefined;
    }
    let active = true;
    request("/api/auth/me").then((result) => {
      if (!active) return;
      setUser(result.data);
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(result.data));
    }).catch(() => {
      // 401 is already handled inside request() -> clearSession().
      // Keep the user logged in on transient network/5xx errors.
    });
    return () => { active = false; };
  }, [request, token]);

  useEffect(() => {
    if (activeView === "bookings") loadBookings();
  }, [activeView, loadBookings]);

  useEffect(() => {
    if (activeView !== "bookings" || !user) return undefined;
    const interval = window.setInterval(() => { loadBookings(); }, 3_000);
    return () => window.clearInterval(interval);
  }, [activeView, loadBookings, user]);

  const cities = useMemo(
    () => (availableCities.length
      ? availableCities
      : [...new Set(events.map((event) => event.city))].sort()),
    [availableCities, events],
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
    if (view.startsWith("admin") && user?.role !== "admin") return;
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
    skipNextMeCheckRef.current = true;
    localStorage.setItem("secretServiceToken", result.data.token);
    localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(result.data.user));
    sessionStorage.removeItem("secretServiceToken");
    setToken(result.data.token);
    setUser(result.data.user);
    setAuthOpen(false);
    setBookingsError("");
    if (result.data.user.role === "admin") {
      setActiveView("admin");
      window.scrollTo(0, 0);
    }
    api("/api/bookings/mine?limit=100", {}, result.data.token)
      .then((bookingResult) => setBookings(bookingResult.data))
      .catch((error) => setBookingsError(error.message));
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
      await refreshPublicEvents();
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
  const inAdminView = isAdmin && (
    activeView === "admin"
    || activeView === "admin-events"
    || activeView === "admin-bookings"
    || activeView === "admin-users"
  );
  const adminTab = activeView === "admin-events"
    ? "events"
    : activeView === "admin-bookings"
      ? "bookings"
      : activeView === "admin-users"
        ? "users"
        : "dashboard";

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

      <main className={`app${inAdminView ? " admin-active" : ""}`}>
        <header className="row">
          <BrandLogo />
          <div className="header-actions">
            {!inAdminView && (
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
            )}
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
            {eventsError && !events.length ? (
              <div className="rounded-2xl border border-line bg-card py-10 px-4 text-center text-[13px] text-mute space-y-3">
                <p>{eventsError}</p>
                <button
                  className="secondary"
                  type="button"
                  onClick={() => loadEvents({ page: 1, append: false, force: true })}
                >
                  Try again
                </button>
              </div>
            ) : eventsLoading && !events.length ? (
              <div className="space-y-4">
                {[0, 1].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="rounded-[22px] border border-line bg-card overflow-hidden animate-pulse"
                    aria-hidden="true"
                  >
                    <div className="h-[220px] bg-white/[0.04]" />
                    <div className="p-4 space-y-2.5">
                      <div className="h-5 w-3/4 rounded bg-white/[0.07]" />
                      <div className="h-3.5 w-1/2 rounded bg-white/[0.05]" />
                      <div className="pt-2.5 mt-2 border-t border-line/70 flex justify-end">
                        <div className="h-3 w-24 rounded bg-gold/20" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : filteredEvents.length ? (
              <>
                {filteredEvents.map((event) => (
                  <EventCard key={event._id} event={event} onSelect={selectEvent} onNotify={setNotice} />
                ))}
                {eventsHasMore && (
                  <div ref={loadMoreSentinelRef} className="empty" style={{ padding: "18px 10px" }}>
                    {eventsLoadingMore ? "Aur events load ho rahe hain..." : (
                      <button
                        className="secondary"
                        type="button"
                        onClick={() => loadEvents({ page: eventsPage + 1, append: true })}
                      >
                        Load more events
                      </button>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="rounded-2xl border border-line bg-card py-12 px-4 text-center text-[13px] text-mute space-y-3">
                <p>
                  {city !== "All" || category !== "All"
                    ? <>Is filter ke liye abhi koi event nahi hai.<br />Doosri city ya category try karein.</>
                    : "Abhi koi public event listed nahi hai."}
                </p>
                {(city !== "All" || category !== "All") && (
                  <button
                    className="rounded-full border border-gold/45 bg-gold/10 px-4 py-2 text-[11px] font-extrabold text-gold tracking-[0.06em]"
                    type="button"
                    onClick={() => {
                      setCity("All");
                      setCategory("All");
                    }}
                  >
                    SHOW ALL EVENTS
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="member">
            <div className="caps text-gold">Secret Service Inner Circle</div>
            <h2>Membership by referral only</h2>
            <p className="sub">Secret gatherings par priority access aur verified profile badge.</p>
            <button className="cta !py-3.5 !rounded-xl !text-[12px]" type="button" disabled>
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
          <p className="sub">Har member ki safety, privacy aur smooth experience ke liye ye rules follow karna zaroori hai.</p>

          <div className="mt-5 space-y-2.5">
            {[
              [
                "01",
                "21+ Verified Entry",
                "Sirf 21+ adults allowed hain. Gate par valid government photo ID aur confirmed digital QR pass verify kiya jayega.",
              ],
              [
                "02",
                "Strict Consent & Discretion",
                "No phones, photos ya videos allowed inside. Bina explicit consent ke kisi se interaction ya touch strictly prohibited hai.",
              ],
              [
                "03",
                "Curated Guest List",
                "Couples aur singles ka balanced ratio maintain kiya jata hai. Unruly ya disrespectful behavior par permanent ban hoga.",
              ],
              [
                "04",
                "Secret Venue Protocol",
                "Booking confirm hone ke baad exact venue location ke liye Telegram par message karein. Location kisi ke saath share na karein.",
              ],
              [
                "05",
                "Non-Transferable Pass",
                "Har pass sirf booked member ke liye valid hai. Duplicate QR ya unauthorised resale par entry deny ki jayegi.",
              ],
              [
                "06",
                "Booking & Payment Policy",
                "Pass sirf confirmed online payment ke baad valid hota hai. Booking event se 1 din pehle raat 12:00 baje close ho jati hai.",
              ],
            ].map(([num, title, desc]) => (
              <div
                key={num}
                className="flex items-start gap-3 rounded-2xl border border-line bg-card p-3.5"
              >
                <span className="shrink-0 w-8 h-8 rounded-xl border border-gold/35 bg-gold/10 text-gold font-serif text-[13px] font-bold flex items-center justify-center">
                  {num}
                </span>
                <div className="min-w-0">
                  <b className="block text-[14px] text-ink leading-snug">{title}</b>
                  <p className="text-[12px] text-mute leading-[1.55] mt-1">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-4 rounded-2xl border border-[#d9b77a35] bg-gradient-to-br from-[#231d13] to-[#121216] p-4 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="caps block text-[9px] text-gold">Need Help?</span>
              <p className="text-[12px] text-[#d5d0c7] leading-snug mt-1">
                Venue location, pass verification ya kisi bhi query ke liye Telegram par contact karein.
              </p>
            </div>
            <a
              className="venue-info-telegram shrink-0"
              href="https://t.me/exclusiveclub69"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Contact us on Telegram"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M22 2 15 22l-4-9-9-4L22 2Zm0 0L11 13" />
              </svg>
              TELEGRAM
            </a>
          </div>
        </section>
      </main>

      {inAdminView && (
        <AdminDashboard
          activeTab={adminTab}
          onTabChange={(tab) => setView(tab === "dashboard" ? "admin" : `admin-${tab}`)}
          onOpenPublic={() => setView("home")}
          request={request}
          refreshPublicEvents={refreshPublicEvents}
          onConfirm={askConfirmation}
          onNotify={setNotice}
        />
      )}

      <nav
        aria-label="Primary navigation"
        className="!fixed !bottom-[calc(14px+env(safe-area-inset-bottom))] !inset-x-0 !mx-auto !transform-none !z-[5] !w-[min(368px,calc(100%-24px))] !flex !items-center !gap-1 !p-1.5 !rounded-full !border !border-[#d9b77a]/25 !bg-[#121216]/90 !backdrop-blur-xl !shadow-[0_14px_40px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.06)]"
      >
        {(inAdminView
          ? [
              {
                id: "admin-events",
                label: "Events",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="17" rx="3" />
                    <path d="M8 2v4M16 2v4M3 10h18" />
                  </svg>
                ),
              },
              {
                id: "admin-bookings",
                label: "Bookings",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4V9Z" />
                    <path d="M13 7v10" strokeDasharray="2 2" />
                  </svg>
                ),
              },
              {
                id: "admin-users",
                label: "Users",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <circle cx="9" cy="8" r="3.5" />
                    <path d="M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6" />
                    <path d="M16 11a3 3 0 1 0 0-6M18 20c0-2.4-1.3-4.5-3.2-5.5" />
                  </svg>
                ),
              },
              {
                id: "admin",
                label: "Admin",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="7" height="7" rx="1.5" />
                    <rect x="14" y="3" width="7" height="7" rx="1.5" />
                    <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    <rect x="14" y="14" width="7" height="7" rx="1.5" />
                  </svg>
                ),
              },
            ]
          : [
              {
                id: "home",
                label: "Events",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="4" width="18" height="17" rx="3" />
                    <path d="M8 2v4M16 2v4M3 10h18" />
                  </svg>
                ),
              },
              {
                id: "bookings",
                label: "Passes",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v1a2 2 0 0 0 0 4v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1a2 2 0 0 0 0-4V9Z" />
                    <path d="M13 7v10" strokeDasharray="2 2" />
                  </svg>
                ),
              },
              {
                id: "rules",
                label: "Rules",
                icon: (
                  <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3 5 6v6c0 4.6 3 8.4 7 9.5 4-1.1 7-4.9 7-9.5V6l-7-3Z" />
                    <path d="m9.5 12 1.8 1.8 3.4-3.6" />
                  </svg>
                ),
              },
              ...(isAdmin
                ? [{
                    id: "admin",
                    label: "Admin",
                    icon: (
                      <svg viewBox="0 0 24 24" className="w-[15px] h-[15px] shrink-0" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="3" width="7" height="7" rx="1.5" />
                        <rect x="14" y="3" width="7" height="7" rx="1.5" />
                        <rect x="3" y="14" width="7" height="7" rx="1.5" />
                        <rect x="14" y="14" width="7" height="7" rx="1.5" />
                      </svg>
                    ),
                  }]
                : []),
            ]
        ).map((item) => {
          const active = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              aria-current={active ? "page" : undefined}
              className={`!flex-1 !flex !flex-col !items-center !justify-center !gap-0.5 !py-2 !px-1 !rounded-full !text-[10px] !font-extrabold !tracking-[0.06em] !uppercase !transition-all !duration-200 ${
                active
                  ? "!bg-gradient-to-b !from-[#e6c88e] !to-[#c59d59] !text-[#120f08] !shadow-[0_4px_14px_rgba(217,183,122,0.32)]"
                  : "!bg-transparent !text-[#9e9a92] hover:!text-ink"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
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
