// @coinbase/cdp-sdk (reached from RainbowKit's Base Account wallet) imports
// @x402/{core,evm,svm,extensions}. Those are declared as OPTIONAL peer dependencies of
// cdp-sdk, so they are absent from node_modules, yet Turbopack resolves the imports
// eagerly and fails `next build`. next.config.ts aliases them here to keep the module
// graph resolvable. CommonJS is deliberate: it gives the module dynamic exports, so
// Turbopack cannot statically reject the named imports cdp-sdk performs.
//
// Any code path that genuinely needs x402 throws instead of silently no-oping. Delete
// this file and its `turbopack.resolveAlias` entries once the @x402 packages are installed.

const unavailable = () => {
  throw new Error("x402 payments are unavailable: install @x402/core, @x402/evm, @x402/svm and @x402/extensions.");
};

module.exports = new Proxy(
  {},
  {
    get: (_target, prop) => (prop === "__esModule" ? false : unavailable),
  },
);
