/** Elements that already handle click + Enter/Space and are focusable on their own. */
const NATIVELY_INTERACTIVE = new Set(['BUTTON', 'A', 'INPUT', 'SUMMARY', 'SELECT', 'TEXTAREA']);

/**
 * Wires any host element — button, link, icon, menu item, plain div — to toggle the chat.
 * Non-interactive elements also get the keyboard and semantics a control needs, so a
 * <div> or <span> trigger stays reachable by keyboard and screen reader.
 */
export function bindTrigger(element: HTMLElement, toggle: () => void): () => void {
  const added: string[] = [];
  const setIfAbsent = (name: string, value: string) => {
    if (!element.hasAttribute(name)) {
      element.setAttribute(name, value);
      added.push(name);
    }
  };

  const onClick = (event: Event) => {
    event.preventDefault();
    toggle();
  };
  element.addEventListener('click', onClick);
  setIfAbsent('aria-haspopup', 'dialog');
  element.setAttribute('aria-expanded', 'false');

  let onKeydown: ((event: KeyboardEvent) => void) | null = null;
  if (!NATIVELY_INTERACTIVE.has(element.tagName)) {
    setIfAbsent('role', 'button');
    setIfAbsent('tabindex', '0');
    onKeydown = (event: KeyboardEvent) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        toggle();
      }
    };
    element.addEventListener('keydown', onKeydown);
  }

  return () => {
    element.removeEventListener('click', onClick);
    if (onKeydown) element.removeEventListener('keydown', onKeydown);
    element.removeAttribute('aria-expanded');
    added.forEach((name) => element.removeAttribute(name));
  };
}
