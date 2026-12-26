import { fillFacts } from "./lib/facts.js";
import { CHART_REGISTRY, Engine } from "@vemox/vanilla-charts";
import "./components/app-icon.js";
import { mountMotion } from "./lib/charts.js";
import { find } from "./lib/dom.js";
import { mountTheme } from "./lib/theme.js";
import { mountCatalogue } from "./sections/catalogue.js";
import { mountHero } from "./sections/hero.js";
import { mountLegend } from "./sections/legend.js";
import { mountSearch } from "./sections/search.js";
import { mountSheet } from "./sections/sheet.js";
import { mountSpeed } from "./sections/speed.js";
import { mountTheming } from "./sections/theming.js";
import { mountUse } from "./sections/use.js";

fillFacts();
for (const el of document.querySelectorAll("[data-count]")) el.textContent = String(CHART_REGISTRY.length);

Engine.init();
mountTheme();
mountMotion(find("[data-motion-toggle]"));
mountHero();
const open = mountSheet();
mountCatalogue(open);
mountSearch(open);
mountLegend();
mountTheming();
mountSpeed();
mountUse();
