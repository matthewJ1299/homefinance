export const SETTINGS_SECTIONS = [
  { key: "you", label: "You" },
  { key: "house", label: "House" },
  { key: "money", label: "Money and data" },
] as const;

export type SettingsSectionKey = (typeof SETTINGS_SECTIONS)[number]["key"];

export function toSettingsSection(value: unknown): SettingsSectionKey {
  return SETTINGS_SECTIONS.find((s) => s.key === value)?.key ?? "you";
}
