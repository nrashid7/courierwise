export interface LocationRecord {
  name: string;
  aliases: string[];
  group: "dhaka_city" | "suburban" | "district";
}

const districtNames = [
  "Bagerhat",
  "Bandarban",
  "Barguna",
  "Barishal",
  "Bhola",
  "Bogura",
  "Brahmanbaria",
  "Chandpur",
  "Chapainawabganj",
  "Chattogram",
  "Chuadanga",
  "Cox's Bazar",
  "Cumilla",
  "Dhaka",
  "Dinajpur",
  "Faridpur",
  "Feni",
  "Gaibandha",
  "Gazipur",
  "Gopalganj",
  "Habiganj",
  "Jamalpur",
  "Jashore",
  "Jhalokati",
  "Jhenaidah",
  "Joypurhat",
  "Khagrachhari",
  "Khulna",
  "Kishoreganj",
  "Kurigram",
  "Kushtia",
  "Lakshmipur",
  "Lalmonirhat",
  "Madaripur",
  "Magura",
  "Manikganj",
  "Meherpur",
  "Moulvibazar",
  "Munshiganj",
  "Mymensingh",
  "Naogaon",
  "Narail",
  "Narayanganj",
  "Narsingdi",
  "Natore",
  "Netrokona",
  "Nilphamari",
  "Noakhali",
  "Pabna",
  "Panchagarh",
  "Patuakhali",
  "Pirojpur",
  "Rajbari",
  "Rajshahi",
  "Rangamati",
  "Rangpur",
  "Satkhira",
  "Shariatpur",
  "Sherpur",
  "Sirajganj",
  "Sunamganj",
  "Sylhet",
  "Tangail",
  "Thakurgaon",
] as const;

const aliases: Record<string, string[]> = {
  Barishal: ["barisal", "borishal", "barisal"],
  Bogura: ["bogra"],
  Chattogram: ["chittagong", "ctg"],
  "Cox's Bazar": ["coxs bazar", "cox bazar"],
  Cumilla: ["comilla", "kumilla"],
  Dhaka: ["dhaka city", "dcc", "dscc", "dncc"],
  Jashore: ["jessore"],
  Khagrachhari: ["khagrachari"],
  Kushtia: ["kustia"],
  Moulvibazar: ["moulovibazar"],
  Narsingdi: ["narshindi", "narshingdi"],
  Netrokona: ["netrakona"],
  Satkhira: ["shatkhira"],
};

const suburbanLocalities = ["Savar", "Keraniganj", "Tongi"] as const;

export const LOCATIONS: LocationRecord[] = [
  ...districtNames.map((name) => ({
    name,
    aliases: [name, ...(aliases[name] ?? [])],
    group: name === "Dhaka" ? ("dhaka_city" as const) : name === "Gazipur" || name === "Narayanganj"
      ? ("suburban" as const)
      : ("district" as const),
  })),
  ...suburbanLocalities.map((name) => ({
    name,
    aliases: [name],
    group: "suburban" as const,
  })),
];

const localityNames = new Set<string>(suburbanLocalities);
export const CITIES = LOCATIONS.filter(
  (location) => !localityNames.has(location.name),
).map((location) => location.name);

function normalizeLocation(value: string) {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^a-z0-9]+/g, "");
}

const locationLookup = new Map<string, LocationRecord>();
for (const location of LOCATIONS) {
  for (const alias of location.aliases) {
    locationLookup.set(normalizeLocation(alias), location);
  }
}

export function findLocation(value: string): LocationRecord | null {
  return locationLookup.get(normalizeLocation(value)) ?? null;
}

export function locationGroup(value: string): LocationRecord["group"] | null {
  return findLocation(value)?.group ?? null;
}

export function areaZoneToLocationGroup(
  value: string | null | undefined,
): LocationRecord["group"] | null {
  const zone = normalizeLocation(value ?? "");
  if (zone === "insidedhaka") return "dhaka_city";
  if (zone === "dhakasuburb" || zone === "subdhaka") return "suburban";
  if (zone === "outsidedhaka") return "district";
  return null;
}

export function carrierDistrictName(value: string): string {
  const location = findLocation(value);
  if (!location) return value.trim();
  if (location.name === "Savar" || location.name === "Keraniganj" || location.name === "Tongi") {
    return "Dhaka Sub-Urban";
  }
  return location.name;
}

export function normalizedLocationKey(value: string): string {
  return normalizeLocation(value);
}

/** Treat a provider label suffixed with the selected district as the same locality. */
export function providerLocalityLabel(value: string, district: string): string {
  const trimmed = value.trim();
  const suffix = trimmed.match(/\s*\(([^()]*)\)\s*$/);
  const canonicalDistrict = findLocation(district)?.name ?? district;
  return suffix && normalizedLocationKey(suffix[1]) === normalizedLocationKey(canonicalDistrict)
    ? trimmed.slice(0, suffix.index).trim()
    : trimmed;
}

export function normalizedProviderLocalityKey(value: string, district: string): string {
  return normalizedLocationKey(providerLocalityLabel(value, district));
}
