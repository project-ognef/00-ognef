import type { NextConfig } from "next";

// See utils/x402OptionalPeerStub.cjs: these are uninstalled optional peer dependencies of
// @coinbase/cdp-sdk that Turbopack still tries to resolve, breaking `next build`.
const x402Stub = "./utils/x402OptionalPeerStub.cjs";
const x402OptionalPeers = [
  "@x402/core",
  "@x402/core/client",
  "@x402/evm",
  "@x402/evm/exact/client",
  "@x402/evm/upto/client",
  "@x402/extensions",
  "@x402/svm",
  "@x402/svm/exact/client",
];

const nextConfig: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  // Emits .next/standalone so the Azure Container Apps image ships a self-contained
  // server instead of the whole workspace. See ../../Dockerfile.
  output: "standalone",
  typescript: {
    ignoreBuildErrors: process.env.NEXT_PUBLIC_IGNORE_BUILD_ERROR === "true",
  },
  turbopack: {
    resolveAlias: Object.fromEntries(x402OptionalPeers.map(peer => [peer, x402Stub])),
  },
};

const isIpfs = process.env.NEXT_PUBLIC_IPFS_BUILD === "true";

if (isIpfs) {
  nextConfig.output = "export";
  nextConfig.trailingSlash = true;
  nextConfig.images = {
    unoptimized: true,
  };
}

module.exports = nextConfig;
