FROM node:20-alpine
WORKDIR /app
COPY mailer/package.json mailer/package-lock.json* ./
RUN npm install --omit=dev
COPY mailer/server.js mailer/contact.js ./
ENV MAILER_PORT=8001
EXPOSE 8001
USER node
CMD ["node", "server.js"]
