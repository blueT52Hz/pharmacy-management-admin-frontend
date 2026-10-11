import { useState } from 'react'
import { UserRound, X } from 'lucide-react'
import type { PatientContext } from '@/api/contract'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { Switch } from '@/components/ui/switch'

/**
 * CỐ Ý KHÔNG có ô "bệnh nền" và công tắc "đang cho bú", dù contract
 * (`conditions`, `isBreastfeeding`) có hai trường này.
 *
 * Lý do: domain kiểm tương tác (mocks/domain/interaction.ts) chưa có luật nào
 * cho chúng. Một ô nhập không sinh được cảnh báo còn TỆ HƠN không có ô nhập —
 * dược sĩ tin rằng khách đã được kiểm bệnh nền / cho con bú trong khi thực tế
 * không. Chỉ giữ ba thứ ĐÃ có luật thật: tuổi, có thai, dị ứng.
 *
 * Hướng phát triển: bổ sung luật có nguồn tham khảo cho bệnh nền và cho bú,
 * rồi mới mở lại hai ô này.
 */
type Props = {
  patient: PatientContext
  onChange: (patch: Partial<PatientContext>) => void
  onReset: () => void
}

/**
 * Controlled: nơi dùng tự giữ state (POS dùng patient-context-store, trang tra
 * cứu dùng useState cục bộ) nên bối cảnh của hai nơi không lẫn vào nhau.
 */
export function PatientContextPopover({ patient, onChange: setPatient, onReset: reset }: Props) {
  const [allergyText, setAllergyText] = useState('')

  const allergies = patient.allergies ?? []
  const filled =
    (patient.ageYears !== undefined ? 1 : 0) +
    (patient.isPregnant ? 1 : 0) +
    allergies.length

  const addAllergy = () => {
    const value = allergyText.trim()
    if (!value) return
    const exists = allergies.some((a) => a.toLowerCase() === value.toLowerCase())
    if (!exists) setPatient({ allergies: [...allergies, value] })
    setAllergyText('')
  }

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant='outline' size='sm' type='button'>
          <UserRound className='me-1.5 size-4' /> Thông tin bệnh nhân
          {filled > 0 && (
            <Badge variant='secondary' className='ms-1.5 px-1.5'>
              {filled}
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className='w-80 space-y-4' align='start'>
        <div className='space-y-1.5'>
          <Label htmlFor='patient-age'>Tuổi</Label>
          <Input
            id='patient-age'
            type='number'
            min={0}
            max={120}
            inputMode='numeric'
            value={patient.ageYears ?? ''}
            onChange={(e) => {
              const raw = e.target.value
              if (raw === '') return setPatient({ ageYears: undefined })
              const n = Math.floor(Number(raw))
              if (Number.isFinite(n) && n >= 0 && n <= 120) setPatient({ ageYears: n })
            }}
            placeholder='Ví dụ 35'
          />
        </div>

        <div className='flex items-center justify-between'>
          <Label htmlFor='patient-pregnant'>Đang có thai</Label>
          <Switch
            id='patient-pregnant'
            checked={patient.isPregnant ?? false}
            onCheckedChange={(v) => setPatient({ isPregnant: v })}
          />
        </div>

        <div className='space-y-1.5'>
          <Label htmlFor='patient-allergy'>Dị ứng (hoạt chất / tên thuốc)</Label>
          <Input
            id='patient-allergy'
            value={allergyText}
            onChange={(e) => setAllergyText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault()
                addAllergy()
              }
            }}
            onBlur={addAllergy}
            placeholder='Gõ rồi nhấn Enter, ví dụ paracetamol'
          />
          {allergies.length > 0 && (
            <div className='flex flex-wrap gap-1.5 pt-1'>
              {allergies.map((a) => (
                <Badge key={a} variant='secondary' className='gap-1'>
                  {a}
                  <button
                    type='button'
                    aria-label={`Xoá dị ứng ${a}`}
                    onClick={() =>
                      setPatient({ allergies: allergies.filter((x) => x !== a) })
                    }
                  >
                    <X className='size-3' />
                  </button>
                </Badge>
              ))}
            </div>
          )}
        </div>

        <div className='flex items-start justify-between gap-2'>
          <p className='text-muted-foreground text-xs'>
            Thông tin này chỉ dùng để kiểm tra tương tác trong lần bán này và
            không được lưu lại.
          </p>
          {filled > 0 && (
            <Button variant='ghost' size='sm' type='button' onClick={reset}>
              Xoá hết
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  )
}
