import { ChartBase } from "./chart-base.ts";
import { Engine } from "./engine.ts";
import { CHART_REGISTRY } from "./registry.ts";

/** What `runDiagnostics` found: how many charts ran, which failed, and how many were left behind. */
export interface DiagnosticReport {
  ok: boolean;
  count: number;
  failed: string[];
  leaked: number;
  mountMs: number;
}

/**
 * Instantiate every registered chart against a real canvas, render, resize,
 * hover, clear, and destroy. Safe to call from the browser only.
 */
export async function runDiagnostics(): Promise<DiagnosticReport> {
  const before = Engine.charts.length;
  const host = document.createElement("div");
  host.style.cssText = "position:fixed;left:0;top:0;width:720px;opacity:0;pointer-events:none;z-index:1;";
  document.body.appendChild(host);
  const failed: string[] = [];
  const started = performance.now();
  const previous = Engine.onError;
  const previousDebug = Engine.debug;
  Engine.debug = true;
  Engine.onError = (error, _chart, phase) => {
    const message = error instanceof Error ? error.message : String(error);
    failed.push(`${phase}: ${message}`);
  };
  try {
    for (const entry of CHART_REGISTRY) {
      const slot = document.createElement("div");
      slot.style.cssText = "width:680px;height:320px;";
      host.appendChild(slot);
      let chart: ChartBase | null = null;
      const mark = failed.length;
      try {
        chart = new entry.Ctor(slot, { sample: true }) as unknown as ChartBase;
        chart.visible = true;
        chart.resize();
        chart.update();
        await frame();
        await frame();
        const canvas = slot.querySelector("canvas");
        if (!canvas) throw new Error("missing canvas");
        canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 140, clientY: 90, bubbles: true }));
        chart.setData([]);
        chart.visible = true;
        canvas.dispatchEvent(new PointerEvent("pointermove", { clientX: 180, clientY: 110, bubbles: true }));
        chart.setTheme("light");
        chart.resize();
        await frame();
        chart.setTheme("dark");
        chart.resize();
        await frame();
      } catch (error) {
        failed.push(`${entry.className}: ${error instanceof Error ? error.message : String(error)}`);
      } finally {
        if (failed.length > mark) {
          for (let i = mark; i < failed.length; i++) {
            if (!failed[i].startsWith(entry.className)) failed[i] = `${entry.className} ${failed[i]}`;
          }
        }
        try {
          chart?.destroy();
        } catch (error) {
          failed.push(
            `${entry.className} destroy: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
        slot.remove();
      }
    }
  } finally {
    Engine.onError = previous;
    Engine.debug = previousDebug;
    host.remove();
  }
  const leaked = Engine.charts.length - before;
  if (leaked !== 0) failed.push(`leaked ${leaked} chart(s) after destroy`);
  return {
    ok: failed.length === 0,
    count: CHART_REGISTRY.length,
    failed,
    leaked,
    mountMs: Math.round(performance.now() - started),
  };
}

function frame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => resolve());
  });
}
