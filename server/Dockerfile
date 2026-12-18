FROM node:24-alpine
WORKDIR /srv
COPY package*.json ./
RUN npm ci --omit=dev
COPY index.js schema.sql ./
USER node
EXPOSE 3000
CMD ["node","index.js"]
