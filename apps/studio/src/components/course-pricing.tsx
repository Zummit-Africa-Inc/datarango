"use client";

import { useEffect, useState } from "react";
import { BadgeCheck, Coins, CreditCard, Gift, Wallet } from "lucide-react";

import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
  cn,
  parsePrices,
} from "@datarango/ui";

import { useEconomySettings } from "@/hooks/creator";
import { useUpdateCourse, type Course } from "@/hooks/catalog";
import { tokensFor, useCoursePrice, useTokenRates, useUpsertCoursePrice } from "@/hooks/economy";

const CURRENCIES = [
  { code: "NGN", label: "Naira (₦)", symbol: "₦" },
  { code: "USD", label: "US dollars ($)", symbol: "$" },
];

const toMinor = (value: string) => Math.round(Number(value) * 100);

type PaymentMode = "both" | "cash" | "tokens";

const MODES: { mode: PaymentMode; title: string; hint: string; icon: typeof Gift }[] = [
  { mode: "both", title: "Cash or tokens", hint: "Learners choose how to pay.", icon: Wallet },
  {
    mode: "cash",
    title: "Cash only",
    hint: "Card or bank checkout; tokens can't unlock it.",
    icon: CreditCard,
  },
  {
    mode: "tokens",
    title: "Tokens only",
    hint: "Unlocked with tokens; no cash checkout.",
    icon: Coins,
  },
];

/**
 * Free or paid. A paid course has one cash price; the token price is worked
 * out from it at the platform rate, so the creator only names one number. The
 * creator also picks whether learners pay with cash, tokens or either.
 *
 * The cash price goes on the course (what catalogue cards show, and what
 * makes enrolment need a purchase) and on the wallet's price row (what a
 * checkout charges and what tokens unlock it for). A published course keeps
 * its listed prices; its checkout price can still change for the next buyer.
 */
