interface NoteaLogoProps {
  className?: string
  showTile?: boolean
}

export function NoteaLogo({ className = 'h-8 w-8', showTile = true }: NoteaLogoProps) {
  return (
    <div
      className={
        showTile
          ? `flex items-center justify-center rounded-xl border border-[#E6E8EC] bg-[#FAFAFB] p-1 ${className}`
          : `flex items-center justify-center ${className}`
      }
      aria-hidden="true"
    >
      <svg viewBox="0 0 64 64" fill="none" className="h-full w-full text-[#18181B]">
        <path
          d="M16 47V23C16 15.8 23.8 13 28.4 18L40.2 30.6"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M23.8 33.4L35.6 46C40.2 51 48 48.2 48 41V30.5"
          stroke="currentColor"
          strokeWidth="6.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="48" cy="17.5" r="5" fill="#B794F6" />
      </svg>
    </div>
  )
}
