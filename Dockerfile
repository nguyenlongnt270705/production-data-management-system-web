# Frontend Angular: build ra file tĩnh, phục vụ bằng nginx (kiêm reverse proxy /api, /ws, ảnh MinIO).

# ---- Build ----
FROM node:24-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
# npm ci lỗi do bug npm với gói phụ của Tailwind (oxide-wasm32-wasi) → npm install, vẫn theo phiên bản trong package-lock.json
RUN npm install --no-audit --no-fund
COPY . .
RUN npx ng build --configuration production

# ---- Run ----
FROM nginx:1.27-alpine
ENV TZ=Asia/Ho_Chi_Minh
# Template: nginx tự thay ${MINIO_BUCKET} lúc khởi động (biến truyền từ docker-compose)
COPY nginx/default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist/production-data-management-system-web/browser /usr/share/nginx/html
EXPOSE 80
