import { BUSINESS } from "./business";
import type { LegalDoc } from "./types";

const { support } = BUSINESS.emails;

export const REFUND_POLICY: LegalDoc = {
  updated: "2026-12-21",
  intro: `We want you to be happy with what you buy on Datarango. This policy explains when you can get your money back for courses, subscriptions, token packs and organization seats, and how to ask. It does not affect any refund rights you have under the consumer law of your country.`,
  sections: [
    {
      id: "courses",
      heading: "Courses you buy",
      blocks: [
        `You can get a full refund for a course you bought within 14 days of buying it, as long as you have completed less than 25% of it and have not received its certificate.`,
        `If you unlocked a course with tokens, the same rule applies and the tokens go back to your wallet.`,
        `After a refund, you lose access to the course.`,
      ],
    },
    {
      id: "subscriptions",
      heading: "Subscriptions",
      blocks: [
        {
          list: [
            `You can cancel at any time in settings. Your access continues until the end of the period you paid for, and you will not be charged again.`,
            `First payment: if you change your mind within 14 days of your first subscription payment, you get a full refund as long as you have completed less than 25% of any premium course and have not received a certificate for one during that time.`,
            `Renewals are not refundable, except when you were charged after canceling or charged the wrong amount.`,
            `We do not refund the unused part of a period when you cancel.`,
          ],
        },
      ],
    },
    {
      id: "tokens",
      heading: "Token packs",
      blocks: [
        `You can get a full refund for a token pack within 14 days of buying it if you have not spent any of its tokens. Once tokens from a pack have been spent, that pack cannot be refunded.`,
        `Tokens you earned, won or received as a gift have no cash value and are never refunded or paid out.`,
      ],
    },
    {
      id: "organizations",
      heading: "Organization seats and enterprise plans",
      blocks: [
        `Organization subscriptions are billed per seat for each billing cycle. Removing members or reducing seats does not give a refund for the current cycle; reductions take effect at the next renewal. If an organization cancels, its subscription ends at the end of the current cycle. Enterprise plans follow the refund terms in their contract.`,
        `Metered AI usage is charged for what was used and is not refunded, except for billing errors.`,
      ],
    },
    {
      id: "always",
      heading: "When we always refund",
      blocks: [
        {
          list: [
            `You were charged twice for the same thing.`,
            `You paid but did not get what you paid for, and we cannot fix it within a reasonable time.`,
            `We charged the wrong amount.`,
            `The law requires a refund.`,
          ],
        },
      ],
    },
    {
      id: "how",
      heading: "How to ask for a refund",
      blocks: [
        `Email [${support}](mailto:${support}) from the address on your account with your receipt number (you can find it under Receipts in your dashboard) and what you would like refunded. We reply within 5 business days. Approved refunds go back to the card or account you paid with; how long they take to arrive depends on your bank.`,
        `If something went wrong with a payment, please contact us before disputing it with your bank, so we can fix it quickly. Accounts used for repeated chargebacks or refund abuse may be restricted.`,
      ],
    },
  ],
};
