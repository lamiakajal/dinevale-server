import { ensureCatalogIndexes, ensureMarketplaceIndexes } from "../src/db/indexes";

async function main() {
  await ensureCatalogIndexes();
  await ensureMarketplaceIndexes();
  console.log("Indexes are in place");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
