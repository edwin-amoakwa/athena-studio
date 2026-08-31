import type { WidgetConfig } from '../types';
import { el } from '../utils/dom';
import { BUTTON_STYLES } from './styles';

export function renderButton(
  root: ShadowRoot,
  config: WidgetConfig,
  onToggle: () => void,
): HTMLButtonElement {
  const style = el('style');
  style.textContent = BUTTON_STYLES;

  const button = el('button', {
    type: 'button',
    class: 'athena-button',
    'aria-haspopup': 'dialog',
    'aria-expanded': 'false',
    style: `--athena-accent: ${config.accentColor}`,
  });
  button.append(el('span', { class: 'athena-button-mark', 'aria-hidden': 'true' }, '✦'));
  button.append(el('span', {}, config.buttonLabel));
  button.addEventListener('click', onToggle);

  root.append(style, button);
  return button;
}
