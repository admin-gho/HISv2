/**
 * Small toast message, replaces MatSnackBar.open(): ghoToast('Saved', 'success')
 * Adds itself to <body> and removes itself; no host component needed.
 */
export type GhoToastKind = 'info' | 'success' | 'warning' | 'error';

export function ghoToast(message: string, kind: GhoToastKind = 'info', ms = 3500): void {
  if (typeof document === 'undefined' || !message) return;
  let stack = document.getElementById('gho-toasts');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'gho-toasts';
    stack.setAttribute('role', 'status');
    stack.setAttribute('aria-live', 'polite');
    Object.assign(stack.style, {
      position: 'fixed', inset: 'auto auto 24px 50%', margin: '0', padding: '0', border: '0', background: 'none', overflow: 'visible', transform: 'translateX(-50%)', zIndex: '3000',
      display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'center', pointerEvents: 'none',
      width: 'min(92vw, 480px)',
    } as CSSStyleDeclaration);
    stack.popover = 'manual';
    document.body.appendChild(stack);
  }
  const dot = { info: '#53b1fd', success: '#32d583', warning: '#fdb022', error: '#f97066' }[kind];
  const el = document.createElement('div');
  Object.assign(el.style, {
    display: 'flex', alignItems: 'center', gap: '10px', padding: '11px 16px', borderRadius: '10px',
    background: '#101828', color: '#fff', font: "500 13.5px 'Inter', system-ui, sans-serif",
    boxShadow: '0 12px 24px -6px rgba(16,24,40,.3)', pointerEvents: 'auto', maxWidth: '100%',
  } as CSSStyleDeclaration);
  const d = document.createElement('span');
  Object.assign(d.style, { width: '8px', height: '8px', borderRadius: '50%', background: dot, flex: 'none' } as CSSStyleDeclaration);
  const t = document.createElement('span');
  t.textContent = message;
  el.append(d, t);
  stack.appendChild(el);
  // re-open so the message is drawn above any dialog opened since
  if (stack.matches(':popover-open')) stack.hidePopover();
  stack.showPopover();
  setTimeout(() => { el.remove(); if (!stack.childElementCount) stack.hidePopover(); }, ms);
}
