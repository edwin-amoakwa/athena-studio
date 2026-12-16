import { renderMarkdown } from './markdown';

describe('renderMarkdown', () => {
  it('renders headings and nested lists instead of showing ### and dashes', () => {
    const html = renderMarkdown([
      '### Multiple Choice Questions (5 questions)',
      '1. Which of the following is an example of an input device?',
      '   - A) Keyboard',
      '   - B) Monitor',
    ].join('\n'));

    expect(html).toContain('<h3>Multiple Choice Questions (5 questions)</h3>');
    expect(html).toContain('<ol>');
    expect(html).toContain('<li>A) Keyboard</li>');
    expect(html).not.toContain('###');
  });

  it('renders bold text and tables', () => {
    expect(renderMarkdown('**Answer:** A')).toContain('<strong>Answer:</strong>');
    expect(renderMarkdown('| Q | Answer |\n|---|---|\n| 1 | A |')).toContain('<table>');
  });

  it('shows raw HTML from the model as text, never as markup', () => {
    const html = renderMarkdown('Hello <img src=x onerror="alert(1)"> <script>alert(1)</script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<script');
    expect(html).toContain('&lt;script&gt;');
  });

  it('neutralises javascript: links and opens safe links in a new tab', () => {
    expect(renderMarkdown('[click](javascript:alert(1))')).toContain('href="#"');
    const safe = renderMarkdown('[site](https://example.com)');
    expect(safe).toContain('href="https://example.com"');
    expect(safe).toContain('rel="noopener noreferrer"');
  });

  it('returns an empty string for empty input', () => {
    expect(renderMarkdown('')).toBe('');
    expect(renderMarkdown(undefined)).toBe('');
  });
});
