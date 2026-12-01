import { useMemo } from 'react'
import { z } from 'zod'
import { useForm } from 'react-hook-form'
import { ChevronDownIcon } from '@radix-ui/react-icons'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { fonts } from '@/config/fonts'
import { cn } from '@/lib/utils'
import { useFont } from '@/context/font-provider'
import { useTheme } from '@/context/theme-provider'
import { buttonVariants } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { SettingsEditActions } from '../components/settings-edit-actions'
import { SettingsPage } from '../components/settings-page'
import { SettingsRow, SettingsRows } from '../components/settings-row'
import { useSettingsEdit } from '../components/use-settings-edit'

const appearanceFormSchema = z.object({
  // 'system' = chưa từng chọn: không ô nào được đánh dấu, đổi riêng phông chữ vẫn lưu được.
  theme: z.enum(['light', 'dark', 'system']),
  font: z.enum(fonts),
})

type AppearanceFormValues = z.infer<typeof appearanceFormSchema>

const FORM_ID = 'settings-appearance-form'

export function AppearanceForm() {
  const { font, setFont } = useFont()
  const { theme, setTheme } = useTheme()
  // Lưu trong cookie của trình duyệt.
  const saved = useMemo<AppearanceFormValues>(() => ({ theme, font }), [theme, font])

  const form = useForm<AppearanceFormValues>({
    resolver: zodResolver(appearanceFormSchema),
    defaultValues: saved,
  })
  const edit = useSettingsEdit(form, saved)

  function onSubmit(data: AppearanceFormValues) {
    if (!edit.editing) return
    if (data.font !== font) setFont(data.font)
    if (data.theme !== theme) setTheme(data.theme)
    edit.finishEdit(data)
    toast.success('Đã lưu giao diện')
  }

  return (
    <SettingsPage
      page='appearance'
      title='Giao diện'
      desc='Tuỳ chỉnh phông chữ và giao diện sáng hoặc tối.'
      actions={<SettingsEditActions edit={edit} formId={FORM_ID} />}
    >
      <Form {...form}>
        <form id={FORM_ID} onSubmit={form.handleSubmit(onSubmit)}>
          <SettingsRows>
            <SettingsRow data-tour='settings-appearance-font' title='Phông chữ' desc='Dùng trong trang quản lý.'>
              <FormField
                control={form.control}
                name='font'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='sr-only'>Phông chữ</FormLabel>
                    <div className='relative w-max'>
                      <FormControl>
                        <select
                          className={cn(
                            buttonVariants({ variant: 'outline' }),
                            'w-50 appearance-none font-normal capitalize',
                            'dark:bg-background dark:hover:bg-background'
                          )}
                          disabled={!edit.editing}
                          {...field}
                        >
                          {fonts.map((font) => (
                            <option key={font} value={font}>
                              {font}
                            </option>
                          ))}
                        </select>
                      </FormControl>
                      <ChevronDownIcon className='absolute inset-e-3 top-2.5 h-4 w-4 opacity-50' />
                    </div>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </SettingsRow>
            <SettingsRow data-tour='settings-appearance-theme' title='Chế độ màu' desc='Sáng hoặc tối.'>
              <FormField
                control={form.control}
                name='theme'
                render={({ field }) => (
                  <FormItem className='col-span-full'>
                    <RadioGroup
                      aria-label='Chế độ màu'
                      onValueChange={field.onChange}
                      value={field.value}
                      disabled={!edit.editing}
                      className='grid max-w-md grid-cols-2 gap-8'
                    >
                      <FormItem>
                        <FormLabel className='has-disabled:opacity-60 [&:has([data-state=checked])>div]:border-primary'>
                          <FormControl>
                            <RadioGroupItem value='light' className='sr-only' />
                          </FormControl>
                          <div className='items-center rounded-md border-2 border-muted p-1 hover:border-accent'>
                            <div className='space-y-2 rounded-sm bg-[#ecedef] p-2'>
                              <div className='space-y-2 rounded-md bg-white p-2 shadow-xs'>
                                <div className='h-2 w-20 rounded-lg bg-[#ecedef]' />
                                <div className='h-2 w-25 rounded-lg bg-[#ecedef]' />
                              </div>
                              <div className='flex items-center space-x-2 rounded-md bg-white p-2 shadow-xs'>
                                <div className='h-4 w-4 rounded-full bg-[#ecedef]' />
                                <div className='h-2 w-25 rounded-lg bg-[#ecedef]' />
                              </div>
                              <div className='flex items-center space-x-2 rounded-md bg-white p-2 shadow-xs'>
                                <div className='h-4 w-4 rounded-full bg-[#ecedef]' />
                                <div className='h-2 w-25 rounded-lg bg-[#ecedef]' />
                              </div>
                            </div>
                          </div>
                          <span className='block w-full p-2 text-center font-normal'>
                            Sáng
                          </span>
                        </FormLabel>
                      </FormItem>
                      <FormItem>
                        <FormLabel className='has-disabled:opacity-60 [&:has([data-state=checked])>div]:border-primary'>
                          <FormControl>
                            <RadioGroupItem value='dark' className='sr-only' />
                          </FormControl>
                          <div className='items-center rounded-md border-2 border-muted bg-popover p-1 hover:bg-accent hover:text-accent-foreground'>
                            <div className='space-y-2 rounded-sm bg-slate-950 p-2'>
                              <div className='space-y-2 rounded-md bg-slate-800 p-2 shadow-xs'>
                                <div className='h-2 w-20 rounded-lg bg-slate-400' />
                                <div className='h-2 w-25 rounded-lg bg-slate-400' />
                              </div>
                              <div className='flex items-center space-x-2 rounded-md bg-slate-800 p-2 shadow-xs'>
                                <div className='h-4 w-4 rounded-full bg-slate-400' />
                                <div className='h-2 w-25 rounded-lg bg-slate-400' />
                              </div>
                              <div className='flex items-center space-x-2 rounded-md bg-slate-800 p-2 shadow-xs'>
                                <div className='h-4 w-4 rounded-full bg-slate-400' />
                                <div className='h-2 w-25 rounded-lg bg-slate-400' />
                              </div>
                            </div>
                          </div>
                          <span className='block w-full p-2 text-center font-normal'>
                            Tối
                          </span>
                        </FormLabel>
                      </FormItem>
                    </RadioGroup>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </SettingsRow>
          </SettingsRows>
        </form>
      </Form>
    </SettingsPage>
  )
}
