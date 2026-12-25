# Local development. Needs Node, make, and watchexec (https://github.com/watchexec/watchexec).
#
#   make dev      the GitHub Pages site on http://localhost:5173, running the charts in src/
#
# Save a file in src/, site/, or docs/ and the page updates. Ctrl+C stops everything.

.DEFAULT_GOAL := dev
.PHONY: dev server watch test preview

# The page and the checks, side by side.
dev: node_modules
	$(if $(shell watchexec --version),,$(error watchexec is missing: https://github.com/watchexec/watchexec#install))
	@$(MAKE) --no-print-directory -j2 server watch

# The page. Vite reloads it from src/. It reads name and version once, so a change there restarts it.
server: node_modules
	watchexec --restart --watch package.json --watch jsr.json -- npm run site

# After a change in src/: report type errors and renew src/styles.ts and docs/charts.md.
watch: node_modules
	watchexec --on-busy-update queue --watch src --exts ts,css --ignore src/styles.ts -- npm run refresh

test: node_modules
	npm test

# The site as GitHub Pages serves it.
preview: node_modules
	npm run site:build
	npm run site:preview

node_modules:
	npm install --no-package-lock
