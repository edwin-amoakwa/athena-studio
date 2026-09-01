export type Message = {
  id: string;
  role: 'question' | 'answer';
  text: string;
  error?: boolean;
};

export type WidgetState = {
  open: boolean;
  messages: Message[];
  loading: boolean;
  question: string;
};

export type ContextParams = Record<string, unknown>;

export type WidgetConfig = {
  applicationId: string;
  contextParams: ContextParams;
  buttonText: string;
  windowTitle: string;
  welcomeMessage: string;
  placeholder: string;
  accentColor: string;
  useMemory: boolean;
  apiBaseUrl: string;
};

export type WidgetOptions = Partial<Omit<WidgetConfig, 'applicationId'>> & {
  applicationId?: string;
  /** Element to render the widget's own button into. */
  target?: string | HTMLElement;
  /** Any existing element whose click should toggle the chat, when the host supplies its own UI. */
  trigger?: string | HTMLElement;
};

export type WidgetInstance = {
  open: () => void;
  close: () => void;
  toggle: () => void;
  isOpen: () => boolean;
  destroy: () => void;
  setContextParams: (params: ContextParams) => void;
};

export class AthenaApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'AthenaApiError';
    this.status = status;
  }
}
