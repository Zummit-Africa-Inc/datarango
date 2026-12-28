import { BUSINESS } from "./business";
import type { LegalDoc } from "./types";

const { privacy, support } = BUSINESS.emails;

export const PRIVACY_POLICY: LegalDoc = {
  updated: "2026-12-28",
  intro: `This policy explains what personal information Datarango collects when you use our website, web apps (learning, the organization console and the creator studio) and mobile apps, why we collect it, who we share it with, and the choices and rights you have. In short: we collect what the service needs to work, we do not sell your information, and you can see, correct or delete it.`,
  sections: [
    {
      id: "who-we-are",
      heading: "Who we are",
      blocks: [
        `Datarango ("we", "us") is responsible for the personal information described in this policy, except where an organization uses Datarango for its own people, as explained below.`,
        { business: true },
        `When an employer, school or other organization ("organization") invites you to Datarango and manages you in the console, that organization decides some of what happens to your information, for example which courses you are assigned and who reviews your progress. For that part, the organization is responsible for its own use of your information and we act on its instructions. Ask your organization if you have questions about how it uses Datarango.`,
      ],
    },
    {
      id: "what-we-collect",
      heading: "Information we collect",
      blocks: [
        `We collect only what we need to run the features you use. Most of it comes from you; some is created as you use the service.`,
        {
          list: [
            `Account details: your name, email address and password (we store only a secure hash of it, never the password itself). If you choose to, you can add a phone number, location, short bio and profile photo. We also record which version of our terms you accepted and when.`,
            `Sign-in with another service: if you sign in with Google or GitHub, or through your organization's single sign-on, we receive your name, email address and an account identifier from that service. We do not receive your password for it.`,
            `Security information: your IP address, browser and device type, sign-in times, active sessions and multi-factor authentication settings. We use these to keep your account secure and to prevent fraud and abuse.`,
            `Learning activity: the courses you enroll in, lesson progress, quiz attempts and answers, scores, certificates, streaks, achievements, favorites, and tokens you earn, buy, receive or spend.`,
            `Content you create: notebook code and files, datasets you upload, competition entries and the code attached to them, forum posts and mentions, and, if you are a creator, your courses, quizzes and media.`,
            `Proctored quizzes: if a quiz owner turns on proctoring, the quiz page notes when you leave full screen, switch tabs, copy or paste, connect an extra display, and whether a camera and microphone are available and on. The camera picture is shown only on your own screen; no video, audio or images are recorded, sent to us or stored. These notes are kept with your attempt so the quiz owner, or reviewers at your organization, can review it.`,
            `AI features: only if you, or your organization, turn them on. We process the messages you send, the material needed to answer them (for example course content or your code) and how much you use them, to provide the feature, apply limits and bill organizations for metered use.`,
            `Payments and billing: card payments are handled by our payment provider, Paystack. We do not receive or store your full card number. We keep a record of each transaction (amount, currency, date, status and the provider's reference), the card type and last four digits where the provider shares them, and, for subscriptions you set to renew, the provider's reusable authorization. Organizations also give us billing details such as a billing email, address and tax number.`,
            `Prize payouts: if you win a cash prize, we ask for the bank details needed to pay you (bank name, account name and number, SWIFT/BIC, IBAN or routing number, bank address and country). Only you and the staff who make payouts can see them.`,
            `Communications: messages you send us, newsletter subscriptions (only after you confirm by email), your notification settings, and the device tokens needed to send push notifications to devices where you allowed them.`,
            `Cookies and similar technologies: see our [Cookie Policy](/cookie-policy).`,
          ],
        },
        `We do not ask for sensitive information such as health, religion or biometric data, and we ask you not to put it in your profile, posts or uploads.`,
      ],
    },
    {
      id: "how-we-use",
      heading: "How we use your information and why we are allowed to",
      blocks: [
        `Data protection laws, including the Nigeria Data Protection Act 2023 and, where it applies, the EU and UK General Data Protection Regulation, require a lawful basis for each use. Ours are:`,
        {
          table: {
            head: ["What we do", "Lawful basis"],
            rows: [
              [
                "Create and run your account; deliver courses, notebooks, quizzes, competitions, certificates, tokens and organization features; process payments and payouts",
                "Performing our contract with you (or with your organization)",
              ],
              [
                "Send service emails, such as sign-in codes, security alerts, receipts and grading results",
                "Performing our contract; legitimate interests in keeping you informed about your account",
              ],
              [
                "Send the newsletter, product updates, browser and mobile push notifications",
                "Your consent, which you can withdraw at any time",
              ],
              [
                "Run AI features you or your organization turned on",
                "Your consent or your organization's choice, and performing our contract",
              ],
              [
                "Load embedded videos and other content from third parties",
                "Your consent, given in cookie settings or on the embed itself",
              ],
              [
                "Understand how our website and learning app are used, with Google Analytics",
                "Your consent, given in cookie settings, which you can withdraw at any time",
              ],
              [
                "Keep the service secure, prevent fraud, cheating and abuse, and enforce our terms",
                "Legitimate interests in protecting you, other users and Datarango",
              ],
              [
                "Understand how the service is used in aggregate and improve it",
                "Legitimate interests; we use aggregated or de-identified data where we can",
              ],
              [
                "Keep financial records, answer lawful requests and comply with the law",
                "Legal obligation",
              ],
            ],
          },
        },
        `Where we rely on legitimate interests, we have weighed them against your rights, and you can object (see "Your rights").`,
      ],
    },
    {
      id: "automated-decisions",
      heading: "Automatic grading and AI",
      blocks: [
        `Quizzes, notebook exercises and competition entries are graded automatically against the answers and metrics their owners set. In competitions that score readability, an AI model reviews the code attached to each entry and the result counts towards the ranking. In proctored quizzes, nothing is decided automatically: a person reviews any attempt with flagged events before a score is released or voided.`,
        `If you think an automatic grade or an AI review is wrong, contact the course or competition owner, or write to us at [${support}](mailto:${support}), and a person will look at it.`,
        `We do not use your notebooks, code, posts or AI conversations to train AI models.`,
      ],
    },
    {
      id: "sharing",
      heading: "Who can see your information and who we share it with",
      blocks: [
        `We do not sell your personal information, and we do not share it with third parties for their own advertising.`,
        {
          list: [
            `Your organization: if you are a member of an organization, its administrators can see your name, email, role, membership, progress in courses they assigned and, for its proctored quizzes, the events recorded during your attempts. They cannot open your personal notebooks or see what you do outside the organization.`,
            `Creators and organizers: course creators see enrollments, progress and quiz results for their courses and the forum posts in them; competition organizers see the entries and attached code submitted to their competitions.`,
            `Other users and the public: your display name and photo appear on leaderboards and next to forum posts; forum posts are visible to other participants in that course. Anyone with a certificate's serial number can check it on our verification page, which shows the name on it, the course and the date. Datasets you publish publicly are visible to everyone.`,
            `Service providers that work on our behalf, under contracts that limit their use of your information to the service they provide (see the table below).`,
            `Authorities, where the law requires it or to protect the rights, property or safety of our users, the public or Datarango.`,
            `A buyer or successor, if Datarango is reorganized, merged or sold; this policy would continue to apply to your information.`,
          ],
        },
        {
          table: {
            head: ["Provider", "What they do for us"],
            rows: [
              ["Amazon Web Services", "Hosting, storage and databases"],
              ["Paystack", "Card payments, subscriptions and token purchases"],
              ["Brevo", "Sending email and managing newsletter subscriptions"],
              [
                "OpenAI, Anthropic, Google and Microsoft Azure",
                "AI features, only when turned on; organizations that bring their own AI key use the provider they choose",
              ],
              ["Google and GitHub", "Sign-in, if you choose to use them"],
              [
                "Google Analytics",
                "Measuring how our website and learning app are used, only after you allow it",
              ],
              [
                "Apple, Google (Firebase) and Expo; your browser's push service",
                "Delivering push notifications to devices where you allowed them",
              ],
              [
                "YouTube, Vimeo, Loom, Wistia, SoundCloud, Spotify, Apple Podcasts, Google Slides and Canva",
                "Showing media that course creators embed, only after you allow it",
              ],
            ],
          },
        },
      ],
    },
    {
      id: "transfers",
      heading: "International transfers",
      blocks: [
        `Datarango is based in ${BUSINESS.country}. Our servers and some of our providers are in other countries, including the European Union and the United States. When we transfer personal information across borders, we do so as the Nigeria Data Protection Act and, where they apply, the GDPR and UK GDPR allow: to countries recognized as giving adequate protection, or under contracts with safeguards such as the standard contractual clauses.`,
      ],
    },
    {
      id: "retention",
      heading: "How long we keep information",
      blocks: [
        `We keep your information while your account is open and for as long as we need it for the purposes above.`,
        {
          list: [
            `Closing your account: you can delete your account in settings. It is deleted after a 14-day grace period, during which you can change your mind. Then your personal details are erased and your account shows as "Deleted user".`,
            `Records we must keep: payment, invoice and tax records are kept for as long as tax and accounting law requires, then deleted. Competition results and financial ledgers stay consistent for other users but are no longer linked to you.`,
            `Newsletter: until you unsubscribe.`,
            `Security logs and backups: kept for a limited time and then deleted or overwritten in the normal course.`,
          ],
        },
      ],
    },
    {
      id: "security",
      heading: "Security",
      blocks: [
        `We protect your information with safeguards appropriate to the risk, including encryption in transit (HTTPS), password hashing, optional multi-factor authentication, access controls for our staff, and isolated environments for running learner code. No system is perfectly secure. If a breach puts your personal information at risk, we will tell you and the relevant regulator as the law requires.`,
      ],
    },
    {
      id: "children",
      heading: "Children and teenagers",
      blocks: [
        `You must be at least 13 to create a personal account. If you are 13 to 17, you need the permission of a parent or guardian, who should read this policy and our [Terms of Use](/terms-of-use) with you.`,
        `Children under 13 may use Datarango only through a school or other organization that has obtained their parent's or guardian's consent. Organizations that serve minors tell us so, and stricter rules then apply: for example, AI features for them only run on the organization's own AI provider account under a data processing agreement with us.`,
        `If you are a parent or guardian and believe your child has given us information without your permission, contact [${privacy}](mailto:${privacy}) and we will delete it.`,
      ],
    },
    {
      id: "your-rights",
      heading: "Your rights",
      blocks: [
        `Depending on where you live, including under the Nigeria Data Protection Act, the GDPR and UK GDPR, Kenya's Data Protection Act, South Africa's POPIA, Ghana's Data Protection Act and US state privacy laws, you have the right to:`,
        {
          list: [
            `get a copy of your personal information and information about how we use it;`,
            `correct information that is wrong or incomplete;`,
            `have your information deleted;`,
            `object to, or ask us to restrict, some uses, including uses based on legitimate interests;`,
            `receive your information in a portable format;`,
            `withdraw consent at any time, without affecting what we did before;`,
            `ask for a person to review a decision made automatically that significantly affects you; and`,
            `complain to a data protection authority, such as the Nigeria Data Protection Commission (ndpc.gov.ng) or the authority where you live or work.`,
          ],
        },
        `You can do much of this yourself in settings: edit your profile, change notification, newsletter and AI settings, and delete your account. For anything else, email [${privacy}](mailto:${privacy}). We may need to confirm your identity first, and we will reply within the time the law sets, normally within 30 days. We will not treat you differently for using your rights.`,
      ],
    },
    {
      id: "marketing",
      heading: "Emails and notifications",
      blocks: [
        `We send the newsletter only if you subscribe and confirm, and every issue has an unsubscribe link. Notification emails let you turn off each kind with one click. Emails needed to run your account, such as sign-in codes, security alerts, invitations and receipts, cannot be turned off while you have an account. Push notifications are sent only to devices where you allowed them; you can turn them off in settings or in your browser or device.`,
      ],
    },
    {
      id: "cookies",
      heading: "Cookies",
      blocks: [
        `We use cookies and similar technologies that are needed for the service to work, and others only with your consent. The [Cookie Policy](/cookie-policy) lists them and explains how to change your choices at any time.`,
      ],
    },
    {
      id: "changes",
      heading: "Changes to this policy",
      blocks: [
        `We will update this policy as Datarango changes and show the date of the latest version at the top. If we make a significant change, we will tell you by email or in the app before it takes effect.`,
      ],
    },
    {
      id: "contact",
      heading: "Contact us",
      blocks: [
        `For questions about this policy or your information, or to reach our data protection officer, email [${privacy}](mailto:${privacy}).`,
      ],
    },
  ],
};
