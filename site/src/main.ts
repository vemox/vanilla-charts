import "./styles.ts";
import { createDocs } from "../docs-kit/docs.js";
import { content } from "./content.ts";
import config from "./docs.config.ts";
import { startCharts } from "./studio/paint.ts";

startCharts();
createDocs(config, content);
