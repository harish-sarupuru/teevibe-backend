# Dockerfile — package the API into one portable image
# -----------------------------------------------------------------------------
# WHY each line matters (interviewers ask this):
#   node:20-alpine  -> tiny base image (~50MB) = faster pulls, smaller attack surface
#   COPY package*   -> copy manifests FIRST so Docker caches "npm ci" between builds
#   npm ci          -> installs the EXACT versions from package-lock.json (reproducible)
#   --omit=dev      -> no dev dependencies in the production image
#   USER node       -> don't run as root (security best practice)
#   HEALTHCHECK     -> Docker/Azure can tell if the container is actually healthy
# -----------------------------------------------------------------------------
FROM node:20-alpine

WORKDIR /app

# Copy manifests first for better layer caching
COPY package*.json ./
RUN npm ci --omit=dev

# Now copy the rest of the source
COPY . .

# Run as the built-in non-root user
USER node

EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://localhost:3000/health || exit 1

CMD ["node", "src/index.js"]
