// Nền liên tục của trang xác thực: chạy suốt cả hai nửa để hero và form liền thành một khối.
// Luôn là navy ở cả giao diện sáng và tối. Chỉ trang trí, không nhận chuột.
export function AuthBackdrop() {
  return (
    <div aria-hidden className='pointer-events-none absolute inset-0 overflow-hidden'>
      {/* Quầng sáng: đậm sau viên thuốc, nhạt dần sang phía form */}
      <div className='absolute inset-0 bg-[radial-gradient(45%_60%_at_28%_52%,rgba(0,111,255,0.45),transparent_70%),radial-gradient(40%_55%_at_76%_45%,rgba(0,111,255,0.28),transparent_70%),radial-gradient(35%_40%_at_100%_0%,rgba(77,154,255,0.22),transparent_70%)]' />
      {/* Lưới chấm mờ dần ra mép */}
      <div className='absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.14)_1px,transparent_1px)] [mask-image:radial-gradient(80%_70%_at_45%_50%,black,transparent)] bg-size-[22px_22px]' />

      {/* Vòng đồng tâm quanh viên thuốc, lan ra sau thẻ form */}
      {['size-[52rem]', 'size-[72rem]', 'size-[94rem]'].map((size) => (
        <div
          key={size}
          className={`absolute top-1/2 left-[27%] hidden -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/[0.07] lg:block ${size}`}
        />
      ))}

      {/* Đường nhịp tim chạy hết chiều ngang, có một xung sáng đi từ hero sang form */}
      <svg
        viewBox='0 0 1440 100'
        preserveAspectRatio='none'
        className='absolute bottom-[4%] left-0 h-24 w-full'
        fill='none'
        strokeLinecap='round'
        strokeLinejoin='round'
      >
        <path d={ECG_PATH} stroke='#66a8ff' strokeOpacity='0.3' strokeWidth='1.5' />
        <path
          d={ECG_PATH}
          pathLength={1000}
          className='auth-ecg-pulse'
          stroke='#9cc6ff'
          strokeWidth='2.5'
        />
      </svg>
    </div>
  )
}

const ECG_PATH =
  'M0 56H300l18-14 18 14h28l16 26 24-74 24 64 14-16h44l16-12 18 12H900l18-10 18 10h24l12 16 18-44 18 36 12-8h420'
