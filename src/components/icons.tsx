// タブ用のシンプルな線画アイコン
const base = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }

export const IconSword = () => (
  <svg {...base} aria-hidden>
    <path d="M14.5 3.5 20.5 3.5 20.5 9.5 9 21 3 15Z" />
    <path d="M5 13l6 6M3.5 20.5l3-3" />
  </svg>
)
export const IconCrown = () => (
  <svg {...base} aria-hidden>
    <path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5Z" />
    <path d="M5 16h14" />
  </svg>
)
export const IconScroll = () => (
  <svg {...base} aria-hidden>
    <path d="M7 3h11a2 2 0 0 1 2 2v1H9" />
    <path d="M9 6v13a2 2 0 0 1-4 0v-2h3" />
    <path d="M9 19a2 2 0 0 0 2 2h7a2 2 0 0 0 2-2V6" />
    <path d="M12 10h5M12 14h5" />
  </svg>
)
export const IconChest = () => (
  <svg {...base} aria-hidden>
    <path d="M3 10a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v9H3Z" />
    <path d="M3 11h18M11 10h2v3h-2Z" />
  </svg>
)
