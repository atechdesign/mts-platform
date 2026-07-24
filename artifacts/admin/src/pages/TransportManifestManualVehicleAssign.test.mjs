import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const pageSource = readFileSync(join(__dirname, "TransportManifestPage.tsx"), "utf8");

test("transport manifest create keeps vehicle selection manual and exposes split-weight action", () => {
  assert.match(
    pageSource,
    /data-testid="button-split-shipment-round-weight"/,
    "create form must expose an explicit split-weight button in the round-weight block",
  );
  assert.match(
    pageSource,
    /autoAssignSelectedVehicles/,
    "weight allocation must be triggered by a named manual handler",
  );
  assert.doesNotMatch(
    pageSource,
    /const autoAllocationKeyRef = useRef/,
    "permit selection must not keep an auto-allocation key that silently refills truck rows",
  );
  assert.doesNotMatch(
    pageSource,
    /useEffect\(\(\) => \{[\s\S]{0,900}allocateShipmentWeightForVehicles\(/,
    "permit selection must not auto-create vehicle rows from every active company vehicle",
  );
  assert.match(
    pageSource,
    /trucks:\s*\[\s*newTruckRow\(\{\s*originLocation:\s*ep\.originMine \|\| "",\s*checkpointId:\s*ep\.checkpointId \|\| "",\s*}\)\s*,?\s*]/,
    "selecting a movement permit should leave one empty editable truck row",
  );
});

test("transport manifest create lets users choose own-company or transport-company vehicles", () => {
  assert.match(
    pageSource,
    /vehicleSources:\s*\["own_company"\]/,
    "new manifest form should default to the permit owner's vehicles",
  );
  assert.match(
    pageSource,
    /transportCompanyId:\s*""/,
    "new manifest form should track the selected transport company separately",
  );
  assert.match(
    pageSource,
    /data-testid="select-vehicle-source"/,
    "create form should expose a vehicle-source selector",
  );
  assert.match(
    pageSource,
    /value="transport_company"/,
    "vehicle-source selector should include transport-company vehicles",
  );
  assert.match(
    pageSource,
    /const ownCompanyVehicles/,
    "vehicle query should fetch permit-owner vehicles separately",
  );
  assert.match(
    pageSource,
    /const transportProviderVehicles/,
    "vehicle query should fetch selected transport-company vehicles separately",
  );
  assert.match(
    pageSource,
    /transportCompanyId:\s*usesTransportCompanyVehicles/,
    "batch create payload should include transportCompanyId when transport-company vehicles are enabled",
  );
});
