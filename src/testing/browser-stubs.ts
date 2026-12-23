/** jsdom has no popover API, ResizeObserver or checkVisibility: small stand-ins so the UI controls can run in unit tests. */
export function installBrowserStubs() {
  const P = HTMLElement.prototype as any;
  if (P.showPopover) return;
  const open = new WeakSet<Element>();
  const fire = (el: HTMLElement, newState: string) => el.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
  P.showPopover = function () { open.add(this); fire(this, 'open'); };
  P.hidePopover = function () { open.delete(this); fire(this, 'closed'); };
  P.togglePopover = function () { open.has(this) ? this.hidePopover() : this.showPopover(); };
  P.checkVisibility = function () { return this.isConnected; };
  P.scrollIntoView ??= () => {};
  const matches = Element.prototype.matches;
  (Element.prototype as any).matches = function (s: string) { return s === ':popover-open' ? open.has(this) : matches.call(this, s); };
  (globalThis as any).ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };
}
