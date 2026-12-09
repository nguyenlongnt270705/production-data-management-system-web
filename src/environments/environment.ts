export const environment = {
  production: false,
  // Để trống: gọi API cùng origin với FE, `ng serve` chuyển tiếp /api sang BE (proxy.conf.json).
  // Nhờ vậy mở từ điện thoại qua IP LAN vẫn gọi được API mà không cần sửa CORS.
  apiUrl: '',
  wsUrl: '/ws',
};
