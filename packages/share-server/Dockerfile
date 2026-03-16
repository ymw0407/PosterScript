FROM node:20-alpine
WORKDIR /app
COPY packages/share-server/package.json .
RUN npm install --omit=dev
COPY packages/share-server/dist ./dist
ENV PORT=4000
EXPOSE 4000
CMD ["node", "dist/index.js"]