export const CoursePricing = ({ course }: { course: Course }) => {
  const { data: priceData, isLoading } = useCoursePrice(course.id);
  const { data: rates } = useTokenRates();
  const { data: settings } = useEconomySettings();
  const upsert = useUpsertCoursePrice(course.id);
  const updateCourse = useUpdateCourse(course.id);
  const published = course.status === "published";

  const price = priceData?.price ?? null;
  const listed = parsePrices(course.pricesJson)?.[0] ?? null;
  const serverPaid = (price?.enabled && !!price.amountMinor) || !!listed;

  const [paid, setPaid] = useState(serverPaid);
  const [currency, setCurrency] = useState("NGN");
  const [amount, setAmount] = useState("");
  const serverMode: PaymentMode = price?.paymentMode ?? "both";
  const [mode, setMode] = useState<PaymentMode>(serverMode);

  useEffect(() => {
    if (isLoading) return;
    setPaid(serverPaid);
    const cur = price?.currency ?? listed?.currency ?? settings?.defaultCurrency ?? "NGN";
    const minor = price?.amountMinor ?? listed?.amountMinor ?? null;
    setCurrency(cur);
    setAmount(minor ? String(minor / 100) : "");
    setMode(price?.paymentMode ?? "both");
  }, [isLoading, price?.updatedAt, course.pricesJson, settings?.defaultCurrency]);

  const minor = toMinor(amount);
  const valid = !paid || (Number(amount) > 0 && Number.isFinite(Number(amount)));
  const tokens = paid && valid ? tokensFor(minor, currency, rates?.rates) : null;
  const symbol = CURRENCIES.find((c) => c.code === currency)?.symbol ?? "";
  const ratePerToken = rates?.rates[currency];

  const dirty =
    paid !== serverPaid ||
    (paid &&
      (minor !== (price?.amountMinor ?? listed?.amountMinor ?? 0) ||
        currency !== (price?.currency ?? listed?.currency ?? currency) ||
        mode !== serverMode));

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!valid) return;
    if (paid) {
      await upsert.mutateAsync({ currency, amountMinor: minor, paymentMode: mode, enabled: true });
      if (!published)
        await updateCourse.mutateAsync({ prices: [{ currency, amountMinor: minor }] });
    } else {
      if (price?.enabled) {
        await upsert.mutateAsync({ tokenPrice: price.tokenPrice, enabled: false });
      }
      if (!published && listed) await updateCourse.mutateAsync({ prices: [] });
    }
  };

  if (isLoading) return null;
  const busy = upsert.isPending || updateCourse.isPending;

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <Choice
          icon={Gift}
          title="Free"
          hint="Anyone can enroll. Good for a first course or a lead-in to a paid one."
          active={!paid}
          disabled={published && serverPaid}
          onClick={() => setPaid(false)}
        />
        <Choice
          icon={CreditCard}
          title="Paid"
          hint="Learners and organizations buy it with cash, tokens or either."
          active={paid}
          disabled={published && !serverPaid}
          onClick={() => setPaid(true)}
        />
      </div>

      {paid && (
        <div className="space-y-2">
          <Label>Learners can pay with</Label>
          <div className="grid gap-3 sm:grid-cols-3">
            {MODES.map((m) => (
              <Choice
                key={m.mode}
                icon={m.icon}
                title={m.title}
                hint={m.hint}
                active={mode === m.mode}
                onClick={() => setMode(m.mode)}
              />
            ))}
          </div>
        </div>
      )}

      {paid && (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Select value={currency} onValueChange={setCurrency} disabled={published}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CURRENCIES.map((c) => (
                    <SelectItem key={c.code} value={c.code}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="course-cash-price">Price</Label>
              <div className="relative">
                <span className="text-foreground-muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">
                  {symbol}
                </span>
                <Input
                  id="course-cash-price"
                  type="number"
                  min={0}
                  step="0.01"
                  className="pl-7"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder={currency === "NGN" ? "15000" : "25.00"}
                />
              </div>
            </div>
          </div>

          <div className="border-border bg-muted/30 space-y-2 rounded-lg border p-4">
            <p className="text-foreground-muted text-xs font-medium tracking-[0.06em] uppercase">
              Learners pay
            </p>
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
              {mode !== "tokens" && (
                <span className="text-foreground inline-flex items-center gap-2 text-2xl font-semibold tabular-nums">
                  <CreditCard className="text-foreground-muted size-5" />
                  {Number(amount) > 0
                    ? `${symbol}${Number(amount).toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                    : "—"}
                </span>
              )}
              {mode === "both" && <span className="text-foreground-muted text-sm">or</span>}
              {mode !== "cash" && (
                <span className="text-foreground inline-flex items-center gap-2 text-2xl font-semibold tabular-nums">
                  <Coins className="text-foreground-muted size-5" />
                  {tokens ? `${tokens.toLocaleString()} tokens` : "—"}
                </span>
              )}
            </div>
            {ratePerToken && (
              <p className="text-foreground-muted text-xs">
                One token is worth {symbol}
                {(ratePerToken / 100).toLocaleString(undefined, { maximumFractionDigits: 2 })}. The
                token price is rounded up and follows the cash price.
              </p>
            )}
          </div>
        </div>
      )}

      {published && (
        <p className="text-foreground-muted text-xs">
          This course is published, so free or paid is fixed. You can still change the price for
          future buyers; people who already bought it keep it.
        </p>
      )}

      <div className="flex items-center gap-3">
        <Button type="submit" disabled={!dirty || !valid || busy}>
          {busy ? "Saving…" : "Save pricing"}
        </Button>
        {!dirty && serverPaid && price?.enabled && (
          <span className="text-success inline-flex items-center gap-1 text-sm">
            <BadgeCheck className="size-4" />
            On sale
          </span>
        )}
      </div>
    </form>
  );
};

const Choice = ({
  icon: Icon,
  title,
  hint,
  active,
  disabled,
  onClick,
}: {
  icon: typeof Gift;
  title: string;
  hint: string;
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    aria-pressed={active}
    className={cn(
      "border-border hover:bg-muted/40 flex items-start gap-3 rounded-lg border p-4 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-50",
      active && "border-primary bg-primary-soft",
    )}
  >
    <Icon className="text-foreground-muted mt-0.5 size-5 shrink-0" />
    <span>
      <span className="text-foreground block font-medium">{title}</span>
      <span className="text-foreground-muted block text-sm">{hint}</span>
    </span>
  </button>
);
