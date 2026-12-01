import { useState } from 'react'
import { Link } from '@tanstack/react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  connectDqgBranchSchema,
  DQG_CONNECTION_TYPE_LABELS,
  type ConnectDqgBranchInput,
  type DqgBranchConnection,
  DQG_ERROR_CHAIN_ACCOUNT_MISSING,
  type DqgChainAccount,
  type DqgConnectResult,
} from '@/api/contract'
import { useConnectDqgBranch } from '@/api/hooks/use-dqg-connections'
import { getApiError } from '@/lib/get-api-error'
import { ConfirmDialog } from '@/components/confirm-dialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Form, FormControl, FormField, FormItem, FormLabel } from '@/components/ui/form'
import { DqgBranchLicenseFields } from './dqg-connect-form-fields'

type Props = {
  row: DqgBranchConnection
  chainAccount?: DqgChainAccount
  onOpenChange: (open: boolean) => void
  onConnected: (result: DqgConnectResult) => void
}

/**
 * Kết nối mới hoặc sửa thiết lập: chỉ nhập số GCN + mã chi nhánh trên CSDL Dược; tài khoản đăng nhập là
 * của chuỗi (nhập ở Cài đặt). Lỗi server hiện TRONG dialog, không đóng.
 */
export function DqgConnectDialog({
  row,
  chainAccount,
  onOpenChange,
  onConnected,
}: Props) {
  const isNew = row.status === 'not_connected'
  const openingLotCount = row.openingLotCount ?? 0
  const hasOpeningStock = openingLotCount > 0
  const connect = useConnectDqgBranch()
  const [serverError, setServerError] = useState<{ message: string; missingAccount: boolean }>()
  // Hộp xác nhận tồn đầu: chỉ khi kết nối mới và chọn đẩy tồn đầu kỳ.
  const [pendingInput, setPendingInput] = useState<ConnectDqgBranchInput>()

  const form = useForm<ConnectDqgBranchInput>({
    resolver: zodResolver(connectDqgBranchSchema),
    defaultValues: {
      connectionType: 'chain',
      storeId: row.storeId ?? '',
      practiceLicenseCode: row.practiceLicenseCode ?? '',
      pushOpeningBalance: true,
    },
  })
  const pushOpening = form.watch('pushOpeningBalance')

  const onSubmit = (input: ConnectDqgBranchInput) => {
    // Kho trống: không có gì để gửi, luôn gửi pushOpeningBalance = false.
    if (isNew && !hasOpeningStock) doConnect({ ...input, pushOpeningBalance: false })
    else if (isNew && input.pushOpeningBalance) setPendingInput(input)
    else doConnect(input)
  }

  const doConnect = (input: ConnectDqgBranchInput) => {
    setServerError(undefined)
    setPendingInput(undefined)
    connect.mutate(
      { branchId: row.branchId, input },
      {
        onSuccess: (result) => {
          if (isNew) return onConnected(result)
          toast.success('Đã lưu thiết lập kết nối')
          onOpenChange(false)
        },
        onError: (e) => {
          const err = getApiError(e)
          setServerError({
            message: err?.message ?? 'Không kết nối được, vui lòng thử lại',
            missingAccount: err?.code === DQG_ERROR_CHAIN_ACCOUNT_MISSING,
          })
        },
      }
    )
  }

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className='sm:max-w-lg'>
        <DialogHeader className='text-start'>
          <DialogTitle>{isNew ? 'Kết nối CSDL Dược' : 'Sửa thiết lập kết nối'}</DialogTitle>
          <DialogDescription>Chi nhánh: {row.branchName}</DialogDescription>
        </DialogHeader>
        <Form {...form}>
          <form id='dqg-connect-form' onSubmit={form.handleSubmit(onSubmit)} className='space-y-4'>
            <p className='text-sm'>
              Loại kết nối: <span className='font-medium'>{DQG_CONNECTION_TYPE_LABELS.chain}</span>
            </p>
            {row.connectionType === 'retail' && (
              <Alert className='border-amber-500/60 bg-amber-500/10'>
                <AlertDescription>
                  Chi nhánh này đang dùng kiểu Bán lẻ (cũ). Bấm Lưu sẽ chuyển sang dùng tài khoản của chuỗi.
                </AlertDescription>
              </Alert>
            )}

            {chainAccount && (
              <p className='text-muted-foreground text-sm'>
                Dùng tài khoản chuỗi <span className='font-mono'>{chainAccount.username ?? chainAccount.usernameMasked}</span> (đổi ở Cài đặt).
              </p>
            )}

            <DqgBranchLicenseFields form={form} />

            {isNew && !hasOpeningStock && (
              <p className='bg-muted rounded-md p-3 text-sm'>
                Kho chi nhánh đang trống, không gửi phiếu tồn đầu. Hàng nhập sau sẽ gửi bằng phiếu nhập.
              </p>
            )}
            {isNew && hasOpeningStock && (
              <FormField
                control={form.control}
                name='pushOpeningBalance'
                render={({ field }) => (
                  <FormItem className='flex items-start gap-2 space-y-0'>
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={(v) => field.onChange(v === true)}
                      />
                    </FormControl>
                    <FormLabel className='font-normal'>
                      Tài khoản CSDL Dược chưa có tồn đầu kỳ — đẩy tồn kho hiện tại lên làm
                      tồn đầu kỳ
                    </FormLabel>
                  </FormItem>
                )}
              />
            )}
            {isNew && hasOpeningStock && !pushOpening && (
              <Alert className='border-amber-500/60 bg-amber-500/10'>
                <AlertDescription>
                  Bạn cần tự kiểm kho / bù trừ để cân bằng dữ liệu tồn giữa hai bên.
                </AlertDescription>
              </Alert>
            )}

            {serverError && (
              <Alert variant='destructive'>
                <AlertDescription>
                  {serverError.message}
                  {serverError.missingAccount && (
                    <>
                      {' '}
                      <Link to='/settings/dqg' className='font-medium underline underline-offset-4'>
                        Mở Cài đặt
                      </Link>
                    </>
                  )}
                </AlertDescription>
              </Alert>
            )}
          </form>
        </Form>
        <DialogFooter className='gap-2'>
          <Button variant='outline' onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button form='dqg-connect-form' type='submit' disabled={connect.isPending}>
            {connect.isPending ? 'Đang kết nối...' : isNew ? 'Kết nối' : 'Lưu'}
          </Button>
        </DialogFooter>
      </DialogContent>
      <ConfirmDialog
        open={!!pendingInput}
        onOpenChange={(o) => !o && !connect.isPending && setPendingInput(undefined)}
        title='Xác nhận đẩy tồn đầu kỳ'
        desc={
          <span className='space-y-2'>
            <span className='block'>
              Sẽ gửi phiếu nhập tồn đầu gồm {openingLotCount} lô hiện có. Mỗi cơ sở chỉ khai tồn đầu 1 lần. Các phiếu khác của chi nhánh chờ phiếu tồn đầu hoàn tất mới được gửi.
            </span>
            <span className='block'>
              CSDL Dược không có API xoá: chỉ xác nhận nếu tài khoản này chưa có tồn đầu kỳ, nếu không tồn sẽ bị nhân
              đôi. Kết nối lại chi nhánh đã từng gửi tồn đầu sẽ không gửi lần hai.
            </span>
          </span>
        }
        confirmText='Xác nhận và kết nối'
        isLoading={connect.isPending}
        handleConfirm={() => pendingInput && doConnect(pendingInput)}
      />
    </Dialog>
  )
}
