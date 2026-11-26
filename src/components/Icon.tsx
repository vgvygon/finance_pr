export function Icon({ name }: { name: 'pencil' | 'sliders' }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {name === 'pencil' ? (
        <>
          <path d="m15 5 4 4M4 20l4-1L20 7a2.83 2.83 0 0 0-4-4L4 15Z" />
        </>
      ) : (
        <>
          <path d="M4 7h4m4 0h8M4 17h8m4 0h4" />
          <circle cx="10" cy="7" r="2" />
          <circle cx="14" cy="17" r="2" />
        </>
      )}
    </svg>
  );
}
