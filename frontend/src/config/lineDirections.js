// Keyed by lines.id (one row per direction): { destination: locationId, via: locationId | null }.
// A key replaces the computed destination/via for that line; via: null hides the "preko" line.
export const LINE_DIRECTION_OVERRIDES = {};
