import { codeBlock, type Lang } from "../lib/code.js";
import { find, h } from "../lib/dom.js";

const EXAMPLES: ReadonlyArray<{ name: string; lang: Lang; source: string }> = [
  {
    name: "Install",
    lang: "sh",
    source: `# npm, pnpm, yarn, or bun
npm install @vemox/vanilla-charts

# JSR
npx jsr add ${__JSR__}`,
  },
  {
    name: "Draw a chart",
    lang: "ts",
    source: `import { LineChart } from "@vemox/vanilla-charts";
import "@vemox/vanilla-charts/style.css";

const chart = new LineChart(document.querySelector("#sales"), {
  title: "Sales",
  theme: "light",
  series: ["Online", "Store"],
  data: [
    { label: "Mon", values: [12, 18] },
    { label: "Tue", values: [14, 11] },
    { label: "Wed", values: [19, 16] },
  ],
});`,
  },
  {
    name: "Import just one",
    lang: "ts",
    source: `// Only this chart and the shared core reach your bundle.
import { SankeyChart } from "@vemox/vanilla-charts/charts/sankey-chart";
import "@vemox/vanilla-charts/style.css";

new SankeyChart(element, {
  data: [
    { source: "Search", target: "Signup", value: 40 },
    { source: "Social", target: "Signup", value: 12 },
    { source: "Social", target: "Bounce", value: 31 },
  ],
});`,
  },
  {
    name: "Stream rows",
    lang: "ts",
    source: `const socket = new WebSocket("wss://example.com/ticks");

socket.onmessage = (event) => {
  // Queued, then applied once per frame, however many messages arrive.
  chart.appendData(JSON.parse(event.data), {
    mode: "rolling",
    maxPoints: 100_000,
  });
};`,
  },
  {
    name: "A hundred million rows",
    lang: "ts",
    source: `// One Float32Array for each series instead of one object for each row.
const chart = new LineChart(element, {
  zoom: true,
  arrays: { y: values, start: Date.UTC(2026, 0, 1), step: 1000, time: true },
});

// Drag, Ctrl or ⌘ and the wheel, pinch, or + − 0. Or from code:
chart.zoomTo(2_000_000, 2_500_000);
chart.resetZoom();

// On a phone: only the index in memory, and the rows read when they come into view.
chart.setArrays({ index, read: (from, to) => loadRows(from, to) });`,
  },
  {
    name: "Turn motion off",
    lang: "ts",
    source: `import { Engine, LineChart } from "@vemox/vanilla-charts";

// Every chart on the page.
Engine.animation = false;

// One chart, or your own durations in milliseconds.
new LineChart(element, { data, animation: false });
new LineChart(element, { data, animation: { enter: 300, update: 200, hover: 80 } });`,
  },
  {
    name: "Style it in CSS",
    lang: "css",
    source: `.dashboard {
  --charts-background: var(--surface);
  --charts-foreground: var(--text);
  --charts-series-1: oklch(0.72 0.14 185);
  --charts-series-2: oklch(0.78 0.13 80);
  --charts-line-width: 1.5px;
  --charts-hover-opacity: 0.6;
  --charts-enter-duration: 300ms;
}`,
  },
  {
    name: "Clean up",
    lang: "ts",
    source: `// Removes the listeners, the canvas, and the chart's hold on your rows.
chart.destroy();`,
  },
];

export function mountUse(): void {
  const tabs = find("[data-tabs]");
  const panel = find("[data-tab-panel]");
  const code = codeBlock("", "ts");
  panel.id = "use-panel";
  panel.append(code.el);
  const buttons = EXAMPLES.map(({ name }, index) =>
    h("button", { class: "use__tab", type: "button", role: "tab", id: `use-tab-${index}`, "aria-controls": "use-panel", onclick: () => select(index) }, name),
  );
  tabs.append(...buttons);

  function select(index: number, focus = false): void {
    buttons.forEach((button, i) => {
      button.setAttribute("aria-selected", String(i === index));
      button.tabIndex = i === index ? 0 : -1;
    });
    if (focus) buttons[index].focus();
    panel.setAttribute("aria-labelledby", `use-tab-${index}`);
    code.set(EXAMPLES[index].source, EXAMPLES[index].lang);
  }

  const wide = matchMedia("(width >= 64rem)");
  const orient = () => tabs.setAttribute("aria-orientation", wide.matches ? "vertical" : "horizontal");
  wide.addEventListener("change", orient);
  orient();
  tabs.addEventListener("keydown", (event) => {
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    const last = buttons.length - 1;
    const to =
      event.key === "ArrowDown" || event.key === "ArrowRight" ? (at === last ? 0 : at + 1)
      : event.key === "ArrowUp" || event.key === "ArrowLeft" ? (at === 0 ? last : at - 1)
      : event.key === "Home" ? 0
      : event.key === "End" ? last
      : -1;
    if (to < 0) return;
    event.preventDefault();
    select(to, true);
  });
  select(1);
}
