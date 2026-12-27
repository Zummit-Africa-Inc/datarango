import { describe, expect, it } from "vitest";

import { tidyFormulas } from "./formulas";

describe("tidyFormulas", () => {
  it("reads single dollars as a formula", () => {
    expect(tidyFormulas("where $n$ and $\\hat{y}_i$.")).toBe("where $$n$$ and $$\\hat{y}_i$$.");
  });

  it("leaves money and code alone", () => {
    for (const text of ["$5 and $10", "$5-$10", "`$a$`", "```bash\necho $a$b $c$\n```", "US$5$"])
      expect(tidyFormulas(text)).toBe(text);
  });

  it("keeps a formula's bars from ending a table's cell", () => {
    expect(tidyFormulas("| MAE | $$|y - x|$$ |")).toBe("| MAE | $$\\vert y - x\\vert $$ |");
    expect(tidyFormulas("| L2 | $\\|x\\|$ |")).toBe("| L2 | $$\\Vert x\\Vert $$ |");
  });
});
