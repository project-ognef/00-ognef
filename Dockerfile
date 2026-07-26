# syntax=docker/dockerfile:1.7
#
# Ognef — container image for the Next.js app (@se-2/nextjs).
#
# Build context MUST be this repository root (not packages/nextjs): Yarn 4 needs the
# root package.json / yarn.lock / .yarnrc.yml / .yarn/releases to resolve the workspace.
#
#   docker build \
#     --platform linux/amd64 \
#     --build-arg NEXT_PUBLIC_ALCHEMY_API_KEY=... \
#     --build-arg NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=... \
#     -t <registry>/ognef-nextjs:<tag> .
#
# SECRETS: nothing secret may be passed as ARG or ENV — both are readable in the image
# history (`docker history`). The NEXT_PUBLIC_* values below are, by definition, public:
# Next.js inlines them into the client bundle at build time. If a future build step ever
# needs a real secret, mount it instead and never persist it:
#   RUN --mount=type=secret,id=my_secret  sh -c 'MY=$(cat /run/secrets/my_secret); ...'
# and pass `--secret id=my_secret,env=MY_SECRET` to `docker build` (BuildKit only).

# Node 22 LTS satisfies the repo engine constraint (node >=20.18.3).
ARG NODE_IMAGE=node:22-alpine

# ---------------------------------------------------------------------------
# Stage 1 — deps: resolve and install node_modules only.
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS deps

WORKDIR /app

# husky's postinstall hook is a no-op when HUSKY=0; there is no .git in the build
# context and git hooks are meaningless in an image.
ENV HUSKY=0 \
    YARN_ENABLE_TELEMETRY=0

# Several transitive dependencies (keccak, bufferutil, utf-8-validate, unrs-resolver…)
# have no musl prebuilds and fall back to node-gyp, which needs a C/C++ toolchain.
# This stage is discarded — none of it reaches the runtime image.
RUN apk add --no-cache libc6-compat python3 make g++

# Corepack ships with Node 22 and activates the Yarn version pinned in
# package.json#packageManager (yarn@4.13.0).
RUN corepack enable

# .yarnrc.yml pins `yarnPath: .yarn/releases/yarn-4.13.0.cjs`, so BOTH must be present
# before the first yarn invocation or Corepack/Yarn cannot resolve the pinned binary.
COPY .yarnrc.yml package.json yarn.lock ./
COPY .yarn/releases ./.yarn/releases

# Every workspace manifest referenced by the lockfile must exist, otherwise resolution
# drifts from yarn.lock. packages/foundry's *manifest* is needed for that reason only —
# none of its dependencies (nor its Solidity sources) end up in the image.
COPY packages/nextjs/package.json ./packages/nextjs/package.json
COPY packages/foundry/package.json ./packages/foundry/package.json

# `yarn workspaces focus` (built into Yarn 4 via plugin-workspace-tools) installs the
# dependency closure of @se-2/nextjs only. Chosen over a plain `yarn install --immutable`
# because:
#   * it skips @se-2/foundry entirely — the Solidity toolchain is not needed to build or
#     run the web app, and its `postinstall` (`shx cp -n .env.example .env`) would fail
#     here since packages/foundry/.env.example is deliberately not in the build context;
#   * smaller install => faster, smaller builder layer.
# Note: devDependencies ARE installed (no --production) because next/typescript/tailwind
# are devDeps and are required to build. --immutable is deliberately NOT passed: a focused
# install is a partial resolution and Yarn rejects it under immutable mode. The lockfile is
# still the source of truth for versions, and CI (lint.yaml) enforces `yarn install
# --immutable` on the full workspace, so lockfile drift is caught there.
RUN --mount=type=cache,target=/root/.yarn/berry/cache,sharing=locked \
    yarn workspaces focus @se-2/nextjs

# ---------------------------------------------------------------------------
# Stage 2 — builder: compile the Next.js app.
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS builder

WORKDIR /app

ENV HUSKY=0 \
    NEXT_TELEMETRY_DISABLED=1 \
    NODE_ENV=production

# libc6-compat: glibc shim for any dependency (incl. SWC fallbacks) shipping only a
# glibc binary.
RUN apk add --no-cache libc6-compat

