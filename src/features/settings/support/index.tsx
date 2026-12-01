import { useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Loader2, Plus, Trash2 } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { toast } from 'sonner'
import {
  MAX_SUPPORT_LABEL,
  MAX_SUPPORT_LINKS,
  type SupportLink,
  useReplaceSupportLinks,
  useSupportLinks,
  validateSupportUrl,
} from '@/api/hooks/use-support-links'
import { getApiError } from '@/lib/get-api-error'
import { useCan } from '@/hooks/use-can'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { SettingsPage } from '../components/settings-page'

type Row = { key: number; label: string; url: string }

const norm = (rows: { label: string; url: string }[]) =>
  JSON.stringify(rows.map((r) => [r.label.trim(), r.url.trim()]))

/** Cài đặt → Hỗ trợ: các kênh liên hệ kỹ thuật viên của trang Góp ý / Báo lỗi (chỉ người có `system-setting:update` sửa). */
export function SettingsSupport() {
  const { data, isLoading, error } = useSupportLinks()
  return (
    <SettingsPageBody>
      {error ? (
        <p className='text-sm text-destructive'>
          {getApiError(error)?.message ?? 'Không tải được kênh hỗ trợ'}
        </p>
      ) : isLoading || !data ? (
        <p className='text-sm text-muted-foreground'>Đang tải...</p>
      ) : (
        <LinksEditor links={data} />
      )}
    </SettingsPageBody>
  )
}

function SettingsPageBody({ children }: { children: React.ReactNode }) {
  const canEdit = useCan('system-setting:update')
  return (
    <SettingsPage
      page='support'
      title='Hỗ trợ'
      desc={`Link liên hệ kỹ thuật viên (Zalo, Facebook…, tối đa ${MAX_SUPPORT_LINKS}). Hệ thống tạo mã QR từ link và hiện ở trang Góp ý / Báo lỗi.`}
      readOnly={!canEdit}
    >
      {children}
    </SettingsPage>
  )
}

function LinksEditor({ links }: { links: SupportLink[] }) {
  const canEdit = useCan('system-setting:update')
  const save = useReplaceSupportLinks()
  const nextKey = useRef(links.length)
  const [rows, setRows] = useState<Row[]>(() =>
    links.map((l, i) => ({ key: i, label: l.label, url: l.url }))
  )
  const [touched, setTouched] = useState(false)

  const update = (key: number, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)))
  const move = (index: number, delta: number) =>
    setRows((rs) => {
      const next = [...rs]
      ;[next[index], next[index + delta]] = [next[index + delta], next[index]]
      return next
    })

  const urlError = (r: Row, index: number) => {
    const bad = validateSupportUrl(r.url)
    if (bad) return bad
    const url = r.url.trim()
    return rows.findIndex((o) => o.url.trim() === url) !== index
      ? 'Link bị trùng'
      : null
  }
  const labelError = (r: Row) => (r.label.trim() ? null : 'Nhập nhãn')
  const hasError = rows.some((r, i) => urlError(r, i) || labelError(r))
  const dirty = norm(rows) !== norm(links)

  const onSave = async () => {
    setTouched(true)
    if (hasError) return
    try {
      await save.mutateAsync(
        rows.map((r) => ({ label: r.label.trim(), url: r.url.trim() }))
      )
      setTouched(false)
      toast.success('Đã lưu kênh hỗ trợ')
    } catch (e) {
      toast.error(getApiError(e)?.message ?? 'Không lưu được kênh hỗ trợ')
    }
  }

  return (
    <Card className='max-w-3xl'>
      <CardHeader>
        <CardTitle>Kênh hỗ trợ</CardTitle>
        <CardDescription>
          Thứ tự bên dưới cũng là thứ tự hiện ở trang Góp ý / Báo lỗi. Đổi link
          thì mã QR đổi theo; cùng một link luôn ra cùng một mã.
        </CardDescription>
      </CardHeader>
      <CardContent className='space-y-4'>
        {rows.length === 0 && (
          <p className='text-sm text-muted-foreground'>Chưa có kênh nào.</p>
        )}
        <ul className='space-y-3'>
          {rows.map((r, i) => {
            const ue = touched || r.url ? urlError(r, i) : null
            const le = touched ? labelError(r) : null
            return (
              <li key={r.key} className='flex items-start gap-2'>
                <div className='flex flex-col'>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    className='size-6'
                    aria-label='Đưa lên'
                    disabled={!canEdit || i === 0}
                    onClick={() => move(i, -1)}
                  >
                    <ArrowUp className='size-4' />
                  </Button>
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    className='size-6'
                    aria-label='Đưa xuống'
                    disabled={!canEdit || i === rows.length - 1}
                    onClick={() => move(i, 1)}
                  >
                    <ArrowDown className='size-4' />
                  </Button>
                </div>
                <div className='grid min-w-0 flex-1 gap-2 sm:grid-cols-[12rem_1fr]'>
                  <div>
                    <Input
                      value={r.label}
                      maxLength={MAX_SUPPORT_LABEL}
                      placeholder='Nhãn (vd: Zalo kỹ thuật viên)'
                      aria-label={`Nhãn kênh ${i + 1}`}
                      disabled={!canEdit}
                      onChange={(e) => update(r.key, { label: e.target.value })}
                    />
                    {le && (
                      <p className='mt-1 text-xs text-destructive'>{le}</p>
                    )}
                  </div>
                  <div>
                    <Input
                      value={r.url}
                      placeholder='https://zalo.me/0123456789'
                      aria-label={`Link kênh ${i + 1}`}
                      disabled={!canEdit}
                      onChange={(e) => update(r.key, { url: e.target.value })}
                    />
                    {ue && (
                      <p className='mt-1 text-xs text-destructive'>{ue}</p>
                    )}
                  </div>
                </div>
                <div className='size-14 shrink-0 rounded-md border bg-white p-1'>
                  {!validateSupportUrl(r.url) && (
                    <QRCodeSVG
                      value={r.url.trim()}
                      size={46}
                      aria-label={`Xem trước QR kênh ${i + 1}`}
                    />
                  )}
                </div>
                {canEdit && (
                  <Button
                    type='button'
                    variant='ghost'
                    size='icon'
                    aria-label={`Xoá kênh ${i + 1}`}
                    onClick={() =>
                      setRows((rs) => rs.filter((x) => x.key !== r.key))
                    }
                  >
                    <Trash2 className='size-4' />
                  </Button>
                )}
              </li>
            )
          })}
        </ul>
        {canEdit && (
          <div className='flex flex-wrap items-center gap-2'>
            <Button
              type='button'
              variant='outline'
              disabled={rows.length >= MAX_SUPPORT_LINKS}
              onClick={() =>
                setRows((rs) => [
                  ...rs,
                  { key: nextKey.current++, label: '', url: '' },
                ])
              }
            >
              <Plus className='size-4' />
              Thêm kênh
            </Button>
            <Button
              type='button'
              disabled={save.isPending || !dirty}
              onClick={() => void onSave()}
            >
              {save.isPending && <Loader2 className='size-4 animate-spin' />}
              Lưu thay đổi
            </Button>
            {rows.length >= MAX_SUPPORT_LINKS && (
              <span className='text-xs text-muted-foreground'>
                Tối đa {MAX_SUPPORT_LINKS} kênh.
              </span>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
