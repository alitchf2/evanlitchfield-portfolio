/** Stands in for a photo without depicting anyone. */
export default function Silhouette() {
  return (
    <svg viewBox="0 0 400 500" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g fill="currentColor">
        <circle cx="200" cy="190" r="82" />
        <path d="M30 500c0-130 72-198 170-198s170 68 170 198z" />
      </g>
    </svg>
  )
}
