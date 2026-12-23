import BrandLogo from "./BrandLogo.jsx";

const TELEGRAM_CONTACT_URL = "https://t.me/exclusiveclub69";

const privacySections = [
  {
    title: "1. Information We Collect",
    body: "When you book a pass or look up existing bookings, we collect the email address and/or phone number you provide, along with your booking details, pass ID, and payment reference returned by our payment gateway. We do not store your card, UPI PIN, or banking credentials on our servers.",
  },
  {
    title: "2. How We Use Your Information",
    body: "Your contact details and booking data are used strictly to create and manage your event passes, confirm payments, prevent duplicate or fraudulent entries, share confirmed venue instructions, and assist you through customer support.",
  },
  {
    title: "3. Payment Processing & Security",
    body: "Online payments are processed through third-party payment gateways (such as Razorpay or LGPay). Payment transactions are encrypted and handled directly by those gateways according to their respective security and privacy policies.",
  },
  {
    title: "4. Sessions & Local Storage",
    body: "We store a secure session token and basic account summary in your browser's local storage so you stay signed in and can access your passes on the same device for up to 30 days. You may sign out at any time to clear this data from your device.",
  },
  {
    title: "5. Data Sharing & Discretion",
    body: "We do not sell, rent, or trade your personal information to third-party advertisers. Information is accessed only by authorized event administrators for entry verification and booking management, or when required by applicable law.",
  },
  {
    title: "6. Data Requests",
    body: "If you would like to update or request deletion of your contact information, please message our support team on Telegram. Certain booking and payment records may be retained as required for accounting, dispute resolution, or legal compliance.",
  },
];

const termsSections = [
  {
      title: "1. Secret Venue Protocol",
    body: "To protect guest privacy and safety, exact venue details are shared only with confirmed pass holders via our official Telegram support channel. Sharing venue addresses or entry codes with unauthorized individuals is prohibited.",
  },
  {
    title: "2. Eligibility & Age Requirement (21+)",
    body: "By accessing this platform or purchasing a pass, you confirm that you are at least 21 years of age. A valid government-issued photo ID matching your entry details is mandatory at the venue gate.",
  },
  {
    title: "3. Consent, Privacy & Conduct",
    body: "Strict consent and mutual respect are mandatory at every gathering. Phones, cameras, audio recording, and photography are strictly prohibited inside the venue. Any inappropriate, unruly, or non-consensual behavior will result in immediate removal and a permanent ban without refund.",
  },
  {
    title: "4. Pass Validity & Non-Transferability",
    body: "A booking pass is valid only after confirmed online payment and displays an active QR code. Passes are non-transferable unless approved in writing by the organizers. Duplicate, altered, or resold passes will be rejected at entry.",
  },
  {
    title: "5. Strict Non-Refundable Payment Policy",
    highlight: false,
    body: "All payments made on Secret Service — including pass charges, vetting fees, and platform fees — are strictly non-refundable under all circumstances. This applies even if an event is cancelled, postponed, rescheduled, moved to another venue, or cannot take place for any reason (including force majeure, venue restrictions, weather, low turnout, or operational issues). No refunds will also be issued if you choose not to attend, arrive late, or are denied entry for violating event rules.",
  },
  {
    title: "6. Right of Admission & Event Changes",
    body: "Secret Service reserves the right of admission and may modify event schedules, capacity, lineup, or venue locations when necessary to ensure guest safety and discretion. In all such cases, payments remain strictly non-refundable.",
  },
  {
    title: "7. Limitation of Liability",
    body: "Guests attend gatherings voluntarily and are responsible for their personal belongings and conduct. To the maximum extent permitted by law, Secret Service and its organizers shall not be liable for indirect, incidental, or consequential damages arising from event participation, cancellation, or venue changes.",
  },
];

export default function LegalPage({ onBack }) {
  return (
    <main className="w-full max-w-[430px] mx-auto min-h-[100dvh] bg-bg px-4 pt-5 pb-[calc(44px+env(safe-area-inset-bottom))]">
      <div className="flex items-center justify-between gap-3 pb-4 border-b border-line">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-2 text-[11px] font-extrabold text-gold tracking-[0.04em]"
        >
          ← Back
        </button>
        <div className="scale-90 origin-right">
          <BrandLogo />
        </div>
      </div>

      <header className="pt-5 pb-3">
        <span className="caps text-[9px] text-gold">Legal &amp; Policies</span>
        <h1 className="font-serif text-[29px] leading-[1.14] text-ink mt-1">
          Privacy Policy &amp; <em className="text-gold font-normal italic">Terms.</em>
        </h1>
        <p className="text-[12px] text-mute mt-1.5">
          Last updated: December 2026
        </p>
      </header>

      <section className="space-y-2.5 mb-6">
        <h2 className="font-serif text-[21px] text-ink pb-1 border-b border-line/70">
          Terms &amp; Conditions
        </h2>
        {termsSections.map((section) => (
          <article
            key={section.title}
            className={`rounded-2xl border p-3.5 ${
              section.highlight
                ? "border-[#74603a] bg-[#211b11]"
                : "border-line bg-card"
            }`}
          >
            <h3 className={`text-[13.5px] font-extrabold leading-snug ${section.highlight ? "text-[#f2d78f]" : "text-ink"}`}>
              {section.title}
            </h3>
            <p className={`text-[12px] leading-[1.6] mt-1.5 ${section.highlight ? "text-[#e5d4ae]" : "text-mute"}`}>
              {section.body}
            </p>
          </article>
        ))}
      </section>

      <section className="space-y-2.5 mb-6">
        <h2 className="font-serif text-[21px] text-ink pb-1 border-b border-line/70">
          Privacy Policy
        </h2>
        {privacySections.map((section) => (
          <article key={section.title} className="rounded-2xl border border-line bg-card p-3.5">
            <h3 className="text-[13.5px] font-extrabold leading-snug text-ink">
              {section.title}
            </h3>
            <p className="text-[12px] leading-[1.6] text-mute mt-1.5">
              {section.body}
            </p>
          </article>
        ))}
      </section>

      <div className="rounded-2xl border border-[#d9b77a35] bg-gradient-to-br from-[#231d13] to-[#121216] p-4 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <span className="caps block text-[9px] text-gold">Contact Support</span>
          <p className="text-[12px] text-[#d5d0c7] leading-snug mt-1">
            Questions about these terms or your personal data? Reach us on Telegram.
          </p>
        </div>
        <a
          className="venue-info-telegram shrink-0"
          href={TELEGRAM_CONTACT_URL}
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
    </main>
  );
}
