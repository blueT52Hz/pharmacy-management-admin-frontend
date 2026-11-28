import { useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getRouteApi } from '@tanstack/react-router'
import { toast } from 'sonner'
import type { DqgNationalDrug } from '@/api/contract'
import { fetchCatalogDrugByCode } from '@/api/hooks/use-catalog-drugs-be'
import { useDqgNationalDrugs } from '@/api/hooks/use-dqg'
import { toNationalDrugRow } from '@/api/hooks/use-national-drugs'
import { isRealDomain } from '@/api/real-domains'
import { useDrugsContext } from './components/drugs-provider'
import type { ProductsSearch } from './products-search'

const route = getRouteApi('/_authenticated/products/')

/**
 * Màn tra cứu DQG điều hướng sang /products?addNational=<id>. Hook này (dùng bên trong
 * DrugsProvider) tìm bản ghi DQG, mở drawer tạo thuốc điền sẵn từ bản ghi đó, rồi xoá
 * tham số khỏi URL. Mỗi giá trị chỉ xử lý một lần. Chế độ BE (`national-drug` thật): tìm
 * trong danh mục CSDL Dược của BE (`GET /drug`), mã DQG là `drugs.code`.
 */
export function useAddNationalFromSearch() {
  const { addNational } = route.useSearch()
  const navigate = route.useNavigate()
  const { setOpen, setCreateType, setPrefill, setPrefillNational, setLeafletDraftId } = useDrugsContext()
  const handled = useRef<string | null>(null)
  const fromBe = isRealDomain('national-drug')
  const mock = useDqgNationalDrugs(addNational ?? '', Boolean(addNational) && !fromBe)
  const be = useQuery<DqgNationalDrug[]>({
    queryKey: ['catalog-drug-code', addNational],
    enabled: Boolean(addNational) && fromBe,
    queryFn: async () => {
      const drug = await fetchCatalogDrugByCode(addNational ?? '')
      return drug ? [toNationalDrugRow(drug)] : []
    },
  })
  const { data, isSuccess, isError } = fromBe ? be : mock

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
    setLeafletDraftId(null)
    setPrefillNational(found)
    // setOpen là toggle; tới đây drawer đang đóng (mới vào trang) nên sẽ mở.
    setOpen('create')
    clearParam()
  }, [addNational, data, isSuccess, isError, navigate, setOpen, setCreateType, setPrefill, setPrefillNational, setLeafletDraftId])
}
