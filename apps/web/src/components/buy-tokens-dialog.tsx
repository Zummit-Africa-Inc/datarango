"use client";

import { BuyTokensDialog as Dialog } from "@datarango/ui";

import { useBuyTokens, useTokenPacks } from "@/hooks/economy";

/** Buys a pack for the signed-in person; the tokens land once the payment is confirmed. */
export const BuyTokensDialog = ({ variant = "default" }: { variant?: "default" | "outline" }) => {
  const { data, isLoading } = useTokenPacks();
  const buy = useBuyTokens();
  return (
    <Dialog
      variant={variant}
      packs={data?.packs ?? []}
      isLoading={isLoading}
      onBuy={async (pack) =>
        (await buy.mutateAsync({ packCode: pack.code, currency: pack.currency })).checkoutUrl
      }
    />
  );
};
