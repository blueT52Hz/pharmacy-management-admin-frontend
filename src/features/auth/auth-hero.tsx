import { ClipboardList, ShieldCheck, ShoppingBag } from 'lucide-react'
import './auth-hero.css'

// Chức năng nổi bật, đều là chức năng đang có trong trang quản trị
const HIGHLIGHTS = [
  { icon: ShoppingBag, label: 'Bán tại quầy' },
  { icon: ShieldCheck, label: 'Cảnh báo tương tác' },
  { icon: ClipboardList, label: 'Hướng dẫn dùng thuốc' },
]

// Nửa trái của trang đăng nhập: viên nang lơ lửng giữa các vòng quỹ đạo.
// Không có khung riêng, nằm thẳng trên nền chung (auth-backdrop). Toàn bộ là SVG/CSS, không tải ảnh.
export function AuthHero() {
  return (
    <aside className='relative hidden flex-col items-center justify-center gap-6 px-10 pt-12 pb-28 text-center text-white lg:flex'>
      <div className='space-y-6'>
        <h2 className='text-4xl leading-[1.15] font-semibold tracking-tight xl:text-5xl'>
          Đúng thuốc, đúng liều,
          <span className='block bg-linear-to-r from-[#9cc6ff] via-[#4d9aff] to-[#cfe3ff] bg-clip-text pb-1 text-transparent'>
            đúng người bệnh
          </span>
        </h2>
        <ul className='flex flex-wrap justify-center gap-2.5'>
          {HIGHLIGHTS.map(({ icon: Icon, label }) => (
            <li
              key={label}
              className='flex items-center gap-2 rounded-full bg-white/[0.08] py-1.5 ps-1.5 pe-3.5 text-sm text-white/85 ring-1 ring-white/15'
            >
              <span className='flex size-6 items-center justify-center rounded-full bg-[#006fff]'>
                <Icon className='size-3.5' aria-hidden />
              </span>
              {label}
            </li>
          ))}
        </ul>
      </div>

      <CapsuleArtwork />
    </aside>
  )
}

function CapsuleArtwork() {
  return (
    <svg
      viewBox='0 0 480 480'
      aria-hidden
      className='relative w-full max-w-lg [@media(max-height:820px)]:max-w-sm'
    >
      <defs>
        <linearGradient id='hero-ceramic' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0' stopColor='#cfe3ff' />
          <stop offset='0.35' stopColor='#006fff' />
          <stop offset='1' stopColor='#002957' />
        </linearGradient>
        <linearGradient id='hero-glass' x1='0' y1='0' x2='0' y2='1'>
          <stop offset='0' stopColor='#ffffff' stopOpacity='0.55' />
          <stop offset='0.4' stopColor='#9cc6ff' stopOpacity='0.14' />
          <stop offset='1' stopColor='#3d8fff' stopOpacity='0.3' />
        </linearGradient>
        <radialGradient id='hero-pill' cx='0.35' cy='0.3' r='0.8'>
          <stop offset='0' stopColor='#f0f7ff' />
          <stop offset='0.55' stopColor='#3d8fff' />
          <stop offset='1' stopColor='#002957' />
        </radialGradient>
        <filter id='hero-blur' x='-50%' y='-50%' width='200%' height='200%'>
          <feGaussianBlur stdDeviation='3' />
        </filter>
        <filter id='hero-shadow' x='-50%' y='-50%' width='200%' height='200%'>
          <feDropShadow
            dx='0'
            dy='26'
            stdDeviation='22'
            floodColor='#000000'
            floodOpacity='0.55'
          />
        </filter>
      </defs>

      {/* Vòng quỹ đạo, mỗi vòng có một hạt sáng */}
      <g fill='none' stroke='#66a8ff'>
        <circle cx='240' cy='240' r='206' strokeOpacity='0.12' />
        <circle
          cx='240'
          cy='240'
          r='160'
          strokeOpacity='0.22'
          strokeDasharray='2 9'
        />
        <ellipse
          cx='240'
          cy='240'
          rx='222'
          ry='82'
          strokeOpacity='0.28'
          transform='rotate(-24 240 240)'
        />
      </g>
      <g className='auth-hero-orbit' fill='#9cc6ff'>
        <circle cx='446' cy='240' r='4' />
        <circle cx='127' cy='353' r='2.5' />
        <circle cx='180' cy='43' r='3' />
      </g>

      {/* Viên nang: nửa gốm, nửa kính */}
      <g className='auth-hero-float'>
        <g filter='url(#hero-shadow)' transform='rotate(-38 240 240)'>
          <path d='M240 180H162a60 60 0 0 0 0 120h78Z' fill='url(#hero-ceramic)' />
          <path
            d='M240 180h78a60 60 0 0 1 0 120h-78Z'
            fill='url(#hero-glass)'
            stroke='#dbeaff'
            strokeOpacity='0.5'
          />
          <rect x='236' y='180' width='8' height='120' fill='#dbeaff' opacity='0.45' />
          <rect x='134' y='194' width='88' height='14' rx='7' fill='#ffffff' opacity='0.55' />
          <rect x='258' y='194' width='74' height='14' rx='7' fill='#ffffff' opacity='0.45' />
          <g fill='#dbeaff'>
            <circle cx='268' cy='246' r='7' opacity='0.85' />
            <circle cx='298' cy='266' r='5' opacity='0.7' />
            <circle cx='322' cy='232' r='8' opacity='0.6' />
            <circle cx='290' cy='226' r='3.5' opacity='0.9' />
            <circle cx='330' cy='262' r='3' opacity='0.8' />
            <circle cx='258' cy='278' r='4' opacity='0.6' />
          </g>
        </g>
      </g>

      {/* Chữ thập nhà thuốc */}
      <g className='auth-hero-float-slow' fill='#4d9aff'>
        <path d='M366 62h16v14h14v16h-14v14h-16V92h-14V76h14Z' opacity='0.9' />
        <path d='M72 262h10v9h9v10h-9v9H72v-9h-9v-10h9Z' opacity='0.55' />
        <path d='M318 404h9v8h8v9h-8v8h-9v-8h-8v-9h8Z' opacity='0.4' />
      </g>

      {/* Viên thuốc nhỏ ở các độ sâu khác nhau */}
      <g className='auth-hero-float-slow'>
        <circle cx='96' cy='128' r='24' fill='url(#hero-pill)' />
        <path d='M80 140 112 116' stroke='#002957' strokeWidth='2.5' strokeLinecap='round' />
        <circle cx='392' cy='358' r='17' fill='url(#hero-pill)' />
        <circle cx='388' cy='118' r='11' fill='url(#hero-pill)' opacity='0.7' filter='url(#hero-blur)' />
        <circle cx='104' cy='376' r='14' fill='url(#hero-pill)' opacity='0.5' filter='url(#hero-blur)' />
      </g>
    </svg>
  )
}
