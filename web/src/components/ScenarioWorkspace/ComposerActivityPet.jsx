import { useState } from 'react'

const STORAGE_KEY = 'pdt-composer-pet'

const PET_OPTIONS = [
  { id: 'cat', name: '像素小猫' },
  { id: 'bird', name: 'Flock 小鸟' },
  { id: 'bot', name: '像素机器人' },
]

const loadSavedPet = () => {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (PET_OPTIONS.some((opt) => opt.id === saved)) return saved
  } catch {
    // Ignore storage errors in restricted contexts.
  }
  return 'cat'
}

const savePet = (petId) => {
  try {
    window.localStorage.setItem(STORAGE_KEY, petId)
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

const CatSprite = () => (
  <svg
    className="composer-pet-svg is-cat"
    width="34"
    height="26"
    viewBox="0 0 34 26"
    fill="none"
    aria-hidden="true"
  >
    <path
      className="pet-tail"
      d="M27 18 C32 18, 33 12, 30 9"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
    />
    <path
      d="M7 21 L7 11 L10 5 L14 9 L20 9 L24 5 L27 11 L27 21 Z"
      fill="var(--card)"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinejoin="round"
    />
    <g className="pet-eyes">
      <circle cx="13.5" cy="14" r="1.4" fill="currentColor" />
      <circle cx="20.5" cy="14" r="1.4" fill="currentColor" />
    </g>
    <path
      d="M15.8 16.4 L17 17.4 L18.2 16.4"
      stroke="currentColor"
      strokeWidth="1.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <ellipse
      className="pet-paw-left"
      cx="11.5"
      cy="21.6"
      rx="3"
      ry="2.1"
      fill="var(--card)"
      stroke="currentColor"
      strokeWidth="1.6"
    />
    <ellipse
      className="pet-paw-right"
      cx="22.5"
      cy="21.6"
      rx="3"
      ry="2.1"
      fill="var(--card)"
      stroke="currentColor"
      strokeWidth="1.6"
    />
  </svg>
)

const BirdSprite = () => (
  <svg
    className="composer-pet-svg is-bird"
    width="34"
    height="26"
    viewBox="0 0 34 26"
    fill="none"
    aria-hidden="true"
  >
    <g className="pet-bird-body">
      <ellipse
        cx="17"
        cy="14.5"
        rx="8.5"
        ry="7"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        className="pet-wing-left"
        d="M9 13.5 C4.5 11.5, 4 16.5, 9 16.5"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        className="pet-wing-right"
        d="M25 13.5 C29.5 11.5, 30 16.5, 25 16.5"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path d="M15.5 14 L18.5 14 L17 16.5 Z" fill="currentColor" />
      <circle cx="13.8" cy="12.5" r="1.3" fill="currentColor" />
      <circle cx="20.2" cy="12.5" r="1.3" fill="currentColor" />
      <path
        d="M15 7.6 L16.2 5.4 L17.6 7.4"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
    <circle className="pet-spark" cx="29" cy="6" r="1.4" fill="currentColor" />
    <path
      d="M14 21.5 L14 23.2 M20 21.5 L20 23.2"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </svg>
)

const BotSprite = () => (
  <svg
    className="composer-pet-svg is-bot"
    width="34"
    height="26"
    viewBox="0 0 34 26"
    fill="none"
    aria-hidden="true"
  >
    <g className="pet-bot-body">
      <line
        x1="17"
        y1="3.5"
        x2="17"
        y2="7.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <circle
        className="pet-antenna-dot"
        cx="17"
        cy="3"
        r="1.8"
        fill="currentColor"
      />
      <rect
        x="8"
        y="7.5"
        width="18"
        height="13"
        rx="4"
        fill="var(--card)"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <rect
        x="11"
        y="11"
        width="12"
        height="5.5"
        rx="2"
        fill="var(--muted-surface, var(--secondary))"
      />
      <circle
        className="pet-scan-dot"
        cx="14"
        cy="13.8"
        r="1.5"
        fill="currentColor"
      />
    </g>
  </svg>
)

export default function ComposerActivityPet({
  active = false,
  label = '执行中',
}) {
  const [petId, setPetId] = useState(loadSavedPet)

  if (!active) return null

  const currentIdx = Math.max(
    0,
    PET_OPTIONS.findIndex((opt) => opt.id === petId)
  )
  const current = PET_OPTIONS[currentIdx]

  const cyclePet = () => {
    const next = PET_OPTIONS[(currentIdx + 1) % PET_OPTIONS.length]
    setPetId(next.id)
    savePet(next.id)
  }

  return (
    <button
      type="button"
      className="composer-pet-badge"
      data-pet={current.id}
      onClick={cyclePet}
      title={`${label} · ${current.name}（点击切换）`}
      aria-label={`${label}，当前小宠：${current.name}，点击切换`}
    >
      <span className="composer-pet-status">
        <span>{label}</span>
        <span className="composer-pet-dots" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </span>
      <span className="composer-pet-stage">
        {current.id === 'bird' ? (
          <BirdSprite />
        ) : current.id === 'bot' ? (
          <BotSprite />
        ) : (
          <CatSprite />
        )}
      </span>
    </button>
  )
}
