### Multistage build for API service (monorepo with workspaces)
FROM node:lts-alpine AS base
WORKDIR /usr/src/app

# Only copy manifests first to leverage layer caching
COPY package.json package-lock.json* ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
COPY apps/worker/package.json apps/worker/
COPY packages/shared/package.json packages/shared/

# Install all dependencies (dev needed for build). Workspaces handle hoisting.
RUN npm install --workspaces --include-workspace-root

FROM base AS build
COPY . .
# Build all packages (shared + apps)
RUN npm run --workspaces --if-present build

FROM node:lts-alpine AS runner
ENV NODE_ENV=production \
    PORT=3000 \
   
WORKDIR /usr/src/app

# Copy production node_modules (prune dev)
COPY --from=build /usr/src/app/node_modules ./node_modules
# Keep full workspace node_modules to preserve workspace links (avoids pruning away shared pkg)

# Copy built artifacts and needed package manifests
COPY --from=build /usr/src/app/apps/api/dist ./apps/api/dist
COPY --from=build /usr/src/app/apps/api/package.json ./apps/api/package.json
COPY --from=build /usr/src/app/apps/worker/dist ./apps/worker/dist
COPY --from=build /usr/src/app/apps/worker/package.json ./apps/worker/package.json
COPY --from=build /usr/src/app/packages/shared/dist ./packages/shared/dist
COPY --from=build /usr/src/app/packages/shared/package.json ./packages/shared/package.json
# Root package manifests + migrations for runtime tasks (e.g., npm run migrate)
COPY --from=build /usr/src/app/package.json ./package.json
COPY --from=build /usr/src/app/package-lock.json ./package-lock.json
COPY --from=build /usr/src/app/infra ./infra

EXPOSE 3000
CMD ["node", "apps/api/dist/apps/api/src/server.js"]
