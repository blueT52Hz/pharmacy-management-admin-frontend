import { Cross } from 'lucide-react'
import { AuthBackdrop } from './auth-backdrop'
import { AuthHero } from './auth-hero'
import './auth-theme.css'

type AuthLayoutProps = {
  title: string
  description: string
  children: React.ReactNode
}

// Bố cục chung của các trang xác thực: một nền navy liền mạch, hero bên trái (ẩn trên màn hình nhỏ),
// form là thẻ nổi bên phải.
export function AuthLayout({ title, description, children }: AuthLayoutProps) {
  return (
    <div className='auth-theme relative isolate grid min-h-svh bg-[#001a3a] lg:grid-cols-[1.15fr_1fr]'>
      <AuthBackdrop />
      {/* main đứng trước trong DOM để bàn phím và trình đọc màn hình vào thẳng form */}
      <main className='relative flex items-center justify-center px-4 py-10 lg:order-last lg:pe-12'>
        {/* Thẻ kính mờ: nền phía sau (vòng tròn, lưới chấm) thấp thoáng qua thẻ */}
        <div className='relative w-full max-w-md overflow-hidden rounded-[2rem] bg-linear-to-br from-white/[0.13] to-white/[0.04] px-6 py-10 text-foreground shadow-2xl ring-1 shadow-black/40 ring-white/15 backdrop-blur-xl duration-700 ease-[cubic-bezier(0.32,0.72,0,1)] motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-3 sm:px-10'>
          {/* Vệt sáng ở mép trên của thẻ */}
          <div
            aria-hidden
            className='absolute inset-x-10 top-0 h-px bg-linear-to-r from-transparent via-[#9cc6ff] to-transparent'
          />
          {/* Desktop canh trái cho thẳng hàng với nhãn ô nhập, màn hình nhỏ canh giữa */}
          <header className='mb-8 text-center lg:text-left'>
            <div className='flex items-center justify-center gap-3 lg:justify-start'>
              {/* Chữ thập: biểu tượng quen thuộc của nhà thuốc */}
              <div className='flex size-11 items-center justify-center rounded-xl bg-linear-to-b from-[#1f86ff] to-[#0059cc] shadow-lg ring-4 shadow-primary/50 ring-white/10'>
                <Cross className='size-5.5 fill-current' aria-hidden />
              </div>
              <div className='text-left leading-tight'>
                <p className='font-semibold'>Quản lý nhà thuốc</p>
                <p className='text-xs text-muted-foreground'>Trang quản trị</p>
              </div>
            </div>

            <div aria-hidden className='my-6 h-px bg-linear-to-r from-white/5 via-white/20 to-white/5 lg:from-white/25 lg:via-white/10 lg:to-transparent' />

            <h1 className='text-3xl font-semibold tracking-tight'>{title}</h1>
            <p className='mt-2 text-sm text-pretty text-muted-foreground'>
              {description}
            </p>
          </header>
          {children}
        </div>
      </main>
      <AuthHero />
    </div>
  )
}
