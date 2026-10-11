import { ShieldAlert } from 'lucide-react'

/**
 * Thông báo "không có quyền" dùng chung cho /reports và /audit-logs: vào bằng
 * URL với vai không đủ quyền thì hiện câu này, không phải trang trắng/lỗi đỏ.
 */
export function ForbiddenNotice({ what }: { what: string }) {
  return (
    <div className='flex flex-1 flex-col items-center justify-center gap-2 py-24 text-center'>
      <ShieldAlert className='text-muted-foreground size-10' />
      <h2 className='text-lg font-semibold'>Bạn không có quyền xem {what}</h2>
      <p className='text-muted-foreground max-w-md text-sm'>
        Chức năng này chỉ dành cho chủ nhà thuốc và quản lý chi nhánh. Nếu cần
        số liệu, hãy liên hệ quản lý của bạn.
      </p>
    </div>
  )
}
