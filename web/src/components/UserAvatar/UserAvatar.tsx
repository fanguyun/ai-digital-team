import type { ReactNode } from 'react'

export const DEFAULT_USER_AVATAR_ID = 'initial'

export interface UserAvatarPreset {
  id: string
  label: string
  description: string
}

export const USER_AVATAR_PRESETS: UserAvatarPreset[] = [
  { id: 'initial', label: '字母首字', description: '显示昵称首字母' },
  { id: 'shiba', label: '柴犬', description: '暖萌微笑小柴' },
  { id: 'cat', label: '橘猫', description: '俏皮虎斑橘猫' },
  { id: 'panda', label: '熊猫', description: '憨厚圆脸国宝' },
  { id: 'fox', label: '狐狸', description: '机灵尖耳小狐' },
  { id: 'penguin', label: '企鹅', description: '圆润冰蓝企鹅' },
  { id: 'bear', label: '小熊', description: '温厚焦糖小熊' },
  { id: 'frog', label: '青蛙', description: '元气大眼小蛙' },
  { id: 'bunny', label: '兔兔', description: '长耳小白兔' },
  { id: 'robot', label: '小机器人', description: '复古极简伙伴' },
  { id: 'astronaut', label: '宇航员', description: '星空探索员' },
]

export const USER_AVATAR_IDS = new Set(USER_AVATAR_PRESETS.map((p) => p.id))

export const isValidUserAvatarId = (id?: string | null): boolean =>
  typeof id === 'string' && USER_AVATAR_IDS.has(id)

