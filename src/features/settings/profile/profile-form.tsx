import { z } from 'zod'
import { useFieldArray, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from '@tanstack/react-router'
import { showSubmittedData } from '@/lib/show-submitted-data'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'

const profileFormSchema = z.object({
  username: z
    .string('Vui lòng nhập tên đăng nhập.')
    .min(2, 'Tên đăng nhập phải có ít nhất 2 ký tự.')
    .max(30, 'Tên đăng nhập không được dài quá 30 ký tự.'),
  email: z.email({
    error: (iss) =>
      iss.input === undefined
        ? 'Vui lòng chọn email hiển thị.'
        : undefined,
  }),
  bio: z
    .string()
    .max(160, 'Giới thiệu không được dài quá 160 ký tự.')
    .min(4, 'Giới thiệu phải có ít nhất 4 ký tự.'),
  urls: z
    .array(
      z.object({
        value: z.url('Vui lòng nhập URL hợp lệ.'),
      })
    )
    .optional(),
})

type ProfileFormValues = z.infer<typeof profileFormSchema>

// This can come from your database or API.
const defaultValues: Partial<ProfileFormValues> = {
  bio: 'Dược sĩ tại nhà thuốc.',
  urls: [
    { value: 'https://shadcn.com' },
    { value: 'http://twitter.com/shadcn' },
  ],
}

export function ProfileForm() {
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues,
    mode: 'onChange',
  })

  const { fields, append } = useFieldArray({
    name: 'urls',
    control: form.control,
  })

  return (
    <Form {...form}>
      <form
        onSubmit={form.handleSubmit((data) => showSubmittedData(data))}
        className='space-y-8'
      >
        <FormField
          control={form.control}
          name='username'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Tên đăng nhập</FormLabel>
              <FormControl>
                <Input placeholder='shadcn' {...field} />
              </FormControl>
              <FormDescription>
                Đây là tên hiển thị công khai của bạn. Có thể là tên thật hoặc
                biệt danh. Chỉ được đổi 30 ngày một lần.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='email'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Email</FormLabel>
              <Select onValueChange={field.onChange} defaultValue={field.value}>
                <FormControl>
                  <SelectTrigger>
                    <SelectValue placeholder='Chọn email đã xác minh để hiển thị' />
                  </SelectTrigger>
                </FormControl>
                <SelectContent>
                  <SelectItem value='m@example.com'>m@example.com</SelectItem>
                  <SelectItem value='m@google.com'>m@google.com</SelectItem>
                  <SelectItem value='m@support.com'>m@support.com</SelectItem>
                </SelectContent>
              </Select>
              <FormDescription>
                Bạn có thể quản lý các email đã xác minh trong{' '}
                <Link to='/'>cài đặt email</Link>.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name='bio'
          render={({ field }) => (
            <FormItem>
              <FormLabel>Giới thiệu</FormLabel>
              <FormControl>
                <Textarea
                  placeholder='Hãy giới thiệu đôi chút về bạn'
                  className='resize-none'
                  {...field}
                />
              </FormControl>
              <FormDescription>
                Bạn có thể <span>@nhắc</span> người dùng hoặc tổ chức khác để
                liên kết tới họ.
              </FormDescription>
              <FormMessage />
            </FormItem>
          )}
        />
        <div>
          {fields.map((field, index) => (
            <FormField
              control={form.control}
              key={field.id}
              name={`urls.${index}.value`}
              render={({ field }) => (
                <FormItem>
                  <FormLabel className={cn(index !== 0 && 'sr-only')}>
                    Đường dẫn
                  </FormLabel>
                  <FormDescription className={cn(index !== 0 && 'sr-only')}>
                    Thêm liên kết tới website, blog hoặc trang mạng xã hội của bạn.
                  </FormDescription>
                  <FormControl className={cn(index !== 0 && 'mt-1.5')}>
                    <Input {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
          <Button
            type='button'
            variant='outline'
            size='sm'
            className='mt-2'
            onClick={() => append({ value: '' })}
          >
            Thêm đường dẫn
          </Button>
        </div>
        <Button type='submit'>Cập nhật hồ sơ</Button>
      </form>
    </Form>
  )
}
