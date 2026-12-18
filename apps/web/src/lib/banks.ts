/**
 * Banks offered in the payout form, by country (ISO 3166-1 alpha-2), with the
 * head-office SWIFT/BIC used for international wires. A convenience only:
 * the code is filled in for the winner to check and stays editable, and any
 * bank not listed can be typed in ("Other bank"). Countries not listed here
 * always type their bank.
 *
 * Bank names are proper nouns and are not translated.
 */
export interface Bank {
  name: string;
  swift: string;
}

export interface BankCountry {
  /** The usual payout currency, pre-filled and editable. */
  currency: string;
  banks: Bank[];
}

export const BANKS: Record<string, BankCountry> = {
  NG: {
    currency: "NGN",
    banks: [
      { name: "Access Bank", swift: "ABNGNGLA" },
      { name: "Citibank Nigeria", swift: "CITINGLA" },
      { name: "Ecobank Nigeria", swift: "ECOCNGLA" },
      { name: "Fidelity Bank", swift: "FIDTNGLA" },
      { name: "First Bank of Nigeria", swift: "FBNINGLA" },
      { name: "First City Monument Bank (FCMB)", swift: "FCMBNGLA" },
      { name: "Guaranty Trust Bank (GTBank)", swift: "GTBINGLA" },
      { name: "Heritage Bank", swift: "HBCLNGLA" },
      { name: "Keystone Bank", swift: "PLNINGLA" },
      { name: "Polaris Bank", swift: "PRDTNGLA" },
      { name: "Stanbic IBTC Bank", swift: "SBICNGLX" },
      { name: "Standard Chartered Nigeria", swift: "SCBLNGLA" },
      { name: "Sterling Bank", swift: "NAMENGLA" },
      { name: "Union Bank of Nigeria", swift: "UBNINGLA" },
      { name: "United Bank for Africa (UBA)", swift: "UNAFNGLA" },
      { name: "Unity Bank", swift: "ICITNGLA" },
      { name: "Wema Bank", swift: "WEMANGLA" },
      { name: "Zenith Bank", swift: "ZEIBNGLA" },
    ],
  },
  GH: {
    currency: "GHS",
    banks: [
      { name: "Absa Bank Ghana", swift: "BARCGHAC" },
      { name: "Access Bank Ghana", swift: "ABNGGHAC" },
      { name: "Agricultural Development Bank (ADB)", swift: "AGRBGHAC" },
      { name: "CalBank", swift: "ACCCGHAC" },
      { name: "Ecobank Ghana", swift: "ECOCGHAC" },
      { name: "Fidelity Bank Ghana", swift: "FBLIGHAC" },
      { name: "GCB Bank", swift: "GHCBGHAC" },
      { name: "Prudential Bank", swift: "PUBKGHAC" },
      { name: "Republic Bank Ghana", swift: "HFCAGHAC" },
      { name: "Societe Generale Ghana", swift: "SSEBGHAC" },
      { name: "Stanbic Bank Ghana", swift: "SBICGHAC" },
      { name: "Standard Chartered Ghana", swift: "SCBLGHAC" },
      { name: "United Bank for Africa Ghana", swift: "STBGGHAC" },
      { name: "Zenith Bank Ghana", swift: "ZEBLGHAC" },
    ],
  },
  KE: {
    currency: "KES",
    banks: [
      { name: "Absa Bank Kenya", swift: "BARCKENX" },
      { name: "Bank of Africa Kenya", swift: "AFRIKENX" },
      { name: "Citibank Kenya", swift: "CITIKENA" },
      { name: "Co-operative Bank of Kenya", swift: "KCOOKENA" },
      { name: "Diamond Trust Bank (DTB)", swift: "DTKEKENA" },
      { name: "Ecobank Kenya", swift: "ECOCKENA" },
      { name: "Equity Bank", swift: "EQBLKENA" },
      { name: "Family Bank", swift: "FABLKENA" },
      { name: "I&M Bank", swift: "IMBLKENA" },
      { name: "KCB Bank", swift: "KCBLKENX" },
      { name: "NCBA Bank", swift: "CBAFKENX" },
      { name: "Prime Bank", swift: "PRIEKENX" },
      { name: "Stanbic Bank Kenya", swift: "SBICKENX" },
      { name: "Standard Chartered Kenya", swift: "SCBLKENX" },
    ],
  },
  ZA: {
    currency: "ZAR",
    banks: [
      { name: "Absa Bank", swift: "ABSAZAJJ" },
      { name: "Capitec Bank", swift: "CABLZAJJ" },
      { name: "First National Bank (FNB)", swift: "FIRNZAJJ" },
      { name: "Investec Bank", swift: "IVESZAJJ" },
      { name: "Nedbank", swift: "NEDSZAJJ" },
      { name: "Standard Bank", swift: "SBZAZAJJ" },
    ],
  },
  US: {
    currency: "USD",
    banks: [
      { name: "Bank of America", swift: "BOFAUS3N" },
      { name: "Citibank", swift: "CITIUS33" },
      { name: "JPMorgan Chase", swift: "CHASUS33" },
      { name: "PNC Bank", swift: "PNCCUS33" },
      { name: "U.S. Bank", swift: "USBKUS44" },
      { name: "Wells Fargo", swift: "WFBIUS6S" },
    ],
  },
  GB: {
    currency: "GBP",
    banks: [
      { name: "Barclays", swift: "BARCGB22" },
      { name: "HSBC UK", swift: "HBUKGB4B" },
      { name: "Lloyds Bank", swift: "LOYDGB2L" },
      { name: "Monzo", swift: "MONZGB2L" },
      { name: "Nationwide", swift: "NAIAGB21" },
      { name: "NatWest", swift: "NWBKGB2L" },
      { name: "Revolut", swift: "REVOGB21" },
      { name: "Santander UK", swift: "ABBYGB2L" },
      { name: "Standard Chartered", swift: "SCBLGB2L" },
      { name: "Starling Bank", swift: "SRLGGB2L" },
    ],
  },
};

/** SWIFT/BIC: 4 letters (bank), 2 letters (country), 2 letters or digits, optionally 3 more. */
export const SWIFT_PATTERN = /^[A-Z]{4}[A-Z]{2}[A-Z0-9]{2}([A-Z0-9]{3})?$/;
