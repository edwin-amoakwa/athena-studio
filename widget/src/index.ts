import { buildConfig } from './config';
import type { WidgetInstance, WidgetOptions } from './types';
import { mount } from './ui/mount';

const MOUNTED_ATTRIBUTE = 'data-athena-widget-mounted';
const instances = new WeakMap<HTMLElement, WidgetInstance>();

function mountElement(element: HTMLElement, options: WidgetOptions = {}): WidgetInstance | null {
  const existing = instances.get(element);
  if (existing) {
    console.warn('[AthenaWidget] Target already initialized; ignoring duplicate init() call.');
    return existing;
  }

  const config = buildConfig(element, options);
  if (!config) return null;

  const instance = mount(element, config);
  instances.set(element, instance);
  element.setAttribute(MOUNTED_ATTRIBUTE, 'true');
  return instance;
}

function resolveTarget(target: string | HTMLElement | undefined): HTMLElement | null {
  if (target instanceof HTMLElement) return target;
  if (typeof target === 'string') {
    const found = document.querySelector(target);
    if (found instanceof HTMLElement) return found;
    console.error(`[AthenaWidget] No element matched target selector "${target}".`);
    return null;
  }
  console.error('[AthenaWidget] init() requires a "target" selector or element.');
  return null;
}

function init(options: WidgetOptions): WidgetInstance | null {
  const element = resolveTarget(options.target);
  return element ? mountElement(element, options) : null;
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
