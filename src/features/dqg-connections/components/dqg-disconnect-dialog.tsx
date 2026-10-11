import { useState } from 'react'
import { toast } from 'sonner'
import type { DqgBranchConnection } from '@/api/contract'
import { useDisconnectDqgBranch } from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

type Props = { row?: DqgBranchConnection; onOpenChange: (open: boolean) => void }

/** Huỷ kết nối: giao dịch sau đó KHÔNG liên thông và KHÔNG gửi bổ sung được → bắt gõ tên chi nhánh. */
export function DqgDisconnectDialog({ row, onOpenChange }: Props) {
  const disconnect = useDisconnectDqgBranch()
  const [typed, setTyped] = useState('')
  if (!row) return null

  const close = () => {
    setTyped('')
    onOpenChange(false)
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && close()}
      destructive
      title={`Huỷ kết nối CSDL Dược · ${row.branchName}?`}
      confirmText='Huỷ kết nối'
      isLoading={disconnect.isPending}
      disabled={typed.trim() !== row.branchName}
      handleConfirm={() =>
        disconnect.mutate(row.branchId, {
          onSuccess: () => {
            toast.success('Đã huỷ kết nối')
            close()
          },
          onError: (e) => toast.error(getApiError(e)?.message ?? 'Không huỷ được kết nối'),
        })
      }
      desc={
        <div className='space-y-2 text-sm'>
          <p>
            Giao dịch phát sinh sau khi huỷ sẽ <strong>không được liên thông</strong> và{' '}
            <strong>không gửi bổ sung được</strong> khi kết nối lại.
          </p>
          {row.connectionType === 'chain' && (
            <p>Nếu đây là chi nhánh chuỗi cuối cùng, tài khoản cơ sở chính cũng bị gỡ.</p>
          )}
        </div>
      }
    >
      <div className='space-y-2'>
        <Label htmlFor='dqg-disconnect-confirm'>Gõ đúng tên chi nhánh để xác nhận</Label>
        <Input
          id='dqg-disconnect-confirm'
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
          placeholder={row.branchName}
        />
      </div>
    </ConfirmDialog>
  )
}
