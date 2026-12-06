FROM node:22-alpine AS builder
WORKDIR /app
COPY client/package*.json ./client/
RUN npm --prefix client install
COPY client ./client
RUN npm --prefix client run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY server/package*.json ./server/
RUN npm --prefix server install --omit=dev
COPY server ./server
COPY --from=builder /app/client/dist ./client/dist
EXPOSE 5000
CMD ["node", "server/src/index.js"]
