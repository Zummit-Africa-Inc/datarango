import { NextIntlClientProvider } from "next-intl";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { Markdown } from "./markdown";

const render = (children: string) =>
  renderToStaticMarkup(
    createElement(
      NextIntlClientProvider,
      {
        locale: "en",
        timeZone: "UTC",
        messages: { chatbot: { copy: "Copy", copied: "Copied" } },
      } as never,
      createElement(Markdown, { children }),
    ),
  );

describe("Markdown", () => {
  it("colours code by its language", () => {
    const html = render("```python\ndef mae(y):\n    return 1  # one\n```");
    expect(html).toContain('<span class="token keyword">def</span>');
    expect(html).toContain('<span class="token comment"># one</span>');
    expect(html).toContain('aria-label="Copy"');
  });

  it("shows code without a known language as it is", () => {
    expect(render("```\na < b\n```")).toContain("a &lt; b</code>");
    expect(render("```whatever\nx = 1\n```")).toContain("x = 1</code>");
  });

  it("keeps inline code, tables and task lists", () => {
    expect(render("use `df.head()`")).toMatch(/<code[^>]*>df\.head\(\)<\/code>/);
    expect(render("| a | b |\n|---|---|\n| 1 | 2 |")).toMatch(/<td[^>]*>1<\/td>/);
    expect(render("- [x] done")).toContain('type="checkbox"');
  });

  it("never turns html into markup", () => {
    expect(render("```html\n<script>x</script>\n```")).not.toContain("<script>");
    expect(render("<img src=x onerror=y>")).not.toContain("<img");
  });
});