const CARTOON_AVATAR_SVGS: Record<string, () => ReactNode> = {
  shiba: () => (
    <>
      <rect width="64" height="64" fill="#FDE6C4" />
      <path d="M13 27 L16 11 L29 20 Z" fill="#D98A3A" />
      <path d="M16.5 24 L18 15 L25.5 20.5 Z" fill="#F7C7A3" />
      <path d="M51 27 L48 11 L35 20 Z" fill="#D98A3A" />
      <path d="M47.5 24 L46 15 L38.5 20.5 Z" fill="#F7C7A3" />
      <ellipse cx="32" cy="37" rx="20" ry="18" fill="#E39A46" />
      <path
        d="M14 40 C15 31 24 30 32 36 C40 30 49 31 50 40 C50 50 42 55 32 55 C22 55 14 50 14 40 Z"
        fill="#FFF4E4"
      />
      <ellipse cx="25" cy="27.5" rx="2.6" ry="1.4" fill="#FFF4E4" />
      <ellipse cx="39" cy="27.5" rx="2.6" ry="1.4" fill="#FFF4E4" />
      <circle cx="23.5" cy="34" r="2.6" fill="#2F2118" />
      <circle cx="40.5" cy="34" r="2.6" fill="#2F2118" />
      <circle cx="24.3" cy="33.1" r="0.85" fill="#FFFFFF" />
      <circle cx="41.3" cy="33.1" r="0.85" fill="#FFFFFF" />
      <ellipse
        cx="19"
        cy="40.5"
        rx="3.4"
        ry="2"
        fill="#F5A69E"
        opacity="0.65"
      />
      <ellipse
        cx="45"
        cy="40.5"
        rx="3.4"
        ry="2"
        fill="#F5A69E"
        opacity="0.65"
      />
      <ellipse cx="32" cy="39.5" rx="3.2" ry="2.2" fill="#2F2118" />
      <path
        d="M27.5 44 Q32 48.2 36.5 44"
        fill="none"
        stroke="#2F2118"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
    </>
  ),
  cat: () => (
    <>
      <rect width="64" height="64" fill="#FCE2D4" />
      <path d="M12 31 L14 11 L29 22 Z" fill="#E8924C" />
      <path d="M15.5 28 L16.8 15.5 L25.5 22 Z" fill="#F9C1B2" />
      <path d="M52 31 L50 11 L35 22 Z" fill="#E8924C" />
      <path d="M48.5 28 L47.2 15.5 L38.5 22 Z" fill="#F9C1B2" />
      <ellipse cx="32" cy="37" rx="20" ry="17.5" fill="#F2A45E" />
      <path
        d="M27 21 L29 27 M32 19.5 L32 26.5 M37 21 L35 27"
        stroke="#C76D2C"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <ellipse cx="32" cy="43.5" rx="10" ry="6.5" fill="#FFF4E6" />
      <circle cx="23.5" cy="34.5" r="2.7" fill="#2E2219" />
      <circle cx="40.5" cy="34.5" r="2.7" fill="#2E2219" />
      <circle cx="24.4" cy="33.6" r="0.9" fill="#FFFFFF" />
      <circle cx="41.4" cy="33.6" r="0.9" fill="#FFFFFF" />
      <ellipse
        cx="18.5"
        cy="40.5"
        rx="3"
        ry="1.8"
        fill="#F49A9A"
        opacity="0.6"
      />
      <ellipse
        cx="45.5"
        cy="40.5"
        rx="3"
        ry="1.8"
        fill="#F49A9A"
        opacity="0.6"
      />
      <path d="M29.2 39.2 L34.8 39.2 L32 42 Z" fill="#E06D75" />
      <path
        d="M27 44.2 Q29.5 46.8 32 43.8 Q34.5 46.8 37 44.2"
        fill="none"
        stroke="#2E2219"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M11 38.5 L18 39.5 M10.5 43 L18 42.5 M53 38.5 L46 39.5 M53.5 43 L46 42.5"
        stroke="#8C532A"
        strokeWidth="1.6"
        strokeLinecap="round"
        opacity="0.7"
      />
    </>
  ),
  panda: () => (
    <>
      <rect width="64" height="64" fill="#DCEFE3" />
      <circle cx="16.5" cy="18.5" r="7.5" fill="#24272B" />
      <circle cx="47.5" cy="18.5" r="7.5" fill="#24272B" />
      <ellipse cx="32" cy="36.5" rx="20.5" ry="18.5" fill="#FFFFFF" />
      <ellipse
        cx="22.5"
        cy="34"
        rx="6"
        ry="5.2"
        transform="rotate(-18 22.5 34)"
        fill="#24272B"
      />
      <ellipse
        cx="41.5"
        cy="34"
        rx="6"
        ry="5.2"
        transform="rotate(18 41.5 34)"
        fill="#24272B"
      />
      <circle cx="23.5" cy="33.5" r="2.2" fill="#FFFFFF" />
      <circle cx="40.5" cy="33.5" r="2.2" fill="#FFFFFF" />
      <circle cx="23.9" cy="33.5" r="1.2" fill="#181A1C" />
      <circle cx="40.1" cy="33.5" r="1.2" fill="#181A1C" />
      <ellipse
        cx="16.5"
        cy="41.5"
        rx="3.4"
        ry="2"
        fill="#F4A3A8"
        opacity="0.6"
      />
      <ellipse
        cx="47.5"
        cy="41.5"
        rx="3.4"
        ry="2"
        fill="#F4A3A8"
        opacity="0.6"
      />
      <ellipse cx="32" cy="40.5" rx="3.6" ry="2.4" fill="#24272B" />
      <path
        d="M27.5 45.5 Q32 49.2 36.5 45.5"
        fill="none"
        stroke="#24272B"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  fox: () => (
    <>
      <rect width="64" height="64" fill="#DCECF8" />
      <path d="M12 29 L15 9 L30 22 Z" fill="#D96B27" />
      <path d="M15.5 26 L17.2 14.5 L26 22 Z" fill="#FFF3E4" />
      <path d="M52 29 L49 9 L34 22 Z" fill="#D96B27" />
      <path d="M48.5 26 L46.8 14.5 L38 22 Z" fill="#FFF3E4" />
      <path
        d="M11 33 C11 22 21 19 32 19 C43 19 53 22 53 33 L32 54 Z"
        fill="#E87930"
      />
      <path
        d="M12 34 C19 32 27 37 32 42 C37 37 45 32 52 34 L32 54 Z"
        fill="#FFF8EE"
      />
      <circle cx="24" cy="32.5" r="2.5" fill="#2B2118" />
      <circle cx="40" cy="32.5" r="2.5" fill="#2B2118" />
      <circle cx="24.8" cy="31.7" r="0.85" fill="#FFFFFF" />
      <circle cx="40.8" cy="31.7" r="0.85" fill="#FFFFFF" />
      <ellipse cx="32" cy="49.5" rx="4.2" ry="3.2" fill="#2B2118" />
      <ellipse
        cx="30.8"
        cy="48.5"
        rx="1.1"
        ry="0.7"
        fill="#FFFFFF"
        opacity="0.6"
      />
    </>
  ),
  penguin: () => (
    <>
      <rect width="64" height="64" fill="#D8ECFA" />
      <ellipse cx="32" cy="42" rx="21" ry="20" fill="#2D3E52" />
      <path
        d="M16 40 C16 25 22 21 27 21 C29.5 21 31 22.8 32 24.5 C33 22.8 34.5 21 37 21 C42 21 48 25 48 40 C48 54 41 60 32 60 C23 60 16 54 16 40 Z"
        fill="#FFFFFF"
      />
      <circle cx="24.5" cy="31.5" r="2.8" fill="#1F2933" />
      <circle cx="39.5" cy="31.5" r="2.8" fill="#1F2933" />
      <circle cx="25.3" cy="30.6" r="0.95" fill="#FFFFFF" />
      <circle cx="40.3" cy="30.6" r="0.95" fill="#FFFFFF" />
      <ellipse
        cx="19.5"
        cy="37.5"
        rx="3.1"
        ry="1.8"
        fill="#F5A6A6"
        opacity="0.65"
      />
      <ellipse
        cx="44.5"
        cy="37.5"
        rx="3.1"
        ry="1.8"
        fill="#F5A6A6"
        opacity="0.65"
      />
      <path d="M26 35.8 Q32 32.8 38 35.8 Q32 43.2 26 35.8 Z" fill="#F6B23D" />
      <path
        d="M28 36.2 Q32 37.8 36 36.2"
        fill="none"
        stroke="#C9831C"
        strokeWidth="1.2"
      />
      <rect x="20" y="51" width="24" height="5.5" rx="2.75" fill="#E35D5B" />
    </>
  ),
  bear: () => (
    <>
      <rect width="64" height="64" fill="#F6E9D8" />
      <circle cx="17" cy="19.5" r="7" fill="#9E6B43" />
      <circle cx="17" cy="19.5" r="3.6" fill="#CFA179" />
      <circle cx="47" cy="19.5" r="7" fill="#9E6B43" />
      <circle cx="47" cy="19.5" r="3.6" fill="#CFA179" />
      <ellipse cx="32" cy="37" rx="20" ry="18" fill="#AC764B" />
      <ellipse cx="32" cy="43" rx="9.5" ry="7.2" fill="#EBD0B3" />
      <circle cx="23.5" cy="33" r="2.5" fill="#2F2118" />
      <circle cx="40.5" cy="33" r="2.5" fill="#2F2118" />
      <circle cx="24.3" cy="32.1" r="0.85" fill="#FFFFFF" />
      <circle cx="41.3" cy="32.1" r="0.85" fill="#FFFFFF" />
      <ellipse
        cx="18"
        cy="39.5"
        rx="3"
        ry="1.8"
        fill="#E69B8C"
        opacity="0.55"
      />
      <ellipse
        cx="46"
        cy="39.5"
        rx="3"
        ry="1.8"
        fill="#E69B8C"
        opacity="0.55"
      />
      <ellipse cx="32" cy="40.2" rx="3.4" ry="2.3" fill="#2F2118" />
      <path
        d="M32 42.5 L32 45 M28 45.2 Q32 48.2 36 45.2"
        fill="none"
        stroke="#2F2118"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </>
  ),
  frog: () => (
    <>
      <rect width="64" height="64" fill="#DBF3E6" />
      <circle cx="20" cy="24" r="8.2" fill="#5DBB63" />
      <circle cx="44" cy="24" r="8.2" fill="#5DBB63" />
      <circle cx="20" cy="23.5" r="4.8" fill="#FFFFFF" />
      <circle cx="44" cy="23.5" r="4.8" fill="#FFFFFF" />
      <circle cx="20.6" cy="23.2" r="2.5" fill="#1E3122" />
      <circle cx="43.4" cy="23.2" r="2.5" fill="#1E3122" />
      <circle cx="21.4" cy="22.3" r="0.85" fill="#FFFFFF" />
      <circle cx="44.2" cy="22.3" r="0.85" fill="#FFFFFF" />
      <ellipse cx="32" cy="40.5" rx="22" ry="15.5" fill="#68C86E" />
      <ellipse cx="32" cy="46" rx="14" ry="7.2" fill="#C4EFA8" opacity="0.6" />
      <ellipse
        cx="16.5"
        cy="40.5"
        rx="3.8"
        ry="2.2"
        fill="#F49A9F"
        opacity="0.7"
      />
      <ellipse
        cx="47.5"
        cy="40.5"
        rx="3.8"
        ry="2.2"
        fill="#F49A9F"
        opacity="0.7"
      />
      <path
        d="M23 41 Q32 47.5 41 41"
        fill="none"
        stroke="#1E3122"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <circle cx="29" cy="36.2" r="1" fill="#2A5B31" />
      <circle cx="35" cy="36.2" r="1" fill="#2A5B31" />
    </>
  ),
  bunny: () => (
    <>
      <rect width="64" height="64" fill="#F3E5F5" />
      <ellipse
        cx="22.5"
        cy="20"
        rx="5.5"
        ry="14"
        transform="rotate(-10 22.5 20)"
        fill="#FFFFFF"
      />
      <ellipse
        cx="22.5"
        cy="20.5"
        rx="2.8"
        ry="9.5"
        transform="rotate(-10 22.5 20.5)"
        fill="#F7BED2"
      />
      <ellipse
        cx="41.5"
        cy="20"
        rx="5.5"
        ry="14"
        transform="rotate(10 41.5 20)"
        fill="#FFFFFF"
      />
      <ellipse
        cx="41.5"
        cy="20.5"
        rx="2.8"
        ry="9.5"
        transform="rotate(10 41.5 20.5)"
        fill="#F7BED2"
      />
      <ellipse cx="32" cy="41.5" rx="19" ry="15.5" fill="#FFFFFF" />
      <circle cx="24" cy="39" r="2.5" fill="#3B2E3E" />
      <circle cx="40" cy="39" r="2.5" fill="#3B2E3E" />
      <circle cx="24.8" cy="38.2" r="0.85" fill="#FFFFFF" />
      <circle cx="40.8" cy="38.2" r="0.85" fill="#FFFFFF" />
      <ellipse
        cx="18.5"
        cy="44"
        rx="3.5"
        ry="2"
        fill="#F7A9BE"
        opacity="0.65"
      />
      <ellipse
        cx="45.5"
        cy="44"
        rx="3.5"
        ry="2"
        fill="#F7A9BE"
        opacity="0.65"
      />
      <ellipse cx="32" cy="42.8" rx="2.4" ry="1.7" fill="#EC85A2" />
      <path
        d="M28.5 46.2 Q30.2 48.2 32 45.8 Q33.8 48.2 35.5 46.2"
        fill="none"
        stroke="#3B2E3E"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </>
  ),
  robot: () => (
    <>
      <rect width="64" height="64" fill="#E6E4F8" />
      <line
        x1="32"
        y1="12"
        x2="32"
        y2="21"
        stroke="#5B6478"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <circle cx="32" cy="11" r="3.4" fill="#6857E8" />
      <rect x="9.5" y="30" width="5" height="12" rx="2.5" fill="#6F7A91" />
      <rect x="49.5" y="30" width="5" height="12" rx="2.5" fill="#6F7A91" />
      <rect
        x="14"
        y="20"
        width="36"
        height="30"
        rx="10"
        fill="#F4F6FB"
        stroke="#6F7A91"
        strokeWidth="2.2"
      />
      <rect x="19" y="26" width="26" height="16" rx="6" fill="#232A3B" />
      <circle cx="26.5" cy="34" r="3.1" fill="#6BE6FF" />
      <circle cx="37.5" cy="34" r="3.1" fill="#6BE6FF" />
      <circle cx="27.3" cy="33.1" r="1" fill="#FFFFFF" />
      <circle cx="38.3" cy="33.1" r="1" fill="#FFFFFF" />
      <path
        d="M27.5 45.2 Q32 47.6 36.5 45.2"
        fill="none"
        stroke="#6F7A91"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  astronaut: () => (
    <>
      <rect width="64" height="64" fill="#1F2A4D" />
      <circle cx="11" cy="13" r="1.4" fill="#FFFFFF" opacity="0.9" />
      <circle cx="52" cy="15" r="1.6" fill="#FFE694" opacity="0.9" />
      <circle cx="15" cy="48" r="1.1" fill="#A9C6FF" opacity="0.8" />
      <circle cx="50" cy="46" r="1.2" fill="#FFFFFF" opacity="0.75" />
      <rect x="10" y="31" width="5" height="12" rx="2.5" fill="#CBD5E1" />
      <rect x="49" y="31" width="5" height="12" rx="2.5" fill="#CBD5E1" />
      <path d="M16 58 C17 50 23 47 32 47 C41 47 47 50 48 58 Z" fill="#E2E8F0" />
      <rect x="27" y="51" width="10" height="4" rx="2" fill="#F97316" />
      <circle cx="32" cy="34" r="19" fill="#FFFFFF" />
      <circle
        cx="32"
        cy="34"
        r="19"
        fill="none"
        stroke="#DCE3EC"
        strokeWidth="1.5"
      />
      <rect x="17.5" y="23" width="29" height="21" rx="10" fill="#1B2541" />
      <path
        d="M22.5 28.5 Q27 25.5 34 26"
        fill="none"
        stroke="#60A5FA"
        strokeWidth="2.4"
        strokeLinecap="round"
        opacity="0.75"
      />
      <circle cx="26.5" cy="35" r="2.2" fill="#E0F2FE" />
      <circle cx="37.5" cy="35" r="2.2" fill="#E0F2FE" />
      <path
        d="M29 39.2 Q32 41.2 35 39.2"
        fill="none"
        stroke="#93C5FD"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </>
  ),
}

export interface UserAvatarProps {
  avatarId?: string | null
  name?: string | null
  size?: number
  className?: string
}

export const UserAvatar = ({
  avatarId,
  name,
  size = 32,
  className,
}: UserAvatarProps) => {
  const safeId =
    avatarId &&
    avatarId !== DEFAULT_USER_AVATAR_ID &&
    avatarId in CARTOON_AVATAR_SVGS
      ? avatarId
      : DEFAULT_USER_AVATAR_ID
  const classes = ['user-avatar', className]

  if (safeId === DEFAULT_USER_AVATAR_ID) {
    classes.push('user-avatar-initial')
    const initial = (name || 'F').trim().slice(0, 1).toUpperCase() || 'F'
    return (
      <span
        className={classes.filter(Boolean).join(' ')}
        style={{
          width: size,
          height: size,
          fontSize: Math.max(12, Math.round(size * 0.42)),
        }}
        aria-hidden="true"
      >
        {initial}
      </span>
    )
  }

  classes.push('user-avatar-cartoon')
  return (
    <span
      className={classes.filter(Boolean).join(' ')}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 64 64"
        width={size}
        height={size}
        role="presentation"
        aria-hidden="true"
      >
        {CARTOON_AVATAR_SVGS[safeId]()}
      </svg>
    </span>
  )
}

export default UserAvatar
