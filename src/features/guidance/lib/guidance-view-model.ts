import type { GuidanceContent, PublicGuidanceView } from '@/api/contract'

/**
 * Đổi bản nháp / bản đang duyệt của nhân viên thành đúng hình dạng trang khách (bỏ thuốc và mục đã ẩn), để bản xem
 * trước trong hộp thoại in hiển thị y hệt những gì khách sẽ thấy. Cùng quy tắc lọc với BE `toPublicView`.
 */
export function contentToPublicView(
  content: GuidanceContent,
  meta: { branchName: string; soldAt: string | null }
): PublicGuidanceView {
  // Thuốc đã ẩn thì tên nó cũng không lộ qua mục "dùng cùng ..." của thuốc khác (giống BE `toPublicView`).
  const shownNames = new Set(content.items.filter((item) => !item.hidden).map((item) => item.productName))
  const hiddenNames = new Set(content.items.filter((item) => item.hidden).map((item) => item.productName))
  const concealed = (name: string) => hiddenNames.has(name) && !shownNames.has(name)

  return {
    branchName: meta.branchName,
    soldAt: meta.soldAt,
    items: content.items
      .filter((item) => !item.hidden)
      .map((item) => ({
        productName: item.productName,
        hasData: item.hasData,
        dosage: item.dosage && !item.dosage.hidden ? { text: item.dosage.text, edited: item.dosage.edited } : null,
        pairInteractions: item.pairInteractions
          .filter((e) => !e.hidden && !concealed(e.otherProductName))
          .map(({ hidden: _hidden, ...rest }) => rest),
        diseaseWarnings: item.diseaseWarnings
          .filter((e) => !e.hidden)
          .map(({ hidden: _hidden, ...rest }) => rest),
        foodWarnings: item.foodWarnings
          .filter((e) => !e.hidden)
          .map(({ hidden: _hidden, ...rest }) => rest),
      })),
    sellerNote: content.sellerNote?.text.trim() ? content.sellerNote.text.trim() : null,
    disclaimer: content.disclaimer,
  }
}

/** URL trong QR: trang công khai của FE, theo token của đơn. */
export function guidancePublicUrl(token: string): string {
  return `${window.location.origin}/guidance/${token}`
}
