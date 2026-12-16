import { Marked } from 'marked';

/**
 * Renders Athena's answers (Markdown written by the LLM) to HTML.
 *
 * Model output is untrusted, so any raw HTML it contains is shown as text instead of
 * being rendered. Angular's [innerHTML] sanitizer then strips anything unsafe that is left.
 */
const markdown = new Marked({
  gfm: true,     // tables, ~~strikethrough~~, autolinks
  breaks: true,  // a single newline is a line break, as the model writes it
  renderer: {
    html: ({ text }) => escapeHtml(text),
    link: ({ href, text }) => {
      const safe = /^(https?:|mailto:)/i.test(href) ? href : '#';
      return `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
    },
  },
});

export function renderMarkdown(text: string | null | undefined): string {
  if (!text) return '';
  return markdown.parse(text, { async: false }) as string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
