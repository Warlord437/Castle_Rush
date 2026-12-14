# Frontier Outpost game server. No packages to install: the server uses only Node's own modules.
# Build: docker build -t frontier-outpost .   Run: docker run -p 8080:8080 frontier-outpost
FROM node:24-slim
WORKDIR /app
COPY package.json ./
COPY packages ./packages
COPY apps/server ./apps/server
COPY apps/runner ./apps/runner
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080 FO_LOGS=/data/matches FO_DB=/data/fo.sqlite
RUN mkdir -p /data/matches && chown -R node:node /data
USER node
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/v1').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--disable-warning=ExperimentalWarning", "apps/server/src/main.js"]
