/**
 * 0G constants that carry no secret and read no environment.
 *
 * Split out from config.ts so a client component can import a URL without pulling a module
 * that touches process.env into the browser bundle.
 */

/** Private Computer gateway. OpenAI-compatible surface, attested per model. */
export const OG_DEFAULT_BASE_URL = "https://router-api.0g.ai/v1";
export const OG_DEFAULT_MODEL_REF = "0gm-1.0-35b-a3b";

/** 0G Chain Galileo. */
export const OG_DEFAULT_RPC_URL = "https://evmrpc-testnet.0g.ai";
export const OG_DEFAULT_CHAIN_ID = 16602;
export const OG_DEFAULT_INDEXER_URL = "https://indexer-storage-testnet-turbo.0g.ai";
export const OG_EXPLORER_URL = "https://chainscan-galileo.0g.ai";

/** Where an operator adds credits when the gateway answers 402. */
export const OG_CREDITS_URL = "https://pc.0g.ai";

/**
 * 0G's canonical ERC-7857 "Agentic ID" NFT on Galileo: encrypted agent data with
 * re-encryption on transfer. Referenced as the agent-identity anchor, not written here.
 */
export const OG_AGENTIC_ID_CONTRACT = "0x2700F6A3e505402C9daB154C5c6ab9cAEC98EF1F";
