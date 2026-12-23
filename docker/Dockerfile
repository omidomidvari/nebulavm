FROM node:22-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build && npm test

FROM node:22-slim
LABEL org.opencontainers.image.title="NebulaVM Docker executable"
LABEL org.opencontainers.image.version="1.0.0-alpha"
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/cli.js /app/cli.js
COPY --from=build /app/nebulalaassembeler.js /app/nebulalaassembeler.js
COPY --from=build /app/nebulavm.js /app/nebulavm.js
COPY --from=build /app/src/interrupt-runtime.js /app/src/interrupt-runtime.js
COPY --from=build /app/package.json /app/package.json
RUN chmod 0755 /app/cli.js
ENTRYPOINT ["node", "/app/cli.js"]