RUN corepack enable

# NEXT_PUBLIC_* are BUILD-TIME in Next.js: they are statically inlined into the client
# bundle by `next build`. Setting them at runtime (container app env vars) has NO effect
# on already-built client code — they must be supplied here as --build-arg, which means a
# value change requires a new image.
ARG NEXT_PUBLIC_ALCHEMY_API_KEY=""
ARG NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=""
ENV NEXT_PUBLIC_ALCHEMY_API_KEY=${NEXT_PUBLIC_ALCHEMY_API_KEY} \
    NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID=${NEXT_PUBLIC_WALLET_CONNECT_PROJECT_ID}
# Intentionally NOT set: NEXT_PUBLIC_IPFS_BUILD (would flip next.config.ts to
# `output: "export"` and produce a static site with no server) and
# NEXT_PUBLIC_IGNORE_BUILD_ERROR (would let type errors ship).

# node_modules first: it changes far less often than application source, so source edits
# do not invalidate this layer. nmHoistingLimits=workspaces means dependencies live in
# packages/nextjs/node_modules, with the root tree holding only workspace links.
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/packages/nextjs/node_modules ./packages/nextjs/node_modules

# Brings in .yarnrc.yml + .yarn/releases too (kept out of .dockerignore for that reason),
# so the pinned Yarn 4.13.0 binary resolves in this stage as well.
COPY . .

# `next build` directly (rather than `yarn workspace @se-2/nextjs build`, which is
# `yarn lint && next build`): linting is a CI concern, not an image-build concern, and a
# style warning should not be able to break a deploy. Lint/type checks run in lint.yaml.
RUN yarn workspace @se-2/nextjs exec next build

# Fail loudly and early — a missing standalone bundle otherwise surfaces as an opaque
# "MODULE_NOT_FOUND: packages/nextjs/server.js" when the container starts.
RUN if [ ! -f packages/nextjs/.next/standalone/packages/nextjs/server.js ]; then \
      echo "" >&2; \
      echo "============================================================" >&2; \
      echo " BUILD FAILED: Next.js standalone output is missing." >&2; \
      echo "" >&2; \
      echo " Expected: packages/nextjs/.next/standalone/packages/nextjs/server.js" >&2; \
      echo "" >&2; \
      echo " Fix: add \`output: \"standalone\"\` to the nextConfig object in" >&2; \
      echo " packages/nextjs/next.config.ts, e.g." >&2; \
      echo "" >&2; \
      echo "   const nextConfig: NextConfig = {" >&2; \
      echo "     output: \"standalone\"," >&2; \
      echo "     reactStrictMode: true," >&2; \
      echo "     ..." >&2; \
      echo "   };" >&2; \
      echo "" >&2; \
      echo " If .next/standalone exists but server.js sits at its root instead of" >&2; \
      echo " under packages/nextjs/, Next.js did not detect the monorepo root: set" >&2; \
      echo " \`outputFileTracingRoot: path.join(__dirname, \"../../\")\` in the same file." >&2; \
      echo "============================================================" >&2; \
      echo "" >&2; \
      exit 1; \
    fi

# ---------------------------------------------------------------------------
# Stage 3 — runner: minimal runtime, no yarn, no sources, no devDependencies.
# ---------------------------------------------------------------------------
FROM ${NODE_IMAGE} AS runner

WORKDIR /app

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 --ingroup nodejs nextjs

# Standalone output already contains the traced subset of node_modules plus the server.
# In a workspace build the entrypoint is nested at packages/nextjs/server.js.
COPY --from=builder --chown=1001:1001 /app/packages/nextjs/.next/standalone ./
# Static assets and public/ are NOT part of standalone output and must be copied
# alongside it, at the paths the nested server expects.
COPY --from=builder --chown=1001:1001 /app/packages/nextjs/.next/static ./packages/nextjs/.next/static
COPY --from=builder --chown=1001:1001 /app/packages/nextjs/public ./packages/nextjs/public

USER 1001

EXPOSE 3000

CMD ["node", "packages/nextjs/server.js"]
