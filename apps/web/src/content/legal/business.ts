/**
 * Who runs Datarango, as the legal pages, footer and emails state it.
 *
 * One place on purpose: company law (Nigeria's CAMA, the EU's e-commerce
 * rules) and email law (US CAN-SPAM) expect the registered name, registration
 * number and a postal address to be shown. Fill in the blanks below once the
 * company details are settled; every page that shows them picks them up, and
 * an empty field is simply left out rather than shown as a placeholder.
 */
export const BUSINESS = {
  /** The name people know us by. */
  tradingName: "Datarango",
  /** The registered company name, e.g. "Datarango Technologies Ltd". Empty until settled. */
  legalName: "",
  /** The company registration number (RC number in Nigeria). Empty until settled. */
  registrationNumber: "",
  /** The registered postal address, one line. Empty until settled. */
  address: "",
  /** The country whose law governs the terms and where the company is based. */
  country: "Nigeria",
  emails: {
    support: "support@zummitafrica.com",
    privacy: "support@zummitafrica.com",
    legal: "support@zummitafrica.com",
    sales: "support@zummitafrica.com",
  },
} as const;

/**
 * The version of the Terms of Use, Privacy Policy and the policies they point
 * to: the date they were last changed. Sign-up sends it with the account so we
 * can show who agreed to what. Change it whenever a legal document changes in
 * substance, together with the `updated` date of that document.
 */
export const LEGAL_VERSION = "2026-12-21";
