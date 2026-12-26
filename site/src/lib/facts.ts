/** Version and addresses from package.json, so the page never disagrees with the release. */
export function fillFacts(): void {
  const menu = document.querySelector<HTMLElement>("[data-menu]");
  menu?.addEventListener("click", (event) => {
    if ((event.target as Element).closest("a") && menu.matches(":popover-open")) menu.hidePopover();
  });
  for (const el of document.querySelectorAll("[data-version]")) el.textContent = `v${__VERSION__}`;
  for (const el of document.querySelectorAll<HTMLAnchorElement>("[data-repo]")) el.href = __REPO__;
  for (const el of document.querySelectorAll<HTMLAnchorElement>("[data-npm]")) el.href = `https://www.npmjs.com/package/${__PACKAGE__}`;
  for (const el of document.querySelectorAll<HTMLAnchorElement>("[data-jsr]")) el.href = `https://jsr.io/${__JSR__}`;
}
