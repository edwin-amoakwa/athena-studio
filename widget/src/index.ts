import { buildConfig } from './config';
import type { WidgetInstance, WidgetOptions } from './types';
import { mount } from './ui/mount';

const MOUNTED_ATTRIBUTE = 'data-athena-widget-mounted';
const instances = new WeakMap<HTMLElement, WidgetInstance>();

function resolve(value: string | HTMLElement, label: string): HTMLElement | null {
  if (value instanceof HTMLElement) return value;
  const found = document.querySelector(value);
  if (found instanceof HTMLElement) return found;
  console.error(`[AthenaWidget] No element matched ${label} selector "${value}".`);
  return null;
}

function mountElement(element: HTMLElement, options: WidgetOptions = {}): WidgetInstance | null {
  const existing = instances.get(element);
  if (existing) {
    console.warn('[AthenaWidget] Target already initialized; ignoring duplicate init() call.');
    return existing;
  }

  const config = buildConfig(element, options);
  if (!config) return null;

  const instance = mount(config, { target: element });
  instances.set(element, instance);
  element.setAttribute(MOUNTED_ATTRIBUTE, 'true');
  return instance;
}

/**
 * Three ways to mount:
 *   target  — the widget renders its own button into that element
 *   trigger — an existing host element (any element) toggles the chat on click
 *   neither — headless; drive the returned open()/close()/toggle() yourself
 */
function init(options: WidgetOptions): WidgetInstance | null {
  if (options.target !== undefined) {
    const element = resolve(options.target, 'target');
    return element ? mountElement(element, options) : null;
  }

  let trigger: HTMLElement | null = null;
  if (options.trigger !== undefined) {
    trigger = resolve(options.trigger, 'trigger');
    if (!trigger) return null;
  }

  const config = buildConfig(null, options);
  if (!config) return null;
  return mount(config, { trigger });
}

function scan(): void {
  document
    .querySelectorAll<HTMLElement>(`[data-athena-widget]:not([${MOUNTED_ATTRIBUTE}])`)
    .forEach((element) => mountElement(element));
}

const api = { init, scan };

declare global {
  interface Window {
    AthenaWidget?: typeof api;
  }
}

if (window.AthenaWidget) {
  console.warn('[AthenaWidget] Already loaded on this page; skipping duplicate script include.');
} else {
  window.AthenaWidget = api;
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scan, { once: true });
  } else {
    scan();
  }
}

export default api;
