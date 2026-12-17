import type { DriverPreference, PreferenceSignal } from "./driver-profile.js";

export interface LearningOptions {
  now?: Date;
  windowMs?: number;
  minimumSamples?: number;
  minimumConfidence?: number;
  learningEnabled?: boolean;
}

const DEFAULT_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

function sameValue(a: string | number | boolean, b: string | number | boolean): boolean {
  return typeof a === typeof b && a === b;
}

/** Infer only repeated, consistent choices. Manual preferences always win. */
export function inferPreferences(
  signals: PreferenceSignal[],
  existing: DriverPreference[],
  options: LearningOptions = {},
): DriverPreference[] {
  if (options.learningEnabled === false) return [];

  const now = options.now ?? new Date();
  const windowMs = options.windowMs ?? DEFAULT_WINDOW_MS;
  const minimumSamples = options.minimumSamples ?? 3;
  const minimumConfidence = options.minimumConfidence ?? 0.6;
  const inferred: DriverPreference[] = [];
  const keys = new Set(signals.map((signal) => signal.key));

  for (const key of keys) {
    const current = existing.find((item) => item.key === key);
    if (current?.source === "manual") continue;

    const candidates = signals
      .filter((signal) => signal.key === key && !signal.explicit)
      .filter((signal) => {
        const timestamp = Date.parse(signal.observedAt);
        return Number.isFinite(timestamp) && timestamp <= now.getTime() &&
          now.getTime() - timestamp <= windowMs;
      })
      .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));

    if (candidates.length < minimumSamples) continue;
    const winner = candidates[0];
    if (!winner) continue;
    const matching = candidates.filter((signal) => sameValue(signal.value, winner.value));
    const confidence = matching.length / candidates.length;
    if (matching.length < minimumSamples || confidence < minimumConfidence) continue;

    inferred.push({
      key,
      category: winner.category,
      value: winner.value,
      source: "inferred",
      confidence: Number(confidence.toFixed(3)),
      sampleCount: matching.length,
      updatedAt: winner.observedAt,
      enabled: true,
    });
  }
  return inferred;
}
