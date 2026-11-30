import { useState, type ComponentProps } from 'react'
import { Loader2, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { useCurrentDrugSyncRun } from '@/api/hooks/use-drug-sync'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import { DrugSyncProgressView } from './drug-sync-progress-dialog'
import { DrugSyncStartForm, type SyncTarget } from './drug-sync-start-dialog'

interface DrugSyncLauncherProps {
  target: SyncTarget
  label?: string
  variant?: ComponentProps<typeof Button>['variant']
  size?: ComponentProps<typeof Button>['size']
  className?: string
  'data-tour'?: string
}

/**
 * Nút đồng bộ dùng chung (Danh sách thuốc, Đơn vị CSDL Dược, Ghép mã thuốc). Bấm nút: nếu đang có đợt mở
 * (chạy/tạm dừng) thì mở ngay modal tiến trình; không có thì mở form bắt đầu, và chuyển sang tiến trình trong cùng dialog.
 */
export function DrugSyncLauncher({
  target,
  label,
  variant = 'outline',
  size = 'sm',
  className,
  'data-tour': dataTour,
}: DrugSyncLauncherProps) {
  const canSync = useCan('drug:sync')
  const current = useCurrentDrugSyncRun(canSync)
  const [open, setOpen] = useState(false)
  const [checking, setChecking] = useState(false)
  const [activeRunId, setActiveRunId] = useState<string | null>(null)

  if (!canSync) return null

  const defaultLabel = target === 'UNITS' ? 'Đồng bộ đơn vị' : 'Đồng bộ CSDL Dược'

  const handleClick = async () => {
    setChecking(true)
    try {
      const res = await current.refetch()
      setActiveRunId(res.data?.id ?? null)
      setOpen(true)
    } finally {
      setChecking(false)
    }
  }

  const handleAlreadyRunning = async () => {
    const res = await current.refetch()
    if (res.data?.id) setActiveRunId(res.data.id)
    else toast.info('Đợt đồng bộ trước vừa kết thúc, bấm Bắt đầu lại')
  }

  return (
    <>
      <Button
        data-tour={dataTour}
        variant={variant}
        size={size}
        className={className}
        onClick={() => void handleClick()}
        disabled={checking}
      >
        {checking ? <Loader2 className='size-4 animate-spin' /> : <RefreshCw className='size-4' />}
        {label ?? defaultLabel}
      </Button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) setActiveRunId(null)
        }}
      >
        <DialogContent className='max-h-[90vh] overflow-y-auto sm:max-w-xl'>
          {activeRunId ? (
            <DrugSyncProgressView
              runId={activeRunId}
              requestedTarget={target}
              onClose={() => {
                setOpen(false)
                setActiveRunId(null)
              }}
            />
          ) : (
            <DrugSyncStartForm
              target={target}
              onStarted={(runId) => setActiveRunId(runId)}
              onAlreadyRunning={() => void handleAlreadyRunning()}
              onCancel={() => setOpen(false)}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
