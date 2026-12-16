import { useState, type JSX } from 'react'
import { useLocation, useNavigate, Link } from '@tanstack/react-router'
import type { PermissionCode } from '@/api/contract'
import { useSession } from '@/hooks/use-can'
import { can } from '@/lib/authz'
import { cn } from '@/lib/utils'
import { buttonVariants } from '@/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  SETTINGS_STORAGE_LABELS,
  getSettingsStorage,
  isMockSettingsUrl,
  type SettingsPageId,
} from './settings-storage-status'

type SidebarNavProps = React.HTMLAttributes<HTMLElement> & {
  items: {
    page: SettingsPageId
    href: string
    title: string
    icon: JSX.Element
    /** Có thì chỉ hiện mục cho người có quyền này. */
    permission?: PermissionCode
  }[]
}

/** Chấm cam báo trước mục chưa lưu vào cơ sở dữ liệu. */
function StorageDot({ page }: { page: SettingsPageId }) {
  const storage = getSettingsStorage(page)
  if (storage === 'database') return null
  const label = SETTINGS_STORAGE_LABELS[storage]
  return (
    <span className='ms-auto flex shrink-0 ps-2' title={label}>
      <span className='size-1.5 rounded-full bg-amber-500' />
      <span className='sr-only'>{label}</span>
    </span>
  )
}

export function SidebarNav({ className, items: allItems, ...props }: SidebarNavProps) {
  const session = useSession()
  // Ẩn mục người dùng không có quyền và mục đang chạy dữ liệu giả (chưa lưu vào DB).
  const items = allItems.filter(
    (item) => !isMockSettingsUrl(item.href) && (!item.permission || can(session, item.permission))
  )
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [val, setVal] = useState(pathname ?? '/settings')

  const handleSelect = (e: string) => {
    setVal(e)
    navigate({ to: e })
  }

  return (
    <>
      <div className='p-1 md:hidden'>
        <Select value={val} onValueChange={handleSelect}>
          <SelectTrigger className='data-[size=default]:h-12 sm:w-48'>
            <SelectValue placeholder='Chọn mục cài đặt' />
          </SelectTrigger>
          <SelectContent>
            {items.map((item) => (
              <SelectItem key={item.href} value={item.href}>
                <div className='flex gap-x-4 px-2 py-1'>
                  <span className='scale-125'>{item.icon}</span>
                  <span className='text-md'>{item.title}</span>
                  <StorageDot page={item.page} />
                </div>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Không cuộn: màn vừa thì các mục xuống dòng, màn rộng thì xếp dọc và rộng theo mục dài nhất. */}
      <nav
        className={cn(
          'hidden flex-wrap gap-1 px-1 py-2 md:flex lg:flex-col lg:flex-nowrap',
          className
        )}
        {...props}
      >
        {items.map((item) => (
          <Link
            key={item.href}
            to={item.href}
            className={cn(
              buttonVariants({ variant: 'ghost' }),
              pathname === item.href
                ? 'bg-muted hover:bg-accent'
                : 'hover:bg-accent hover:underline',
              'justify-start'
            )}
          >
            <span className='me-2'>{item.icon}</span>
            {item.title}
            <StorageDot page={item.page} />
          </Link>
        ))}
      </nav>
    </>
  )
}
