# built once on the machine's own platform: the result is plain JavaScript and runs on any
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci
COPY . .
# sharp resizes images, which Mailsift doesn't do, and it is the only platform-specific part
RUN npm run build && npm prune --omit=dev && rm -rf node_modules/sharp node_modules/@img .next/cache

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/package.json /app/server.js /app/next.config.js /app/jsconfig.json ./
COPY --from=build /app/lib ./lib
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
EXPOSE 4500
CMD ["node", "server.js"]
