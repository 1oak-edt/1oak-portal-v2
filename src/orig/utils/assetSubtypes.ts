// Sub-types (space types) offered under each asset type, for the Asset Type & Mix table and the rent comps.
// The lists follow how brokers and data providers split each property type (industrial: warehouse / flex / cold storage /
// yard; office: traditional / executive / coworking / medical; retail: anchor / inline / pad; self-storage: climate-controlled /
// drive-up / vehicle), and for Multifamily every common unit mix from Studio / 1 Bath up to 4 Bed / 3 Bath.

// Every bedroom and bathroom combination in a multifamily rent roll, smallest to largest.
const MULTIFAMILY_UNIT_MIXES = [
  "Studio / 1 Bath",
  "1 Bed / 1 Bath",
  "1 Bed / 1.5 Bath",
  "1 Bed / 2 Bath",
  "2 Bed / 1 Bath",
  "2 Bed / 1.5 Bath",
  "2 Bed / 2 Bath",
  "2 Bed / 2.5 Bath",
  "3 Bed / 1 Bath",
  "3 Bed / 1.5 Bath",
  "3 Bed / 2 Bath",
  "3 Bed / 2.5 Bath",
  "3 Bed / 3 Bath",
  "4 Bed / 2 Bath",
  "4 Bed / 2.5 Bath",
  "4 Bed / 3 Bath",
  "Loft / Live-Work",
] as const;

export const ASSET_SUBTYPES: Record<string, readonly string[]> = {
  Multifamily: MULTIFAMILY_UNIT_MIXES,
  Industrial: [
    "Warehouse",
    "Distribution / Bulk",
    "Flex",
    "Light Industrial",
    "Manufacturing",
    "Cold Storage",
    "Truck Terminal / Cross-Dock",
    "Outdoor Storage / Yard",
    "Office",
    "Loading / Dock",
  ],
  Office: ["Traditional", "Executive", "Coworking", "Creative", "Medical"],
  Retail: ["Anchor", "Big Box", "Inline / Shop", "Pad / Outparcel", "Restaurant", "Strip Center", "Power Center", "Lifestyle Center"],
  Hospitality: ["Standard Room", "Suite", "Extended-Stay Room", "Food & Beverage", "Meeting / Event Space"],
  "Self-Storage": [
    "Climate-Controlled",
    "Drive-Up",
    "Interior (Non-Climate)",
    "Locker",
    "Vehicle / RV / Boat (Covered)",
    "Vehicle / RV / Boat (Uncovered)",
  ],
  "Mixed-Use": ["Residential", "Retail", "Office", "Parking"],
};

export const subtypesFor = (type: string): readonly string[] => ASSET_SUBTYPES[type] ?? [];

// What the sub-type drop-down offers for a type. A sub-type already saved on a row or comp that is no longer in the list
// (for example after changing the type) stays selectable, so nothing already entered is ever hidden.
export const subtypeOptions = (type: string, current?: string): string[] => {
  const base = [...subtypesFor(type)];
  return current && !base.includes(current) ? [current, ...base] : base;
};

// When the type changes, keep the sub-type only if the new type offers it.
export const keepSubtype = (newType: string, current?: string): string | undefined =>
  current && subtypesFor(newType).includes(current) ? current : undefined;
