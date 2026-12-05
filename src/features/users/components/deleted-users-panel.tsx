import { useState } from 'react'
import { toast } from 'sonner'
import type { User } from '@/api/contract'
import { useRoles } from '@/api/hooks/use-roles'
import { useDeletedUsersPage, useRestoreUser } from '@/api/hooks/use-users'
import { formatDateTime } from '@/lib/format-display'
import { getApiError } from '@/lib/get-api-error'
import { canManageUser, myRoleLevel } from '@/lib/rbac-guards'
import { useSession } from '@/hooks/use-can'
import { useDebouncedValue } from '@/hooks/use-debounced-value'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

const PAGE_SIZE = 10

/** Lỗi BE khi khôi phục (A9) → câu dễ hiểu; 1601 hiện nguyên message BE (nêu trường trùng). */
const RESTORE_ERROR: Record<string, string> = {
  USER_NOT_FOUND:
    'Không tìm thấy người dùng hoặc người dùng ngoài phạm vi chi nhánh của bạn',
  INVALID_DOCUMENT_STATE: 'Người dùng này chưa bị xoá',
  INVALID_REFERENCE:
    'Vai trò hoặc chi nhánh của người này đã bị xoá - không khôi phục được',
  SUPER_ADMIN_PROTECTED: 'Không khôi phục được Quản trị tối cao',
  SELF_OPERATION_FORBIDDEN: 'Không tự khôi phục chính mình',
  ROLE_LEVEL_FORBIDDEN: 'Chỉ khôi phục được người có vai trò thấp hơn bạn',
}

/**
 * Tab "Đã xoá" của màn Người dùng (BE 19/11, A9): xoá mềm đã nhả SĐT / email / username nên danh sách chỉ tìm theo
 * tên. Khôi phục → tài khoản ngừng hoạt động, SĐT / email nhập lại (không bắt buộc).
 */
export function DeletedUsersPanel() {
  const session = useSession()
  const { data: roles = [] } = useRoles()
  const [input, setInput] = useState('')
  const search = useDebouncedValue(input.trim(), 300)
  const [page, setPage] = useState(1)
  const [restoring, setRestoring] = useState<User | null>(null)
  const { data, isLoading } = useDeletedUsersPage({
    page,
    limit: PAGE_SIZE,
    search: search || undefined,
  })
  const level = session ? myRoleLevel(session, roles) : 0
  const totalPages = data?.totalPages ?? 0

  return (
    <div className='space-y-3'>
      <Input
        className='h-8 max-w-xs'
        placeholder='Tìm theo họ tên'
        value={input}
        onChange={(e) => {
          setInput(e.target.value)
          setPage(1)
        }}
      />
      <div className='overflow-x-auto rounded-md border'>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Họ và tên</TableHead>
              <TableHead>Vai trò</TableHead>
              <TableHead>Chi nhánh</TableHead>
              <TableHead>Xoá lúc</TableHead>
              <TableHead className='w-28' />
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell colSpan={5}>
                  <Skeleton className='h-16 w-full' />
                </TableCell>
              </TableRow>
            ) : !data || data.hits.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={5}
                  className='h-24 text-center text-muted-foreground'
                >
                  {search
                    ? 'Không tìm thấy nhân viên đã xoá nào khớp tên'
                    : 'Chưa có nhân viên nào bị xoá'}
                </TableCell>
              </TableRow>
            ) : (
              data.hits.map((u) => (
                <TableRow key={u.id}>
                  <TableCell>
                    <div className='font-medium'>{u.fullName}</div>
                    {u.username && (
                      <div className='text-xs text-muted-foreground'>
                        @{u.username}
                      </div>
                    )}
                  </TableCell>
                  <TableCell>
                    <Badge variant='secondary'>{u.roleName}</Badge>
                  </TableCell>
                  <TableCell>{u.branchName ?? '-'}</TableCell>
                  <TableCell>
                    {u.updatedAt ? formatDateTime(u.updatedAt) : '-'}
                  </TableCell>
                  <TableCell className='text-end'>
                    {session &&
                      canManageUser(session, u, level) &&
                      u.roleCode !== 'SUPER_ADMIN' && (
                        <Button
                          size='sm'
                          variant='outline'
                          onClick={() => setRestoring(u)}
                        >
                          Khôi phục
                        </Button>
                      )}
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {totalPages > 1 && (
        <div className='flex items-center justify-end gap-2 text-sm'>
          <Button
            size='sm'
            variant='outline'
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Trước
          </Button>
          <span className='text-muted-foreground whitespace-nowrap'>
            Trang {page} / {totalPages}
          </span>
          <Button
            size='sm'
            variant='outline'
            disabled={page >= totalPages}
            onClick={() => setPage(page + 1)}
          >
            Sau
          </Button>
        </div>
      )}
      {restoring && (
        <RestoreUserDialog
          key={restoring.id}
          user={restoring}
          onClose={() => setRestoring(null)}
        />
      )}
    </div>
  )
}

function RestoreUserDialog({
  user,
  onClose,
}: {
  user: User
  onClose: () => void
}) {
  const restore = useRestoreUser()
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    try {
      await restore.mutateAsync({
        id: user.id,
        phoneNumber: phone.trim() || undefined,
        email: email.trim() || undefined,
      })
      toast.success(`Đã khôi phục ${user.fullName}`, {
        description:
          'Tài khoản đang ngừng hoạt động - mở khoá ở danh sách Người dùng, cần thì Đặt lại mật khẩu.',
      })
      onClose()
    } catch (err) {
      const api = getApiError(err)
      // 1601 (trùng username / SĐT / email) và lỗi định dạng: hiện ngay trong hộp thoại để nhập lại.
      setError(
        (api && RESTORE_ERROR[api.code]) ??
          api?.message ??
          'Không khôi phục được'
      )
    }
  }

  return (
    <Dialog open onOpenChange={(v) => !v && !restore.isPending && onClose()}>
      <DialogContent className='sm:max-w-md'>
        <form onSubmit={submit} className='space-y-4'>
          <DialogHeader>
            <DialogTitle>Khôi phục {user.fullName}</DialogTitle>
            <DialogDescription>
              Tài khoản về trạng thái <strong>ngừng hoạt động</strong>, giữ tên
              đăng nhập cũ. SĐT và email đã bị xoá khi xoá tài khoản - nhập lại
              nếu cần (không bắt buộc).
            </DialogDescription>
          </DialogHeader>
          <div className='space-y-1.5'>
            <Label htmlFor='restore-phone'>Số điện thoại</Label>
            <Input
              id='restore-phone'
              inputMode='tel'
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </div>
          <div className='space-y-1.5'>
            <Label htmlFor='restore-email'>Email</Label>
            <Input
              id='restore-email'
              type='email'
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          {error && <p className='text-sm text-destructive'>{error}</p>}
          <DialogFooter className='gap-2'>
            <Button
              type='button'
              variant='outline'
              onClick={onClose}
              disabled={restore.isPending}
            >
              Huỷ
            </Button>
            <Button type='submit' disabled={restore.isPending}>
              {restore.isPending ? 'Đang khôi phục…' : 'Khôi phục'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
