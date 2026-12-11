/**
 * Countries a phone account can use. Sierra Leone stays the default.
 * Flags are three CSS stripes, not emoji.
 */

export type AuthCountry = {
  code: string;
  name: string;
  dial: string;
  dialDigits: string;
  flagColors: [string, string, string];
  stripe: "horizontal" | "vertical";
  placeholder: string;
  /** National length, or a min/max pair. */
  national: number | [number, number];
};

export const AUTH_COUNTRIES: AuthCountry[] = [
  {
    code: "SL",
    name: "Sierra Leone",
    dial: "+232",
    dialDigits: "232",
    flagColors: ["#1EB53A", "#FFFFFF", "#0072C6"],
    stripe: "horizontal",
    placeholder: "76 123 456",
    national: 8,
  },
  {
    code: "NG",
    name: "Nigeria",
    dial: "+234",
    dialDigits: "234",
    flagColors: ["#008751", "#FFFFFF", "#008751"],
    stripe: "vertical",
    placeholder: "803 123 4567",
    national: 10,
  },
  {
    code: "GH",
    name: "Ghana",
    dial: "+233",
    dialDigits: "233",
    flagColors: ["#CE1126", "#FCD116", "#006B3F"],
    stripe: "horizontal",
    placeholder: "24 123 4567",
    national: 9,
  },
  {
    code: "LR",
    name: "Liberia",
    dial: "+231",
    dialDigits: "231",
    flagColors: ["#BF0A30", "#FFFFFF", "#002868"],
    stripe: "horizontal",
    placeholder: "77 123 4567",
    national: [7, 9],
  },
  {
    code: "GN",
    name: "Guinea",
    dial: "+224",
    dialDigits: "224",
    flagColors: ["#CE1126", "#FCD116", "#009460"],
    stripe: "vertical",
    placeholder: "620 12 34 56",
    national: 9,
  },
  {
    code: "GM",
    name: "Gambia",
    dial: "+220",
    dialDigits: "220",
    flagColors: ["#CE1126", "#FFFFFF", "#0C1C8C"],
    stripe: "horizontal",
    placeholder: "301 2345",
    national: 7,
  },
  {
    code: "UK",
    name: "United Kingdom",
    dial: "+44",
    dialDigits: "44",
    flagColors: ["#012169", "#FFFFFF", "#C8102E"],
    stripe: "horizontal",
    placeholder: "7700 900123",
    national: 10,
  },
  {
    code: "US",
    name: "United States",
    dial: "+1",
    dialDigits: "1",
    flagColors: ["#B22234", "#FFFFFF", "#3C3B6E"],
    stripe: "horizontal",
    placeholder: "202 555 0123",
    national: 10,
  },
];

export const DEFAULT_COUNTRY = AUTH_COUNTRIES[0];

export function countryByCode(code: string | null | undefined): AuthCountry | null {
  if (!code) return null;
  const key = code.trim().toUpperCase();
  return AUTH_COUNTRIES.find((country) => country.code === key) ?? null;
}

export function countryByDial(dial: string | null | undefined): AuthCountry | null {
  if (!dial) return null;
  const digits = dial.trim().replace(/^\+/, "");
  return AUTH_COUNTRIES.find((country) => country.dialDigits === digits) ?? null;
}

export function flagGradient(country: AuthCountry): string {
  const [a, b, c] = country.flagColors;
  const dir = country.stripe === "vertical" ? "to right" : "to bottom";
  return `linear-gradient(${dir}, ${a} 0%, ${a} 33.33%, ${b} 33.33%, ${b} 66.66%, ${c} 66.66%, ${c} 100%)`;
}
