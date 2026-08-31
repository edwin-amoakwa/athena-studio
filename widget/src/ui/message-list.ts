import type { Message, WidgetConfig } from '../types';
import { el } from '../utils/dom';

export function renderMessages(
  container: HTMLElement,
  messages: Message[],
  loading: boolean,
  config: WidgetConfig,
): void {
  container.replaceChildren();

  if (!messages.length && !loading) {
    container.append(el('p', { class: 'welcome' }, config.welcomeMessage));
    return;
  }

  for (const message of messages) {
    const classes = ['bubble', message.role, message.error ? 'error' : ''].filter(Boolean).join(' ');
    container.append(el('div', { class: classes }, message.text));
  }

  if (loading) {
    container.append(el('div', { class: 'thinking' }, 'Thinking…'));
  }

  container.scrollTop = container.scrollHeight;
}
