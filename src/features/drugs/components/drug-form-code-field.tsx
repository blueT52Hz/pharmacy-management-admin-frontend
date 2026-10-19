import { isProductFromBe } from '@/api/contract/be-missing-fields'
import { TextField, type DrugForm } from './drug-form-inputs'
import { useNextProductCode } from './use-next-product-code'

/** Ở chế độ BE mã hàng bắt buộc (BE không tự sinh) và có gợi ý mã kế tiếp; mock toàn phần để trống = tự sinh. */
function BeCodeField({ form }: { form: DrugForm }) {
  const next = useNextProductCode()
  return <TextField form={form} name='code' label='Mã hàng' required placeholder={`Gợi ý: ${next}`} />
}

export function DrugFormCodeField({ form }: { form: DrugForm }) {
  return isProductFromBe()
    ? <BeCodeField form={form} />
    : <TextField form={form} name='code' label='Mã hàng' placeholder='Tự động' />
}
