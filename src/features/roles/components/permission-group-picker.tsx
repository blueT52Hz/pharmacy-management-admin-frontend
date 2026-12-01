import {
  GRANTABLE_PERMISSIONS, PERMISSION_MODULES, permissionModuleOf, type PermissionCode,
} from '@/api/contract'
import { Checkbox } from '@/components/ui/checkbox'
import { Label } from '@/components/ui/label'
import { ScrollArea } from '@/components/ui/scroll-area'

type Props = {
  value: PermissionCode[]
  onChange: (next: PermissionCode[]) => void
  /** Quyền người thao tác không có → không được tick/bỏ tick (chống leo thang). */
  disabledCodes?: Set<PermissionCode>
  readOnly?: boolean
}

const GROUPS = PERMISSION_MODULES.map((m) => ({
  ...m,
  items: GRANTABLE_PERMISSIONS.filter((p) => permissionModuleOf(p.code) === m.key),
}))

const ALL_CODES: PermissionCode[] = GRANTABLE_PERMISSIONS.map((p) => p.code)

/**
 * Chọn quyền theo nhóm module (theo giao diện bản mẫu recruiting-v3):
 * checkbox cha 3 trạng thái chọn/bỏ cả nhóm, bên dưới là từng quyền với nhãn
 * tiếng Việt và mã quyền mờ để đối chiếu với backend.
 */
export function PermissionGroupPicker({ value, onChange, disabledCodes, readOnly }: Props) {
  const selected = new Set(value)
  const isLocked = (code: PermissionCode) => !!readOnly || !!disabledCodes?.has(code)

  const toggle = (codes: PermissionCode[], on: boolean) => {
    const next = new Set(selected)
    for (const c of codes) {
      if (isLocked(c)) continue
      if (on) next.add(c)
      else next.delete(c)
    }
    // Giữ thứ tự danh mục cho payload ổn định.
    onChange(ALL_CODES.filter((c) => next.has(c)))
  }

  return (
    <ScrollArea className='h-[360px] rounded-md border p-3'>
      <div className='grid grid-cols-1 gap-4 sm:grid-cols-2'>
        {GROUPS.map((group) => {
          const codes: PermissionCode[] = group.items.map((p) => p.code)
          const picked = codes.filter((c) => selected.has(c)).length
          const parentState =
            picked === 0 ? false : picked === codes.length ? true : 'indeterminate'
          return (
            <div key={group.key} className='space-y-2'>
              <div className='flex items-center gap-2'>
                <Checkbox
                  id={`perm-group-${group.key}`}
                  checked={parentState}
                  disabled={codes.every(isLocked)}
                  onCheckedChange={() => toggle(codes, parentState !== true)}
                  className='data-[state=indeterminate]:border-primary data-[state=indeterminate]:bg-primary/40'
                />
                <Label htmlFor={`perm-group-${group.key}`} className='font-semibold'>
                  {group.label}
                </Label>
                <span className='ms-auto text-xs text-muted-foreground tabular-nums'>
                  {picked}/{codes.length}
                </span>
              </div>
              <div className='space-y-1.5 ps-6'>
                {group.items.map((p) => (
                  <div key={p.code} className='flex items-start gap-2'>
                    <Checkbox
                      id={`perm-${p.code}`}
                      checked={selected.has(p.code)}
                      disabled={isLocked(p.code)}
                      onCheckedChange={(v) => toggle([p.code], v === true)}
                      className='mt-0.5'
                    />
                    <Label
                      htmlFor={`perm-${p.code}`}
                      className='flex flex-col items-start gap-0 font-normal'
                    >
                      <span>{p.label}</span>
                      <code className='text-xs text-muted-foreground'>{p.code}</code>
                    </Label>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </ScrollArea>
  )
}
