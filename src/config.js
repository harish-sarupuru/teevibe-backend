// config.js — where secrets come from
// -----------------------------------------------------------------------------
// WHY this file exists:
//   In production, secrets (DB password, JWT key) live in Azure Key Vault so no
//   password is ever written in code or in a .env file that could leak.
//   On your Mac, you don't have Key Vault yet — so we fall back to a local .env.
//
//   Rule the pros follow: "code reads from config, config decides the source."
//   Same code runs on your laptop and in Azure — only the SOURCE changes.
// -----------------------------------------------------------------------------
require('dotenv').config();

// If KEY_VAULT_NAME is set, we pull secrets from Azure Key Vault using the
// App Service's Managed Identity (no password needed). Otherwise we read .env.
const KEY_VAULT_NAME = process.env.KEY_VAULT_NAME;

let cached = null;

async function loadFromKeyVault() {
  // Imported lazily so local runs don't need Azure packages loaded at all.
  const { SecretClient } = require('@azure/keyvault-secrets');
  const { DefaultAzureCredential } = require('@azure/identity');

  const url = `https://${KEY_VAULT_NAME}.vault.azure.net`;
  const client = new SecretClient(url, new DefaultAzureCredential());

  // Secret names in Key Vault use dashes, not underscores.
  const get = async (name) => (await client.getSecret(name)).value;

  return {
    DATABASE_URL: await get('database-url'),
    JWT_SECRET: await get('jwt-secret'),
    REDIS_URL: process.env.REDIS_URL || (await get('redis-url').catch(() => null)),
  };
}

function loadFromEnv() {
  return {
    DATABASE_URL: process.env.DATABASE_URL,
    JWT_SECRET: process.env.JWT_SECRET,
    REDIS_URL: process.env.REDIS_URL || null,
  };
}

// getConfig() is async and cached — first call decides the source, later calls reuse it.
async function getConfig() {
  if (cached) return cached;

  cached = KEY_VAULT_NAME ? await loadFromKeyVault() : loadFromEnv();

  if (!cached.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. Set it in .env (local) or Key Vault (Azure).');
  }
  if (!cached.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing. Set it in .env (local) or Key Vault (Azure).');
  }

  console.log(`[config] secrets loaded from ${KEY_VAULT_NAME ? 'Azure Key Vault' : 'local .env'}`);
  return cached;
}

module.exports = { getConfig };
