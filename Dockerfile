FROM node:22-alpine

WORKDIR /app
COPY package.json ./
RUN npm install --omit=dev
COPY app.js verify.js ./

CMD ["npm", "run", "verify"]
