// node examples/basket-dashboard.mjs   (after: cd typescript && npm run build)
// Prints every basket with its value, share price, change since launch and what it holds.
import { DoggyDiamondz } from "../typescript/dist/esm/index.js";

const dd = new DoggyDiamondz();
const { baskets } = await dd.baskets();
for (const b of baskets) {
  const change = b.sinceLaunchPct == null ? "" : ` (${b.sinceLaunchPct >= 0 ? "+" : ""}${b.sinceLaunchPct.toFixed(2)}% since launch)`;
  console.log(`\n${b.name} [${b.id}] on ${b.chain}: $${b.tvlUsd.toFixed(2)}, share $${(b.sharePriceUsd ?? 0).toFixed(4)}${change}`);
  for (const h of b.holdings) console.log(`  ${h.symbol.padEnd(10)} ${h.weightPct.toFixed(1).padStart(5)}%  target ${h.targetPct == null ? "—" : `${h.targetPct}%`}`);
  if (b.excludedRegions.length) console.log(`  not open to: ${b.excludedRegions.join(", ")}`);
}
