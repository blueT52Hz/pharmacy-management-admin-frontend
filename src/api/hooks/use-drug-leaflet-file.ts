import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { api } from '@/api/client'
import { isLeafletImportEnabled } from './use-drug-leaflet-drafts'

export const leafletDraftFilePath = (draftId: string, index: number) => `/drug-leaflet-draft/${draftId}/files/${index}`

/**
 * File gốc tờ HDSD (cần đăng nhập). `client.ts` xác thực bằng header Bearer trong bộ nhớ nên `<img src>` / `<iframe>`
 * thuần KHÔNG gửi được token: tải bằng axios (blob) rồi trả object URL, thu hồi khi đổi file hoặc unmount.
 * `path = null` thì không tải.
 */
export function useLeafletFile(path: string | null) {
  const query = useQuery({
    queryKey: ['drug-leaflet-file', path],
    enabled: isLeafletImportEnabled() && path !== null,
    staleTime: 5 * 60_000,
    queryFn: async () => (await api.get<Blob>(path as string, { responseType: 'blob' })).data,
  })
  const blob = query.data
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    if (!blob) {
      setUrl(null)
      return
    }
    const objectUrl = URL.createObjectURL(blob)
    setUrl(objectUrl)
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])
  return { url, blob, isLoading: query.isLoading, isError: query.isError }
}
