/**
 * Chuẩn hóa tên lỗi gõ tay (giống DefectNames.key ở BE):
 * bỏ dấu tiếng Việt, đ → d, chữ thường, gộp khoảng trắng.
 * "Lỗi PCBA", "lôĩ pcba", "LOI  PCBA" → "loi pcba" → tính là 1 lỗi khi xếp Top 5.
 */
export function defectKey(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{M}+/gu, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** Gộp khoảng trắng thừa, giữ nguyên dấu / hoa thường như người nhập. */
export function cleanDefectName(name: string): string {
  return name.replace(/\s+/g, ' ').trim();
}
