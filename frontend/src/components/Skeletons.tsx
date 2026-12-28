export function BoardSkeleton() {
  return (
    <div className="flex gap-4 overflow-x-auto pb-4" aria-label="Memuat papan Kanban">
      {[0, 1, 2, 3].map((col) => (
        <div
          key={col}
          className="w-[292px] shrink-0 rounded-2xl border border-[#E6E8EC] bg-white p-3"
        >
          <div className="mb-3 flex items-center justify-between px-1">
            <div className="h-3.5 w-24 animate-pulse rounded-md bg-[#EAECEF]" />
            <div className="h-5 w-8 animate-pulse rounded-full bg-[#F1F2F4]" />
          </div>
          <div className="space-y-2.5">
            {[0, 1, 2].slice(0, col % 2 === 0 ? 3 : 2).map((card) => (
              <div
                key={card}
                className="space-y-2.5 rounded-xl border border-[#F1F2F4] bg-[#FAFAFB] p-3"
              >
                <div className="h-3 w-16 animate-pulse rounded bg-[#EAECEF]" />
                <div className="h-3.5 w-full animate-pulse rounded bg-[#E2E5EA]" />
                <div className="h-3 w-2/3 animate-pulse rounded bg-[#EAECEF]" />
                <div className="flex items-center justify-between pt-1">
                  <div className="h-4 w-14 animate-pulse rounded-full bg-[#EAECEF]" />
                  <div className="h-5 w-5 animate-pulse rounded-full bg-[#E2E5EA]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

export function PanelSkeleton() {
  return (
    <div className="space-y-4" aria-label="Memuat data panel">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="space-y-2 rounded-2xl border border-[#E6E8EC] bg-white p-4"
          >
            <div className="h-3 w-20 animate-pulse rounded bg-[#EAECEF]" />
            <div className="h-6 w-14 animate-pulse rounded bg-[#E2E5EA]" />
          </div>
        ))}
      </div>
      <div className="h-56 animate-pulse rounded-2xl border border-[#E6E8EC] bg-white" />
    </div>
  )
}
