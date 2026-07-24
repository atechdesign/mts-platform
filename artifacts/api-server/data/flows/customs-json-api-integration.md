# JSON API Integration Flow

This document summarizes the architectural shift from database-dependent API endpoints to a high-performance JSON-backed in-memory API for the MTS Website dashboard.

## 1. Customs Data Integration (`ພາສີ.json`)

The `CustomsPage.tsx` interface originally relied on traditional database fetches. We successfully migrated this to read from `ພາສີ.json`.

- **Data Source:** `/data/json/ພາສີ.json` (13,000+ records)
- **Backend Implementation (`customs-json.ts`):** Created a memory caching layer that loads the JSON file immediately on server startup, converting it into a searchable, paginated array.
- **Endpoints Emulated:**
  - `/api/lao/smarttax-json` (Main table data with pagination & filtering)

## 2. Tax Collection Integration (`ອາກອນ.json`)

Applied identical optimization strategy to `TaxCollectionPage.tsx`.

- **Data Source:** `/data/json/ອາກອນ.json` (100,000+ records)
- **Backend Implementation (`tax-json.ts`):**
  - Created `loadTaxJson()` function to cache the entire dataset into memory.
  - Mapped missing company names via `master-data-loader.ts`.
- **Endpoints Emulated:** `filing-by-type`, `filing-by-month`, `filing-top-companies`, `filing`.

## 3. Resource Royalty Integration (`ຄ່າຊັບພະຍາກອນ.json`)

Applied corresponding JSON integration pattern to `RoyaltyRevenuePage.tsx` after updating the source Excel file.

- **Data Source:** `/data/json/ຄ່າຊັບພະຍາກອນ.json`
- **Backend Implementation (`resource-json.ts`):**
  - Loads JSON at boot, mappings IDs to `nameLao`.
- **Endpoints Emulated:** `/api/lao/resource-json/*`.
- **UX Enhancements:** Appended a "Top 10 Contributors" leaderboard table inside `RoyaltyRevenuePage` layout to maximize visibility into royalty fee generators.

## 4. Fees & Services Integration (`ຄ່າທໍານຽມ ແລະ ຄ່າບໍລິການ.json`)

Migrated the `FeesServicesPage.tsx` directly to the provided multi-year JSON file.

- **Data Source:** `/data/json/ຄ່າທໍານຽມ ແລະ ຄ່າບໍລິການ.json` (4,700+ records)
- **Backend Implementation (`fees-json.ts`):**
  - Loops through year-based keys (e.g. `Tax2026`) flattening it into localized `FeeRow` structures mapped to company `.nameLao`.
- **Endpoints Emulated:** `/api/lao/fees-json/*`.
- **UX Enhancements:** Injected a 4-column wide leaderboard into the layout tracking the 10 highest-paying entities for fees and services.

## 5. Infrastructure & Bug Fixes

- **Port Migration:** Moved from 5000 to 5001.
- **Ghost Process Resolution:** Purged suspended `node` services to release active port locks.

---

**Status:** ✅ Fully Completed & Functioning across Customs, Tax, Resource, and Fees modules.
