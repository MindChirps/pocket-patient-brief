export function BrandMark() {
  return (
    <svg className="brand-mark" viewBox="0 0 40 44" fill="none" aria-hidden="true">
      <path
        d="M7 3h18l9 9v27a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z"
        stroke="currentColor"
        strokeWidth="2.2"
      />
      <path
        d="M25 3v9h9M13 28h14M13 34h10M20 15v9M15.5 19.5h9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}
export function DocumentArt() {
  return (
    <div className="document-art" aria-hidden="true">
      <div className="art-title" />
      <div className="art-line" />
      <div className="art-box" />
      {[0, 1, 2, 3, 4].map((n) => (
        <div key={n} className="art-line" />
      ))}
    </div>
  );
}
