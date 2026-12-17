import type { Observation } from "./observation.js";

export type InsightSeverity = "info" | "warning";

export interface VehicleInsight {
  id: string;
  severity: InsightSeverity;
  title: string;
  message: string;
  metric?: string;
  observedAt?: string;
  source?: string;
}

export interface InsightOptions {
  now?: Date;
  staleAfterMs?: number;
}

const DEFAULT_STALE_AFTER_MS = 15 * 60 * 1000;

export function evaluateVehicleInsights(
  observations: Observation[],
  options: InsightOptions = {},
): VehicleInsight[] {
  const now = options.now ?? new Date();
  const staleAfterMs = options.staleAfterMs ?? DEFAULT_STALE_AFTER_MS;
  const latestByMetric = new Map<string, Observation>();

  for (const observation of observations) {
    const previous = latestByMetric.get(observation.metric);
    if (!previous || Date.parse(observation.observedAt) > Date.parse(previous.observedAt)) {
      latestByMetric.set(observation.metric, observation);
    }
  }

  if (latestByMetric.size === 0) {
    return [{
      id: "no-data",
      severity: "info",
      title: "Нет данных автомобиля",
      message: "Подключите источник данных или добавьте показания вручную.",
    }];
  }

  const insights: VehicleInsight[] = [];
  const latest = [...latestByMetric.values()].sort(
    (a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt),
  );

  const simulatedCount = latest.filter((item) => item.quality === "simulated").length;
  if (simulatedCount > 0) {
    insights.push({
      id: "simulated-data",
      severity: "info",
      title: "Демонстрационные данные",
      message: "Часть показателей сгенерирована для демонстрации и не отражает фактическое состояние автомобиля.",
      source: "demo",
    });
  }

  for (const item of latest) {
    const timestamp = Date.parse(item.observedAt);
    const ageMs = now.getTime() - timestamp;

    if (!Number.isFinite(timestamp) || ageMs < 0) {
      insights.push({
        id: `invalid-time-${item.metric}`,
        severity: "warning",
        title: "Некорректное время измерения",
        message: `Для показателя «${item.metric}» получена дата из будущего или некорректная дата.`,
        metric: item.metric,
        observedAt: item.observedAt,
        source: item.source,
      });
      continue;
    }

    if (item.quality === "simulated") {
      continue;
    }

    if (item.quality === "estimated") {
      insights.push({
        id: `estimated-${item.metric}`,
        severity: "info",
        title: "Оценочное значение",
        message: `Показатель «${item.metric}» является расчётным. Учитывайте это при интерпретации данных.`,
        metric: item.metric,
        observedAt: item.observedAt,
        source: item.source,
      });
      continue;
    }

    if (item.quality === "invalid") {
      insights.push({
        id: `invalid-reading-${item.metric}`,
        severity: "warning",
        title: "Показание не прошло проверку",
        message: `Источник ${item.source} передал недостоверное показание «${item.metric}».`,
        metric: item.metric,
        observedAt: item.observedAt,
        source: item.source,
      });
      continue;
    }

    if (item.quality === "stale" || ageMs > staleAfterMs) {
      insights.push({
        id: `stale-${item.metric}`,
        severity: "warning",
        title: "Данные давно не обновлялись",
        message: `Последнее измерение «${item.metric}» получено более ${Math.round(staleAfterMs / 60000)} мин. назад или помечено источником как устаревшее.`,
        metric: item.metric,
        observedAt: item.observedAt,
        source: item.source,
      });
    }
  }

  if (insights.length === 0) {
    insights.push({
      id: "data-current",
      severity: "info",
      title: "Данные обновляются",
      message: "Последние полученные показания находятся в пределах установленного срока актуальности. Это не является полной диагностикой автомобиля.",
    });
  }

  return insights;
}
