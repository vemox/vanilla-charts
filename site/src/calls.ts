import * as charts from "@vemox/vanilla-charts";
import type { Call } from "../docs-kit/docs.js";
import { theme } from "../docs-kit/theme.js";
import { chartHost } from "./items.ts";

type ChartName = "LineChart" | "GradientBarChart" | "StepLineChart" | "LollipopChart" | "DonutChart";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SOURCES = ["Search", "Direct", "Social", "Mail"];

function call(name: ChartName, values: number[], labels: string[], yDomain?: [number, number]): Call {
  const rows = (data: number[]) => data.map((value, i) => ({ label: labels[i], value, y: value }));
  return {
    name,
    create: true,
    wide: true,
    args: [{ key: "data", type: "numbers", value: values, min: 0, max: 60 }],
    mount(parent, { data }: { data: number[] }) {
      const el = chartHost(parent);
      const chart = new charts[name](el, { theme: theme.scheme, header: false, yDomain, data: rows(data) });
      return {
        node: () => el.querySelector("canvas"),
        update: (next: { data: number[] }) => chart.setData(rows(next.data)),
        destroy() {
          chart.destroy();
          el.remove();
        },
      };
    },
  };
}

export const calls: Call[] = [
  call("LineChart", [12, 28, 19, 44, 31, 52], DAYS, [0, 60]),
  call("GradientBarChart", [18, 42, 27, 51, 33, 46], DAYS, [0, 60]),
  call("StepLineChart", [20, 20, 36, 36, 48, 30], DAYS, [0, 60]),
  call("LollipopChart", [50, 38, 31, 22, 17, 9], DAYS),
  call("DonutChart", [42, 27, 18, 9], SOURCES),
];
