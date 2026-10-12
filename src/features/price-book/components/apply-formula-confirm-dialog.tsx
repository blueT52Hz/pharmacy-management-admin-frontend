import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'

/** Hỏi trước khi áp công thức cho nhiều dòng — dùng ở toolbar và ngay sau khi tạo bảng có công thức. */
export function ApplyFormulaConfirmDialog({ open, onOpenChange, title = 'Thêm theo công thức', description, busy, confirmLabel = 'Đồng ý', cancelLabel = 'Bỏ qua', onConfirm }: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description: string
  busy: boolean
  confirmLabel?: string
  cancelLabel?: string
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={(o) => !busy && onOpenChange(o)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>{cancelLabel}</AlertDialogCancel>
          <AlertDialogAction
            disabled={busy}
            onClick={(e) => {
              // Giữ dialog mở tới khi xong — caller tự đóng.
              e.preventDefault()
              onConfirm()
            }}
          >
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
