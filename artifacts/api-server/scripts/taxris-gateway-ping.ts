/**
 * TaxRIS gateway connectivity test.
 *
 *   pnpm exec tsx --env-file=.env scripts/taxris-gateway-ping.ts [barcd|tin]
 *
 * Fires a known-good static fixture against the real mediation gateway to learn
 * whether this machine can reach it and whether our IP is whitelisted:
 *   CD:000      → connectivity OK + IP whitelisted
 *   CD:904      → reached gateway but caller not authorized (IP whitelist)
 *   no response → network blocked / unreachable (firewall / VPN) or timeout
 */
import {
  pingGateway,
  PING_FIXTURES,
  TAXRIS_GATEWAY_BASE_URL,
} from "../src/lib/taxris-gateway";

async function main(): Promise<void> {
  const arg = process.argv[2];
  const key: keyof typeof PING_FIXTURES =
    arg && arg in PING_FIXTURES ? arg : "barcd";
  const fixture = PING_FIXTURES[key]!;

  console.log(`[taxris-ping] base    = ${TAXRIS_GATEWAY_BASE_URL}`);
  console.log(`[taxris-ping] fixture = ${key} → ${fixture.label}`);
  console.log("─".repeat(64));

  const res = await pingGateway(key);

  console.log(`HTTP status : ${res.httpStatus ?? "(no response)"}`);
  console.log(`Result.CD   : ${res.result?.CD ?? "(none)"}`);
  console.log(`Result.MSG  : ${res.result?.MSG ?? "(none)"}`);
  console.log(`ok          : ${res.ok}`);
  console.log(`duration    : ${res.durationMs}ms`);
  if (res.errorMessage) console.log(`error       : ${res.errorMessage}`);
  console.log("─".repeat(64));
  console.log("raw response:");
  console.log(JSON.stringify(res.raw, null, 2));
  console.log("─".repeat(64));

  if (res.ok) {
    console.log("✅ Connectivity OK + IP whitelisted (CD=000). Go for next phase.");
  } else if (res.result?.CD === "904") {
    console.log(
      "⚠️  Reached gateway but caller NOT authorized (904 = IP whitelist). " +
        "Ask TaxRIS to whitelist this machine's public IP.",
    );
  } else if (res.httpStatus == null) {
    console.log(
      "⛔ No HTTP response — network blocked/unreachable (firewall/VPN?) or timeout.",
    );
  } else {
    console.log(
      `⚠️  Reached gateway, non-success: HTTP ${res.httpStatus}, ` +
        `CD=${res.result?.CD ?? "?"}. See raw response above.`,
    );
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("[taxris-ping] fatal:", err);
  process.exit(1);
});
