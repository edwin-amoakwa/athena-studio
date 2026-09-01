import type { ContextParams, WidgetConfig, WidgetOptions } from './types';
import { DEFAULT_API_BASE_URL } from './api';

const DEFAULTS: Omit<WidgetConfig, 'applicationId'> = {
  contextParams: {},
  buttonText: 'Ask Athena',
  windowTitle: 'Ask Athena',
  welcomeMessage: 'Ask a question and I will answer from this organisation’s documents.',
  placeholder: 'Ask a question…',
  accentColor: '#4338ca',
  useMemory: false,
  apiBaseUrl: DEFAULT_API_BASE_URL,
};

function isPlainObject(value: unknown): value is ContextParams {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseContextParams(raw: string | null): ContextParams {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      console.warn('[AthenaWidget] data-context-params must be a JSON object; ignoring it.');
      return {};
    }
    return parsed;
  } catch (error) {
    console.error('[AthenaWidget] data-context-params is not valid JSON:', error);
    return {};
  }
}

function attr(element: HTMLElement | null, name: string): string | null {
  const value = element?.getAttribute(name) ?? null;
  return value && value.trim() ? value.trim() : null;
}

/** Explicit init() options win; unspecified fields fall back to the element's data-* attributes, then defaults. */
export function buildConfig(element: HTMLElement | null, options: WidgetOptions = {}): WidgetConfig | null {
  const applicationId = (options.applicationId ?? attr(element, 'data-application-id') ?? '').trim();
  if (!applicationId) {
    console.error('[AthenaWidget] "applicationId" is required — the widget was not rendered.');
    return null;
  }

  let contextParams = DEFAULTS.contextParams;
  if (options.contextParams !== undefined) {
    if (isPlainObject(options.contextParams)) {
      contextParams = options.contextParams;
    } else {
      console.warn('[AthenaWidget] "contextParams" must be a plain object; ignoring it.');
    }
  } else {
    contextParams = parseContextParams(element?.getAttribute('data-context-params') ?? null);
  }

  const useMemoryAttr = attr(element, 'data-use-memory');

  return {
    applicationId,
    contextParams,
    buttonText: options.buttonText ?? attr(element, 'data-button-text') ?? DEFAULTS.buttonText,
    windowTitle: options.windowTitle ?? attr(element, 'data-window-title') ?? DEFAULTS.windowTitle,
    welcomeMessage:
      options.welcomeMessage ?? attr(element, 'data-welcome-message') ?? DEFAULTS.welcomeMessage,
    placeholder: options.placeholder ?? attr(element, 'data-placeholder') ?? DEFAULTS.placeholder,
    accentColor: options.accentColor ?? attr(element, 'data-accent-color') ?? DEFAULTS.accentColor,
    useMemory: options.useMemory ?? useMemoryAttr === 'true',
    apiBaseUrl: (options.apiBaseUrl ?? DEFAULTS.apiBaseUrl).replace(/\/+$/, ''),
  };
}
