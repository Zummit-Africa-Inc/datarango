import { SkipLink } from "@datarango/ui";

import { MarketingFooter } from "@/components/marketing/footer";
import { MarketingNav } from "@/components/marketing/nav";

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <SkipLink />
      <MarketingNav />
      {/* The skip link's target; each page brings its own <main>. */}
      <div className="outline-none" id="main" tabIndex={-1}>
        {children}
      </div>
      <MarketingFooter />
    </>
  );
}
