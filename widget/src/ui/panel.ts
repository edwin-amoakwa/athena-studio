import type { WidgetConfig, WidgetState } from '../types';
import type { Store } from '../state';
import { el } from '../utils/dom';
import { loadGeometry, saveGeometry } from '../utils/storage';
import type { Geometry } from '../utils/storage';
import { renderMessages } from './message-list';
import { PANEL_STYLES } from './styles';

export type Panel = {
  open: () => void;
  close: () => void;
  destroy: () => void;
};

const MARGIN = 16;
const MOBILE_BREAKPOINT = 640;

function isMobile(): boolean {
  return window.innerWidth <= MOBILE_BREAKPOINT;
}

function defaultGeometry(): Geometry {
  const width = Math.min(400, window.innerWidth - MARGIN * 2);
  const height = Math.min(600, window.innerHeight - MARGIN * 2);
  return {
    width,
    height,
    left: window.innerWidth - width - MARGIN,
    top: window.innerHeight - height - MARGIN,
    maximized: false,
  };
}

function clamp(geometry: Geometry): Geometry {
  const width = Math.min(geometry.width, window.innerWidth - MARGIN * 2);
  const height = Math.min(geometry.height, window.innerHeight - MARGIN * 2);
  return {
    ...geometry,
    width,
    height,
    left: Math.max(0, Math.min(geometry.left, window.innerWidth - width)),
    top: Math.max(0, Math.min(geometry.top, window.innerHeight - height)),
  };
}

export function renderPanel(
  config: WidgetConfig,
  store: Store<WidgetState>,
  onSubmit: (question: string) => void,
  titleId: string,
): Panel {
  const host = el('div');
  host.style.cssText =
    'all: initial; position: fixed; inset: 0; z-index: 2147483647; pointer-events: none;';
  const root = host.attachShadow({ mode: 'open' });

  const style = el('style');
  style.textContent = PANEL_STYLES;

  const dialog = el('dialog', {
    'aria-labelledby': titleId,
    style: `--athena-accent: ${config.accentColor}`,
  });
  const shell = el('div', { class: 'shell' });

  const header = el('header');
  header.append(el('h1', { id: titleId, title: config.windowTitle }, config.windowTitle));
  const expandButton = el('button', {
    type: 'button',
    'aria-label': 'Expand chat',
    title: 'Expand',
  }, '⤢');
  const closeButton = el('button', { type: 'button', 'aria-label': 'Close chat' }, '×');
  header.append(expandButton, closeButton);

  const conversation = el('div', { class: 'conversation', 'aria-live': 'polite' });

  const form = el('form');
  const textarea = el('textarea', {
    rows: '1',
    'aria-label': 'Your question',
    placeholder: config.placeholder,
  });
  const send = el('button', { type: 'submit', class: 'send', 'aria-label': 'Send question' }, '↑');
  form.append(textarea, send);

  const disclaimer = el(
    'p',
    { class: 'disclaimer' },
    'Athena may make mistakes. Review original sources before making important decisions.',
  );

  shell.append(header, conversation, form, disclaimer);
  dialog.append(shell);
  root.append(style, dialog);
  document.body.append(host);

  let geometry = clamp(loadGeometry(config.applicationId) ?? defaultGeometry());
  let restoreGeometry: Geometry | null = null;

  function applyGeometry(): void {
    if (isMobile()) {
      dialog.classList.add('maximized');
      Object.assign(dialog.style, { left: '0px', top: '0px', width: '100vw', height: '100dvh' });
      return;
    }
    const target = geometry.maximized
      ? {
          left: MARGIN,
          top: MARGIN,
          width: window.innerWidth - MARGIN * 2,
          height: window.innerHeight - MARGIN * 2,
        }
      : geometry;
    dialog.classList.toggle('maximized', geometry.maximized);
    Object.assign(dialog.style, {
      left: `${target.left}px`,
      top: `${target.top}px`,
      width: `${target.width}px`,
      height: `${target.height}px`,
    });
    expandButton.textContent = geometry.maximized ? '⤡' : '⤢';
    expandButton.setAttribute('aria-label', geometry.maximized ? 'Restore chat size' : 'Expand chat');
  }

  function persist(): void {
    saveGeometry(config.applicationId, geometry);
  }

  expandButton.addEventListener('click', () => {
    if (isMobile()) return;
    if (geometry.maximized) {
      geometry = clamp(restoreGeometry ?? defaultGeometry());
    } else {
      restoreGeometry = { ...geometry };
      geometry = { ...geometry, maximized: true };
    }
    applyGeometry();
    persist();
  });

  // Drag by the header; buttons inside it keep their own click behaviour.
  header.addEventListener('pointerdown', (event) => {
    if (isMobile() || geometry.maximized) return;
    if ((event.target as HTMLElement).closest('button')) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const originLeft = geometry.left;
    const originTop = geometry.top;
    header.setPointerCapture(event.pointerId);
    header.classList.add('dragging');

    const move = (moveEvent: PointerEvent) => {
      geometry = clamp({
        ...geometry,
        left: originLeft + (moveEvent.clientX - startX),
        top: originTop + (moveEvent.clientY - startY),
      });
      applyGeometry();
    };
    const up = () => {
      header.classList.remove('dragging');
      header.removeEventListener('pointermove', move);
      header.removeEventListener('pointerup', up);
      persist();
    };
    header.addEventListener('pointermove', move);
    header.addEventListener('pointerup', up);
  });

  // CSS `resize: both` gives the native grip; mirror the result back into stored geometry.
  const resizeObserver = new ResizeObserver(() => {
    if (!dialog.open || geometry.maximized || isMobile()) return;
    const rect = dialog.getBoundingClientRect();
    if (rect.width === geometry.width && rect.height === geometry.height) return;
    geometry = { ...geometry, width: rect.width, height: rect.height };
    persist();
  });
  resizeObserver.observe(dialog);

  const onWindowResize = () => {
    geometry = clamp(geometry);
    applyGeometry();
  };
  window.addEventListener('resize', onWindowResize);

  const submit = () => {
    const question = textarea.value.trim();
    if (!question || store.get().loading) return;
    textarea.value = '';
    onSubmit(question);
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });

  textarea.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  });

  // A non-modal dialog does not close itself on Escape.
  dialog.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      store.set({ open: false });
    }
  });

  closeButton.addEventListener('click', () => store.set({ open: false }));
  dialog.addEventListener('close', () => {
    if (store.get().open) store.set({ open: false });
  });

  const unsubscribe = store.subscribe((state) => {
    renderMessages(conversation, state.messages, state.loading, config);
    send.disabled = state.loading;
  });

  renderMessages(conversation, store.get().messages, store.get().loading, config);

  return {
    open() {
      if (!dialog.open) dialog.show();
      geometry = clamp(geometry);
      applyGeometry();
      textarea.focus();
    },
    close() {
      if (dialog.open) dialog.close();
    },
    destroy() {
      unsubscribe();
      resizeObserver.disconnect();
      window.removeEventListener('resize', onWindowResize);
      if (dialog.open) dialog.close();
      host.remove();
    },
  };
}
