import { askPublic } from '../api';
import { createStore } from '../state';
import type { ContextParams, Message, WidgetConfig, WidgetInstance, WidgetState } from '../types';
import { AthenaApiError } from '../types';
import { getOrCreateId, loadTranscript, saveTranscript } from '../utils/storage';
import { uuid } from '../utils/uuid';
import { renderButton } from './button';
import { renderPanel } from './panel';

export function mount(target: HTMLElement, config: WidgetConfig): WidgetInstance {
  const activeConfig = { ...config };
  const userId = getOrCreateId(config.applicationId, 'userId');
  const sessionId = getOrCreateId(config.applicationId, 'sessionId');

  const store = createStore<WidgetState>({
    open: false,
    messages: loadTranscript(config.applicationId),
    loading: false,
    question: '',
  });

  const appendMessage = (message: Message) => {
    const messages = [...store.get().messages, message];
    store.set({ messages });
    saveTranscript(activeConfig.applicationId, messages);
  };

  const ask = async (question: string) => {
    appendMessage({ id: uuid(), role: 'question', text: question });
    store.set({ loading: true });

    try {
      const answer = await askPublic({ config: activeConfig, question, userId, sessionId });
      appendMessage({ id: uuid(), role: 'answer', text: answer });
    } catch (error) {
      const text =
        error instanceof AthenaApiError
          ? error.message
          : 'I could not retrieve an answer right now. Please try again.';
      appendMessage({ id: uuid(), role: 'answer', text, error: true });
    } finally {
      store.set({ loading: false });
    }
  };

  const buttonRoot = target.shadowRoot ?? target.attachShadow({ mode: 'open' });
  const button = renderButton(buttonRoot, activeConfig, () => store.set({ open: !store.get().open }));

  const panel = renderPanel(activeConfig, store, (question) => void ask(question), `athena-title-${uuid()}`);

  let wasOpen = false;
  const unsubscribe = store.subscribe((state) => {
    if (state.open === wasOpen) return;
    wasOpen = state.open;
    button.setAttribute('aria-expanded', String(state.open));
    if (state.open) {
      panel.open();
    } else {
      panel.close();
      button.focus();
    }
  });

  return {
    open: () => store.set({ open: true }),
    close: () => store.set({ open: false }),
    setContextParams: (params: ContextParams) => {
      activeConfig.contextParams = params;
    },
    destroy: () => {
      unsubscribe();
      panel.destroy();
      buttonRoot.replaceChildren();
      target.removeAttribute('data-athena-widget-mounted');
    },
  };
}
