/** Leading glyphs of number fields, on Phosphor's 256 grid so they sit with its icons. */

export function StrokeWidthIcon() {
  return (
    <svg viewBox="0 0 256 256" width="1em" height="1em" fill="currentColor" aria-hidden>
      <path d="M48 54h160a8 8 0 0 1 8 8v0a8 8 0 0 1 -8 8h-160a8 8 0 0 1 -8 -8v-0a8 8 0 0 1 8 -8zM54 98h148a14 14 0 0 1 14 14v0a14 14 0 0 1 -14 14h-148a14 14 0 0 1 -14 -14v-0a14 14 0 0 1 14 -14zM64 154h128a24 24 0 0 1 24 24v0a24 24 0 0 1 -24 24h-128a24 24 0 0 1 -24 -24v-0a24 24 0 0 1 24 -24z" />
    </svg>
  );
}

export function CornerRadiusIcon() {
  return (
    <svg viewBox="0 0 256 256" width="1em" height="1em" aria-hidden>
      <path
        d="M48 208v-72a88 88 0 0 1 88-88h72"
        fill="none"
        stroke="currentColor"
        strokeWidth={16}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function OpacityIcon() {
  return (
    <svg viewBox="0 0 256 256" width="1em" height="1em" fill="currentColor" aria-hidden>
      <path d="M174,47.75a254.19,254.19,0,0,0-41.45-38.3,8,8,0,0,0-9.18,0A254.19,254.19,0,0,0,82,47.75C54.51,79.32,40,112.6,40,144a88,88,0,0,0,176,0C216,112.6,201.49,79.32,174,47.75ZM187.83,184H68.17a72,72,0,0,1-8-16H195.87A72,72,0,0,1,187.83,184ZM200,144a70.57,70.57,0,0,1-.46,8H56.46a70.57,70.57,0,0,1-.46-8q0-4,.36-8H199.64Q200,140,200,144ZM128,26c14.16,11.1,56.86,47.74,68.84,94H59.16C71.14,73.76,113.84,37.12,128,26ZM82.81,200h90.38a71.82,71.82,0,0,1-90.38,0Z" />
    </svg>
  );
}
