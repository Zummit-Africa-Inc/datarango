import { describe, expect, it } from "vitest";

import { typedLength, typedText } from "./use-typed";

describe("typedLength", () => {
  it("types steadily, faster with more waiting, and never past the end", () => {
    expect(typedLength(0, 20, 100)).toBe(8);
    expect(typedLength(0, 1000, 100)).toBe(150);
    expect(typedLength(18, 20, 1000)).toBe(20);
  });

  it("finishes a long answer in a few seconds", () => {
    let shown = 0;
    let ms = 0;
    for (; shown < 2000; ms += 16) shown = typedLength(shown, 2000, 16);
    expect(ms).toBeLessThan(4000);
  });
});

describe("typedText", () => {
  it("closes bold and code that are half typed", () => {
    expect(typedText("a **bold** b", 7)).toBe("a **bol**");
    expect(typedText("a **bold** b", 4)).toBe("a ");
    expect(typedText("a **bold** b", 9)).toBe("a **bold**");
    expect(typedText("use `df.head()` now", 9)).toBe("use `df.h`");
  });

  it("shows a link's words, never its half typed address", () => {
    const link = "see [Rules](/a/b) now";
    expect(typedText(link, 7)).toBe("see Ru");
    expect(typedText(link, 14)).toBe("see Rules");
    expect(typedText(link, 17)).toBe("see [Rules](/a/b)");
    expect(typedText("use `df[0]` now", 9)).toBe("use `df[0`");
  });

  it("holds back a formula or a table until it can be drawn", () => {
    expect(typedText("so $$x^2$$ is", 7)).toBe("so ");
    expect(typedText("so $$x^2$$ is", 11)).toBe("so $$x^2$$ ");
    expect(typedText("so\n$$\nx\n$$\nend", 8)).toBe("so\n");
    const table = "see\n| a | b |\n|---|---|\n| 1 | 2 |\n";
    expect(typedText(table, 9)).toBe("see\n");
    expect(typedText(table, 20)).toBe("see\n");
    expect(typedText(table, 27)).toBe("see\n| a | b |\n|---|---|\n| 1");
    expect(typedText("costs $5 or $10", 14)).toBe("costs $5 or $1");
  });

  it("leaves a code block's own text alone", () => {
    const code = "x\n```python\na ** b\n```\n";
    expect(typedText(code, 5)).toBe("x\n");
    expect(typedText(code, 16)).toBe("x\n```python\na **");
  });

  it("never splits an emoji, and ends with the whole text", () => {
    expect(typedText("hi 🎉!", 4)).toBe("hi ");
    expect(typedText("a **b", 5)).toBe("a **b");
  });
});
