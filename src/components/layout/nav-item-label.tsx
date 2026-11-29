import { Clock3 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Badge } from '../ui/badge'
import { useDrugConflictCount } from '@/api/hooks/use-drug-conflicts'
import type { NavSubItem } from './types'

type LabelSource = Pick<NavSubItem, 'title' | 'badge' | 'badgeKey' | 'comingSoon'>

/**
 * Tên mục menu + chỉ báo bên phải. Mục chưa xây dựng (`comingSoon`) hiện chữ mờ
 * và một icon đồng hồ nhỏ thay vì badge chữ, để không chiếm chỗ làm tên xuống dòng.
 * Icon bọc trong span vì nút sidebar ép mọi svg con trực tiếp về 18px.
 */
export function NavItemLabel({ item }: { item: LabelSource }) {
  // Chỉ gọi API khi mục khai báo badgeKey (mục này đã được lọc theo quyền ở nav-permission-filter).
  // Query tắt vẫn trả `data` từ cache chung, nên phải lọc lại theo badgeKey — không thì mục nào cũng hiện số.
  const isConflictItem = item.badgeKey === 'drug-conflicts'
  const { data } = useDrugConflictCount(isConflictItem)
  const conflictCount = isConflictItem ? data : undefined
  const badge = item.badge ?? (conflictCount ? (conflictCount > 99 ? '99+' : String(conflictCount)) : undefined)
  return (
    <>
      <span
        className={cn(
          'min-w-0 flex-1 truncate',
          item.comingSoon && 'text-muted-foreground'
        )}
      >
        {item.title}
      </span>
      {item.comingSoon && (
        <span className='shrink-0 text-muted-foreground/60' title='Sắp có'>
          <Clock3 className='size-3.5' aria-label='Sắp có' />
        </span>
      )}
      {badge && (
        <Badge
          variant='secondary'
          className='shrink-0 rounded-full px-1.5 py-0 text-[10px] font-normal'
        >
          {badge}
        </Badge>
      )}
    </>
  )
}

/** Mục con thứ i mở đầu một nhóm con mới (có group và khác group của mục trước). */
export function startsNewGroup(items: NavSubItem[], i: number) {
  const group = items[i].group
  return !!group && group !== items[i - 1]?.group
}

/** Nhãn nhóm con trong menu xổ (vd "Kho hàng"); nhóm sau nhóm đầu có khoảng cách phía trên. */
export function NavSubGroupLabel({ label, first }: { label?: string; first: boolean }) {
  return (
    <li
      role='presentation'
      className={cn(
        'px-2 pb-0.5 text-xs font-medium text-sidebar-foreground/50',
        first ? 'pt-1' : 'pt-3'
      )}
    >
      {label}
    </li>
  )
}
