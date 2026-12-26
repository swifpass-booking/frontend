# Swiftpass web app: Next.js server (renders each page) behind nginx, which serves static files, proxies /v1 to the API
# and /agent to the voice concierge so the browser stays same-origin.
#   API_UPSTREAM    default http://backend:8000   (e.g. https://swiftpass-api.onrender.com)
#   AGENT_UPSTREAM  default http://agent:8100
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# NEXT_PUBLIC_DEMO_CARD=1 shows the demo card form (only for a backend running in demo mode).
ARG NEXT_PUBLIC_DEMO_CARD=
ENV NEXT_PUBLIC_DEMO_CARD=$NEXT_PUBLIC_DEMO_CARD
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

FROM node:22-alpine
RUN apk add --no-cache nginx gettext tzdata
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 TZ=Asia/Kathmandu
ENV API_UPSTREAM=http://backend:8000 AGENT_UPSTREAM=http://agent:8100 PORT=80
WORKDIR /app
COPY --from=build /app/.next/standalone ./
COPY --from=build /app/.next/static ./.next/static
COPY --from=build /app/public ./public
COPY docker/nginx.conf.template /etc/nginx/swiftpass.conf.template
COPY docker/security-headers.conf /etc/nginx/snippets/security-headers.conf
EXPOSE 80
# nginx goes to the background; Node is the main process, so the container stops if rendering dies.
CMD ["sh", "-c", "envsubst '$API_UPSTREAM $AGENT_UPSTREAM $PORT' < /etc/nginx/swiftpass.conf.template > /etc/nginx/http.d/default.conf && nginx && PORT=3000 HOSTNAME=127.0.0.1 exec node server.js"]
