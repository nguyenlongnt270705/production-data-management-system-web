export const environment = {
  production: true,
  // Rỗng = same-origin: API gọi qua /api/... trên chính domain đang truy cập.
  apiUrl: '',
  // WebSocket cùng origin: reverse proxy (nginx…) cần chuyển /ws sang BE kèm header Upgrade.
  wsUrl: '/ws',
};
