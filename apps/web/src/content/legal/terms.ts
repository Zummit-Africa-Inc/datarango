import { BUSINESS } from "./business";
import type { LegalDoc } from "./types";

const { legal, support } = BUSINESS.emails;

export const TERMS_OF_USE: LegalDoc = {
  updated: "2026-12-21",
  intro: `These terms are an agreement between you and Datarango. They govern your use of our website, the learning app, notebooks, datasets, quizzes, competitions, wallet, forums, the organization console, the creator studio and our mobile apps (together, the "service"). By creating an account or using the service you agree to them. Please read them with our [Privacy Policy](/privacy-policy), [Cookie Policy](/cookie-policy) and [Refund Policy](/refund-policy), which form part of these terms.`,
  sections: [
    {
      id: "accounts",
      heading: "Who can use Datarango and your account",
      blocks: [
        `You must be at least 13 to create a personal account. If you are 13 to 17, a parent or guardian must agree to these terms for you and is responsible for your use of the service. Children under 13 may use Datarango only through a school or other organization that has obtained their parent's or guardian's consent.`,
        `Give accurate information when you sign up and keep it up to date. Keep your password and sign-in methods secure, and tell us at [${support}](mailto:${support}) if you think someone else has used your account. You are responsible for what happens under your account. One person, one account: accounts created to collect extra rewards, enter a competition more than once or get around a ban will be closed.`,
        `If you sign up on behalf of an organization, you confirm that you are authorized to accept these terms for it, and "you" includes that organization.`,
      ],
    },
    {
      id: "acceptable-use",
      heading: "Acceptable use",
      blocks: [
        `Notebooks run real code and forums are open conversations, so we ask everyone to use them responsibly. You must not:`,
        {
          list: [
            `break the law, or post anything unlawful, defamatory, hateful, harassing, sexually explicit or violent;`,
            `upload content you do not have the right to share, including other people's copyrighted courses, images, videos, music or datasets;`,
            `share other people's personal information without a lawful reason;`,
            `use compute for anything other than learning, teaching and competition work: no cryptocurrency mining, no attacking or scanning other systems, no sending spam, and no attempts to escape the notebook sandbox or get around usage limits;`,
            `cheat: share solutions where rules forbid it, probe competition test sets, use several accounts, or interfere with proctoring;`,
            `scrape, copy or redistribute the service or its content except as these terms allow;`,
            `impersonate anyone or misrepresent your connection with anyone; or`,
            `use AI features to create unlawful, deceptive or harmful content.`,
          ],
        },
        `Course creators and our staff may remove posts, mute people for a time or ban them from a course forum, and must give a reason. We may remove any content or restrict any account that breaks these terms.`,
      ],
    },
    {
      id: "purchases",
      heading: "Courses, subscriptions and payments",
      blocks: [
        `Some courses are free. Premium courses can be unlocked with a subscription, by buying the course once, or with tokens. Prices are shown before you pay, in the currency shown, and payments are processed by Paystack under its own terms.`,
        {
          list: [
            `Buying a course gives you a personal, non-transferable license to use that course on Datarango. It continues if your subscription ends.`,
            `Subscriptions renew automatically at the end of each period, using the card you saved, until you cancel. You can cancel any time in settings; access continues until the end of the period you paid for. If we change the price, we will tell you before your next renewal, and you can cancel before it applies.`,
            `Creators may update their courses. If a course you paid for is withdrawn, we will try to keep it available to you; if we cannot, contact us and we will offer a fair remedy, such as a refund or a similar course.`,
            `Refunds follow our [Refund Policy](/refund-policy). Nothing in these terms takes away refund rights the law gives you.`,
            `Prices may include or exclude taxes as shown at checkout. If tax applies to your purchase, it is added or included as the law requires.`,
          ],
        },
      ],
    },
    {
      id: "tokens",
      heading: "Tokens",
      blocks: [
        `Tokens are a credit you can use only on Datarango, to unlock courses and other features we offer for tokens. You can earn them (for example by passing quizzes, keeping streaks or placing in competitions), buy them in packs, or receive them as a gift from your organization.`,
        {
          list: [
            `Tokens are not money, e-money, a deposit or a currency. They have no cash value, cannot be withdrawn or exchanged for money, and cannot be sold or transferred to another person, except gifts an organization makes to its members through the console.`,
            `Earning has limits, such as monthly caps, to keep rewards fair. We may reverse tokens credited by mistake or through abuse, up to your current balance.`,
            `The number of tokens needed for a course and the price of token packs may change; tokens you already hold are not affected until you spend them.`,
            `Unspent tokens are lost when your account is deleted. Unspent token packs you bought can be refunded as the [Refund Policy](/refund-policy) explains.`,
          ],
        },
      ],
    },
    {
      id: "competitions",
      heading: "Competitions and prizes",
      blocks: [
        `Each competition page states its own rules, such as dates, eligibility, submission limits, team rules, how entries are scored and the prizes. Those rules apply together with these terms and win if they conflict. No purchase is needed to enter a competition.`,
        {
          list: [
            `Entries are scored automatically against the organizer's metric. Where a competition scores speed or readability, it says how; readability is reviewed by an AI model against a rubric, and you can ask the organizer for a review.`,
            `Token prizes are paid to winners' wallets from the organizer's prize pool when the competition is finalized.`,
            `Cash prizes are paid by bank transfer after the winner gives valid bank details and passes any identity, eligibility and sanctions checks. Winners are responsible for any taxes and bank charges on their prize. We may withhold a prize where the law forbids payment or the rules were broken.`,
            `Breaking the rules leads to disqualification, removal from the leaderboard, loss of prizes and possibly account closure.`,
            `Competitions are void where the law prohibits them.`,
          ],
        },
      ],
    },
    {
      id: "proctoring",
      heading: "Proctored quizzes",
      blocks: [
        `Quiz owners can require proctoring. A proctored quiz runs in full screen and notes events such as leaving full screen, switching tabs, copying or pasting, extra displays and whether your camera and microphone are on. The camera is shown only to you and nothing is recorded. By starting a proctored quiz you agree to this monitoring.`,
        `An attempt with flagged events waits for a person to review it. The reviewer can release the score, or void it and give you one extra attempt. You can appeal a decision once. Nothing is penalized automatically.`,
      ],
    },
    {
      id: "ai",
      heading: "AI features",
      blocks: [
        `AI features are off until you, or your organization, turn them on. Their answers can be incomplete or wrong, so check them before relying on them, especially for graded work, and follow your course's rules on using AI. Do not enter other people's personal information unless you need to. Usage limits apply, and organizations pay for metered use at the prices shown in the console.`,
      ],
    },
    {
      id: "your-content",
      heading: "Your content",
      blocks: [
        `You keep ownership of the code, notebooks, datasets, posts and other content you create or upload. You give Datarango a worldwide, non-exclusive, royalty-free license to host, store, run, grade, copy and display it as needed to operate, secure and improve the service, and to show it to the people you share it with. The license ends when you delete the content or your account, except where others already rely on it (for example published dataset versions used in a competition, or posts others replied to) or where we must keep it by law.`,
        `Datasets you publish publicly are shared under the license you choose when you publish them. You are responsible for having the rights to everything you upload. If you send us feedback or ideas, we may use them without owing you anything.`,
      ],
    },
    {
      id: "creators",
      heading: "Creators",
      blocks: [
        `If you publish courses, quizzes, exercises or competitions, you also agree that:`,
        {
          list: [
            `you own or have permission for everything in them, including text, code, images, video, music, fonts and datasets, and they do not infringe anyone's rights;`,
            `you give Datarango a license to distribute them to learners, show previews and excerpts to promote them, and make copies needed to run the service;`,
            `your descriptions are accurate, and you make no claims about results (such as jobs, salaries or certifications) that you cannot support;`,
            `you will provide captions or transcripts for video and audio where you can, and describe images that carry meaning, so that more learners can use your courses;`,
            `public courses are reviewed before they are published, and we may decline or remove content that breaks these terms; and`,
            `prices, payouts and revenue share are as shown in the studio or agreed with us in writing. Refunds given under our Refund Policy reverse the matching earnings.`,
          ],
        },
      ],
    },
    {
      id: "organizations",
      heading: "Organizations",
      blocks: [
        `Organization subscriptions are charged per licensed seat for each billing cycle. Each active membership uses a seat; members added mid-cycle are charged pro rata, seats freed by removing a member can be reused straight away, and reductions in the number of seats take effect at the next renewal. The organization is responsible for these charges.`,
        `The organization is responsible for how its administrators use the console, for having a lawful basis to add its people, and, if it serves minors, for obtaining their parents' or guardians' consent and telling us that it serves minors.`,
        `If invoices stay unpaid after reminders, organization features are suspended. Members keep personal access to courses they were already enrolled in, their certificates and their wallets.`,
      ],
    },
    {
      id: "copyright",
      heading: "Our rights and copyright complaints",
      blocks: [
        `The service, its software, design and the Datarango name and logo belong to Datarango or its licensors. These terms do not give you any right to use them except to use the service.`,
        `We respect the rights of copyright and trademark owners. If you believe content on Datarango infringes your rights, send a notice to [${legal}](mailto:${legal}) with: the work you say is infringed; where the content is (a link); your name and contact details; a statement that you believe in good faith the use is not authorized; and a statement that your notice is accurate and that you are the owner or authorized to act for the owner. We will remove or disable the content where appropriate and tell the person who posted it, who may send a counter-notice. We close the accounts of repeat infringers.`,
      ],
    },
    {
      id: "third-parties",
      heading: "Third-party services",
      blocks: [
        `The service links to or uses services we do not control, such as Paystack, Google and GitHub sign-in, and videos or slides embedded by creators. Their own terms and privacy policies apply to your use of them.`,
      ],
    },
    {
      id: "availability",
      heading: "Availability and changes to the service",
      blocks: [
        `We work to keep Datarango available but cannot promise it will always be uninterrupted or error-free. Notebook sessions have idle and time limits, and anything not saved to your persistent storage can be lost. We may change, add or remove features; if a change significantly reduces something you paid for, we will tell you in advance and offer a fair remedy.`,
      ],
    },
    {
      id: "disclaimers",
      heading: "Disclaimers",
      blocks: [
        `Datarango is an educational service. Completing a course, earning a certificate or placing in a competition shows what you did on Datarango; it is not an accreditation or professional qualification unless a course says otherwise, and we do not promise any job, grade, income or other outcome. Course content is the responsibility of the creator who wrote it.`,
        `Except as stated in these terms, and to the extent the law allows, the service is provided "as is" without warranties of any kind. If you are a consumer, you keep all rights that the law of your country gives you and that cannot be excluded by contract.`,
      ],
    },
    {
      id: "liability",
      heading: "Limitation of liability",
      blocks: [
        `To the extent the law allows, Datarango is not liable for indirect or consequential losses, such as lost profits, data or opportunities, and our total liability to you for any claim related to the service is limited to the greater of the amounts you paid us in the twelve months before the claim and the equivalent of US$100.`,
        `Nothing in these terms limits liability for death or personal injury caused by negligence, for fraud, or for anything else the law does not allow us to limit.`,
      ],
    },
    {
      id: "indemnity",
      heading: "Responsibility for claims",
      blocks: [
        `If you use Datarango for a business, or publish content as a creator, you will cover Datarango's reasonable losses and costs from claims by others that arise from your content or your breach of these terms. This does not apply to consumers where the law does not allow it.`,
      ],
    },
    {
      id: "termination",
      heading: "Ending your use",
      blocks: [
        `You can stop using Datarango and delete your account in settings at any time. We may suspend or close an account that breaks these terms or puts others at risk, giving notice and a reason where we reasonably can. If we close your account without cause, we will refund any prepaid amounts for the unused period.`,
        `Sections that by their nature should continue, such as those on content licenses, payments owed, disclaimers, liability and disputes, continue after your account ends.`,
      ],
    },
    {
      id: "changes",
      heading: "Changes to these terms",
      blocks: [
        `We may update these terms as Datarango changes. If a change is significant, we will tell you by email or in the app at least 14 days before it takes effect, unless the change is needed sooner for legal or security reasons. If you do not agree, you can stop using the service and delete your account before the change applies.`,
      ],
    },
    {
      id: "law",
      heading: "Governing law and disputes",
      blocks: [
        `These terms are governed by the laws of the Federal Republic of Nigeria. If you have a problem, please contact us first at [${legal}](mailto:${legal}) so we can try to solve it informally within 30 days. If we cannot, the courts of Lagos State, Nigeria, have jurisdiction.`,
        `If you are a consumer living in another country, you keep the protection of the mandatory laws of that country and can also bring a claim in its courts.`,
      ],
    },
    {
      id: "general",
      heading: "General",
      blocks: [
        `These terms, and the policies and rules they refer to, are the whole agreement between you and Datarango about the service. If a court finds part of them unenforceable, the rest still applies. If we do not enforce a right straight away, we do not give it up. We may transfer these terms to a company that takes over the service; you may not transfer them without our consent. We are not responsible for delays or failures caused by events beyond our reasonable control.`,
        `These terms may be shown in other languages for convenience; if a translation differs, the English version applies.`,
        { business: true },
        `Questions about these terms: [${legal}](mailto:${legal}).`,
      ],
    },
  ],
};
