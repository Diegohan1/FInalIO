FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
# Use npm install when package-lock.json is not present
# `npm ci` requires a lockfile; `npm install --omit=dev` is safer here
RUN npm install --omit=dev

COPY . .

EXPOSE 3000

CMD ["node", "server.js"]