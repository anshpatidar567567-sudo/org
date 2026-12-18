export default function BrandLogo() {
  return (
    <div className="logo" role="img" aria-label="Secret Service">
      <svg className="logo-mark" viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="20" fill="#0a0a0b" stroke="currentColor" strokeWidth="1.2" />
        <text x="15" y="28.5" fill="currentColor" fontFamily="Georgia, serif" fontSize="19" fontWeight="700" textAnchor="middle">S</text>
        <text x="29" y="28.5" fill="currentColor" fontFamily="Georgia, serif" fontSize="19" fontWeight="700" textAnchor="middle">S</text>
      </svg>
      <span className="logo-wordmark">
        <span>Secret</span>
        <span>Service</span>
      </span>
    </div>
  );
}
