import { useEffect, useRef } from 'react'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import { useDqgNationalDrugs } from '@/api/hooks/use-dqg'
import { useDrugsContext } from './components/drugs-provider'
import type { ProductsSearch } from './products-search'

const route = getRouteApi('/_authenticated/products/')

/**
 * Màn tra cứu DQG điều hướng sang /products?addNational=<id>. Hook này (dùng bên trong
 * DrugsProvider) tìm bản ghi DQG, mở drawer tạo thuốc điền sẵn từ bản ghi đó, rồi xoá
 * tham số khỏi URL. Mỗi giá trị chỉ xử lý một lần.
 */
export function useAddNationalFromSearch() {
  const { addNational } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setCreateType, setPrefill, setPrefillNational } = useDrugsContext()
  const handled = useRef<string | null>(null)
  const { data, isSuccess, isError } = useDqgNationalDrugs(addNational ?? '', Boolean(addNational))

  useEffect(() => {
    if (!addNational || handled.current === addNational) return
    if (!isSuccess && !isError) return
    handled.current = addNational
    const clearParam = () =>
      navigate({ search: (prev: ProductsSearch) => ({ ...prev, addNational: undefined }), replace: true })
    const found = isSuccess ? data.find((n) => n.nationalDrugId === addNational) : undefined
    if (!found) {
      // Không tìm thấy (hoặc lỗi mạng): báo và xoá tham số để URL không treo.
      toast.error('Không tìm thấy thuốc trong danh mục quốc gia')
      clearParam()
      return
    }
    setCreateType('drug')
    setPrefill(null)
    setPrefillNational(found)
    // setOpen là toggle; tới đây drawer đang đóng (mới vào trang) nên sẽ mở.
    setOpen('create')
    clearParam()
  }, [addNational, data, isSuccess, isError, navigate, setOpen, setCreateType, setPrefill, setPrefillNational])
}
