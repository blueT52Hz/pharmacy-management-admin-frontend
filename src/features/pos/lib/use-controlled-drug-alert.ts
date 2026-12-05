import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { useCartStore } from '@/stores/cart-store'
import { useCartCompliance } from './use-cart-compliance'

/** Thuốc kiểm soát vừa vào giỏ mà chưa báo (theo tab hoá đơn). Hàm thuần để test. */
export function newControlledIds(
  controlledIds: string[],
  warned: ReadonlySet<string>
): string[] {
  return controlledIds.filter((id) => !warned.has(id))
}

/**
 * BE 19/11 (M1): đơn có thuốc kiểm soát đặc biệt phải có SĐT khách — BE kiểm cả lúc lập, sửa đơn và thu tiền (1002).
 * Cảnh báo NGAY khi thêm thuốc kiểm soát vào đơn chưa có khách có SĐT, không chờ tới lúc thu tiền.
 * Mỗi thuốc báo một lần mỗi tab; chọn khách có SĐT rồi thì thôi báo.
 */
export function useControlledDrugAlert() {
  const { controlledDrugs, customerHasPhone } = useCartCompliance()
  const tabId = useCartStore((s) => s.activeTabId)
  const warned = useRef(new Set<string>())

  useEffect(() => {
    warned.current = new Set()
  }, [tabId])

  useEffect(() => {
    const ids = controlledDrugs.map((d) => d.id)
    // Bỏ khỏi danh sách đã báo khi thuốc bị xoá khỏi giỏ → thêm lại sẽ báo lại.
    for (const id of warned.current)
      if (!ids.includes(id)) warned.current.delete(id)
    const fresh = newControlledIds(ids, warned.current)
    if (fresh.length === 0) return
    fresh.forEach((id) => warned.current.add(id))
    if (customerHasPhone) return
    const names = controlledDrugs
      .filter((d) => fresh.includes(d.id))
      .map((d) => d.name)
      .join(', ')
    toast.warning(
      `${names}: thuốc kiểm soát đặc biệt - đơn phải có khách có số điện thoại`,
      {
        description:
          'Chọn khách (có SĐT) trước khi thu tiền. Đơn chờ thu đã lập cho khách lẻ thì huỷ và lập lại kèm SĐT.',
      }
    )
  }, [controlledDrugs, customerHasPhone])
}
