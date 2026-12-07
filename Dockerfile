FROM node:20-alpine AS build
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
# Vite inlines VITE_* variables at build time; a runtime environment
# variable in docker-compose would not reach the built bundle.
ARG VITE_API_BASE_URL=http://localhost:8001
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL

# Used by the public smoke test to prove which image is live.
ARG BUILD_NUMBER=dev
RUN npm run build \
    && echo "$BUILD_NUMBER" > dist/build_number.txt

# Static runtime. `vite preview` needs devDependencies, so the previous
# Node-based runner could not start with `npm ci --omit=dev`.
FROM nginxinc/nginx-unprivileged:1.27-alpine

# Pull the latest Alpine security fixes into the runtime image.
USER root
RUN apk upgrade --no-cache
USER nginx

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 8080
