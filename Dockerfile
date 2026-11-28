# Admin frontend (Vite + React): build tĩnh rồi phục vụ bằng nginx.
# Biến VITE_* lấy từ file .env của repo này (Vite tự đọc lúc build), đổi giá trị thì phải build lại image.
FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
