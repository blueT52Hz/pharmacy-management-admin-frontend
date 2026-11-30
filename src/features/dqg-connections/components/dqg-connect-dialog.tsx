import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import {
  connectDqgBranchSchema,
  DQG_CONNECTION_TYPE_LABELS,
  type ConnectDqgBranchInput,
  type DqgBranchConnection,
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
import { DqgChainAccountDialog } from './dqg-chain-account-dialog'
import { DqgBranchLicenseFields, DqgCredentialFields } from './dqg-connect-form-fields'

const REGISTER_URL = 'https://csdlduoc.com.vn/'

type Props = {
  row: DqgBranchConnection
  chainAccount?: DqgChainAccount
  /** Có quyền đổi tài khoản cơ sở chính (dqg:connect + phạm vi mọi chi nhánh) → hiện nút Thay đổi. */
  canChangeChainAccount?: boolean
  onOpenChange: (open: boolean) => void
  onConnected: (result: DqgConnectResult) => void
}

/**
 * Kết nối mới hoặc sửa thiết lập. Hệ thống chỉ làm kiểu chuỗi nên không cho chọn
 * loại kết nối (dữ liệu bán lẻ cũ có cảnh báo). Lỗi server (sai mật khẩu, 429...) hiện TRONG dialog, không đóng.
 */
export function DqgConnectDialog({
  row,
  chainAccount,
  canChangeChainAccount,
  onOpenChange,
  onConnected,
}: Props) {
  const isNew = row.status === 'not_connected'
  const openingLotCount = row.openingLotCount ?? 0
  const hasOpeningStock = openingLotCount > 0
  const connect = useConnectDqgBranch()
  const [serverError, setServerError] = useState<string>()
  const [changingChain, setChangingChain] = useState(false)
  // Hộp xác nhận tồn đầu: chỉ khi kết nối mới và chọn đẩy tồn đầu kỳ.
  const [pendingInput, setPendingInput] = useState<ConnectDqgBranchInput>()

  // username/password bắt buộc hay không phụ thuộc trạng thái server → refine riêng ở form.
  const schema = useMemo(
    () =>
      connectDqgBranchSchema.superRefine((v, ctx) => {
        const needCreds =
          v.connectionType === 'chain'
            ? !chainAccount
            : isNew || row.connectionType !== v.connectionType
        if (needCreds && !v.username) {
          ctx.addIssue({ code: 'custom', path: ['username'], message: 'Nhập tên đăng nhập (mã số thuế)' })
        }
        if (needCreds && !v.password) {
          ctx.addIssue({ code: 'custom', path: ['password'], message: 'Nhập mật khẩu' })
        }
      }),
    [chainAccount, isNew, row.connectionType]
  )

  const form = useForm<ConnectDqgBranchInput>({
    resolver: zodResolver(schema),
    defaultValues: {
      connectionType: 'chain',
      username: '',
      password: '',
      storeId: row.storeId ?? '',
      practiceLicenseCode: row.practiceLicenseCode ?? '',
      pushOpeningBalance: true,
    },
  })
  const type = form.watch('connectionType')
  const usesChainAccount = type === 'chain' && !!chainAccount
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
        onError: (e) =>
          setServerError(getApiError(e)?.message ?? 'Không kết nối được, vui lòng thử lại'),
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
                  Chi nhánh này đang dùng kiểu Bán lẻ (cũ). Bấm Lưu sẽ chuyển sang dùng tài khoản cơ sở chính của chuỗi.
                </AlertDescription>
              </Alert>
            )}

            {usesChainAccount ? (
              <div className='bg-muted flex items-center justify-between gap-2 rounded-md p-3 text-sm'>
                <span>
                  Dùng tài khoản cơ sở chính:{' '}
                  <span className='font-mono'>{chainAccount.usernameMasked}</span>
                </span>
                {canChangeChainAccount && (
                  <Button type='button' size='sm' variant='outline' onClick={() => setChangingChain(true)}>
                    Thay đổi
                  </Button>
                )}
              </div>
            ) : (
              <>
                <DqgCredentialFields form={form} isEdit={!isNew && row.connectionType === type} />
                {/* Chỉ gợi ý đăng ký khi phải nhập tài khoản; dùng tài khoản chuỗi có sẵn thì không cần. */}
                <p className='text-sm'>
                  Bạn chưa có tài khoản?{' '}
                  <a
                    href={REGISTER_URL}
                    target='_blank'
                    rel='noreferrer'
                    className='text-primary font-medium underline underline-offset-4'
                  >
                    Đăng ký
                  </a>
                </p>
              </>
            )}

            <DqgBranchLicenseFields form={form} showStoreId={type === 'chain'} />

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
                <AlertDescription>{serverError}</AlertDescription>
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
      {chainAccount && canChangeChainAccount && (
        <DqgChainAccountDialog
          open={changingChain}
          onOpenChange={setChangingChain}
          account={chainAccount}
        />
      )}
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
