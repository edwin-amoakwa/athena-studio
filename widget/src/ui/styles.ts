export const BUTTON_STYLES = `
  :host { all: initial; }
  .athena-button {
    display: inline-flex; align-items: center; gap: 8px;
    font: 500 15px/1.2 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    padding: 12px 20px; border: none; border-radius: 999px; cursor: pointer;
    background: var(--athena-accent); color: #fff;
    box-shadow: 0 4px 14px rgba(15, 23, 42, 0.18);
  }
  .athena-button:hover { filter: brightness(1.08); }
  .athena-button:focus-visible { outline: 3px solid var(--athena-accent); outline-offset: 3px; }
  .athena-button-mark {
    display: inline-flex; align-items: center; justify-content: center;
    width: 22px; height: 22px; border-radius: 50%;
    background: rgba(255, 255, 255, 0.22); font-size: 13px;
  }
`;

export const PANEL_STYLES = `
  :host { all: initial; }
  dialog {
    position: absolute; margin: 0; padding: 0; inset: auto;
    max-width: none; max-height: none; min-width: 300px; min-height: 320px;
    border: none; border-radius: 16px; pointer-events: auto;
    font: 400 15px/1.5 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    color: #0f172a; background: #fff;
    overflow: hidden; resize: both;
    box-shadow: 0 24px 60px rgba(15, 23, 42, 0.28);
  }
  dialog.maximized { resize: none; }
  .shell { display: flex; flex-direction: column; height: 100%; }
  header {
    display: flex; align-items: center; gap: 8px;
    padding: 14px 16px; background: var(--athena-accent); color: #fff;
    cursor: grab; touch-action: none; user-select: none;
  }
  header.dragging { cursor: grabbing; }
  /* min-width:0 lets the flex child shrink so a long windowTitle ellipsises
     instead of wrapping and growing the header. Full text is in the title attribute. */
  header h1 { flex: 1; min-width: 0; margin: 0; font-size: 16px; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  header button {
    display: flex; align-items: center; justify-content: center; flex: none;
    width: 30px; height: 30px; border: none; border-radius: 50%; cursor: pointer;
    background: rgba(255, 255, 255, 0.18); color: #fff; font-size: 15px; line-height: 1;
  }
  header button:hover { background: rgba(255, 255, 255, 0.3); }
  .conversation { flex: 1; overflow-y: auto; padding: 18px; display: flex; flex-direction: column; gap: 12px; }
  .welcome { margin: 0; color: #64748b; font-size: 14px; }
  .bubble { max-width: min(85%, 640px); padding: 10px 14px; border-radius: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }
  .bubble.question { align-self: flex-end; background: var(--athena-accent); color: #fff; border-bottom-right-radius: 4px; }
  .bubble.answer { align-self: flex-start; background: #f1f5f9; border-bottom-left-radius: 4px; }
  .bubble.error { background: #fef2f2; color: #b91c1c; }
  .thinking { align-self: flex-start; color: #64748b; font-size: 14px; }
  form { display: flex; gap: 8px; align-items: flex-end; padding: 14px; border-top: 1px solid #e2e8f0; }
  textarea {
    flex: 1; resize: none; font: inherit; color: inherit; padding: 10px 12px;
    border: 1px solid #cbd5f5; border-radius: 12px; background: #fff;
  }
  textarea:focus-visible { outline: 2px solid var(--athena-accent); outline-offset: 1px; }
  .send {
    width: 40px; height: 40px; flex: none; border: none; border-radius: 50%; cursor: pointer;
    background: var(--athena-accent); color: #fff; font-size: 17px;
  }
  .send:disabled { opacity: 0.5; cursor: not-allowed; }
  .disclaimer { margin: 0; padding: 0 14px 12px; color: #94a3b8; font-size: 12px; text-align: center; }
  @media (max-width: 640px) {
    dialog { border-radius: 0; resize: none; }
    header { cursor: default; }
  }
`;
