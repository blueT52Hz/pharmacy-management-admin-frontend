/** Danh sách chọn: quốc gia của BE; giá trị cũ không có trong danh sách vẫn được giữ và hiện để chọn lại. */
export const countryOptions = (countries: string[], value: string) =>
  value && !countries.includes(value) ? [value, ...countries] : countries
