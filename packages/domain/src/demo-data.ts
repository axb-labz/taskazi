import type { TaskColour } from "./colours.js";

export type DemoActor = "human" | "agent";
export type DemoColumn = "inbox" | "ready" | "in_progress" | "review" | "done" | "discarded";

export type DemoCard = {
  title: string;
  column: DemoColumn;

  by?: DemoActor;
  priority?: "low" | "normal" | "high" | "urgent";
  color?: TaskColour;
  start?: number;
  due?: number;
  labels?: string[];
  brief?: string;
  checklist?: { text: string; state: "todo" | "doing" | "done" }[];

  blocked?: { by: DemoActor; reason: string };

  updates?: string[];

  evidence?: { summary: string; branch?: string; tests?: { status: "passed" | "failed" | "not_run"; details: string } };

  comments?: { by: DemoActor | "reviewer"; text: string }[];
};

export type DemoProject = { name: string; description: string; cards: DemoCard[] };

export const WEBSITE_LAUNCH: DemoProject = {
  name: "Website launch",
  description: "Bring Taskazi's current launch home: pricing, onboarding, customer proof and a calm first-week support plan.",
  cards: [
    {
      title: "Write the press release",
      column: "inbox",
      by: "human",
      due: 12,
      labels: ["content"],
      brief: "Two paragraphs for the local press list.",
    },
    { title: "Design the 404 page", column: "inbox", color: "violet", labels: ["web", "design"] },
    { title: "Add cookie banner copy", column: "inbox", by: "agent", brief: "Short, plain wording. Legal reviews it before launch." },
    { title: "Choose the launch photo", column: "inbox" },
    { title: "Set up the feedback form", column: "inbox", priority: "low" },
    { title: "Translate the pricing page to French", column: "inbox", due: 30, labels: ["i18n"] },
    { title: "Check the old links for redirects", column: "inbox", by: "agent", brief: "List every old URL that does not redirect yet." },
    {
      title: "Plan the webinar",
      column: "inbox",
      priority: "high",
      blocked: { by: "human", reason: "Waiting for the speaker's date" },
      comments: [{ by: "human", text: "Two speakers have said yes. Pick a date by Friday." }],
    },
    {
      title: "Audit page load on mobile",
      column: "inbox",
      by: "agent",
      blocked: { by: "agent", reason: "Needs the staging server back up" },
    },
    {
      title: "Write the FAQ answers",
      column: "inbox",
      checklist: [
        { text: "Pricing questions", state: "todo" },
        { text: "Setup questions", state: "todo" },
        { text: "Billing questions", state: "todo" },
      ],
    },
    { title: "Pick the newsletter tool", column: "inbox", priority: "low" },
    { title: "Record a 30-second teaser", column: "inbox", due: 20, brief: "Screen recording of the new onboarding." },
    { title: "Update the team page photos", column: "inbox" },
    {
      title: "Review competitor landing pages",
      column: "inbox",
      by: "agent",
      labels: ["research"],
      comments: [{ by: "agent", text: "Three have a free trial button above the fold. We do not yet." }],
    },

    {
      title: "Build the pricing page",
      column: "ready",
      priority: "urgent",
      color: "teal",
      start: -3,
      due: 0,
      labels: ["web"],
      checklist: [
        { text: "Layout", state: "done" },
        { text: "Plans table", state: "doing" },
        { text: "FAQ block", state: "todo" },
      ],
      comments: [{ by: "human", text: "Yearly prices must show the saving in percent." }],
    },
    {
      title: "Write the onboarding emails",
      column: "ready",
      priority: "high",
      color: "yellow",
      start: 1,
      due: 6,
      checklist: [
        { text: "Welcome email", state: "done" },
        { text: "Day three nudge", state: "todo" },
        { text: "Day seven summary", state: "todo" },
      ],
    },
    { title: "Set up analytics events", column: "ready", color: "teal", due: 4 },
    { title: "Load test the signup flow", column: "ready", priority: "high", color: "blue", due: 4 },
    {
      title: "Draft the launch announcement",
      column: "ready",
      color: "blue",
      due: 7,
      comments: [{ by: "human", text: "Keep it under 150 words. No exclamation marks." }],
    },
    { title: "Create social share cards", column: "ready", color: "orange" },
    { title: "Set up the status page", column: "ready" },
    { title: "Add structured data to product pages", column: "ready", by: "agent", labels: ["seo"] },
    { title: "Fix broken images on the blog", column: "ready", due: 9 },
    { title: "Write the changelog for v1.0", column: "ready", labels: ["docs"] },
    { title: "Set up the sending domain for email", column: "ready", priority: "high", due: 2 },
    {
      title: "Prepare the press kit",
      column: "ready",
      color: "pink",
      due: 8,
      checklist: [
        { text: "Logo files", state: "done" },
        { text: "Screenshots", state: "todo" },
        { text: "Founder bio", state: "todo" },
      ],
    },
    { title: "Confirm the support hours", column: "ready" },
    { title: "Move the waitlist into the new signup", column: "ready" },
    {
      title: "Shape the Taskazi launch story",
      column: "ready",
      priority: "high",
      color: "violet",
      start: -4,
      due: 3,
      labels: ["content", "strategy"],
      checklist: [
        { text: "Problem statement", state: "done" },
        { text: "Before and after", state: "doing" },
        { text: "Call to action", state: "todo" },
      ],
      comments: [{ by: "human", text: "Keep the promise concrete: a calmer board for people and the agents helping them." }],
    },
    { title: "Prepare the founder walkthrough", column: "ready", color: "pink", start: 5, due: 11, labels: ["demo"] },
    { title: "Set up launch feedback triage", column: "ready", color: "teal", start: 5, due: 19, labels: ["support"] },
    { title: "Review mobile launch screenshots", column: "ready", color: "blue", start: 2, due: 6, labels: ["design"] },
    { title: "Publish the public roadmap", column: "ready", start: 9, due: 15, labels: ["docs"] },
    { title: "Plan the first customer newsletter", column: "ready", color: "orange", start: 8, due: 20, labels: ["content"] },

    { title: "Refresh the homepage hero", column: "in_progress", priority: "high", color: "violet", start: -8, due: -4 },
    {
      title: "Fix the checkout error on Safari",
      column: "in_progress",
      priority: "urgent",
      color: "red",
      due: 0,
      comments: [{ by: "human", text: "Only on iOS 17.2 and later. Chrome is fine." }],
    },
    {
      title: "Design the launch-day email header",
      column: "in_progress",
      color: "pink",
      start: -2,
      due: 2,
      checklist: [
        { text: "Light version", state: "done" },
        { text: "Dark version", state: "todo" },
      ],
    },
    {
      title: "Test the canvas on tablets",
      column: "in_progress",
      by: "agent",
      color: "blue",
      due: 3,
      updates: ["Tested on iPad Safari. The sticky note resize lags behind the pointer."],
      comments: [{ by: "reviewer", text: "Lag is worst with more than 30 items. Worth a look before launch." }],
    },
    {
      title: "Build the onboarding checklist in the app",
      column: "in_progress",
      by: "agent",
      priority: "high",
      color: "orange",
      due: 7,
      checklist: [
        { text: "Empty state", state: "done" },
        { text: "Progress bar", state: "doing" },
        { text: "Dismiss action", state: "todo" },
      ],
      updates: ["Empty state is in. Working on the progress bar next."],
    },
    {
      title: "Build the Taskazi launch page",
      column: "in_progress",
      by: "agent",
      priority: "high",
      color: "blue",
      start: -10,
      due: 14,
      labels: ["web", "launch"],
      checklist: [
        { text: "Hero and product promise", state: "done" },
        { text: "Workflow screenshots", state: "doing" },
        { text: "Pricing and FAQ", state: "todo" },
        { text: "Responsive review", state: "todo" },
      ],
      updates: [
        "The hero and board story are in. Next is connecting the calendar and canvas screenshots.",
        "The longer pass is intentional: the page needs to explain the human-and-agent workflow without feeling like a feature list.",
      ],
      comments: [{ by: "reviewer", text: "Keep this open through the screenshot review; it is the thread that ties the launch together." }],
    },
    {
      title: "Run the first-week activation experiment",
      column: "in_progress",
      by: "human",
      priority: "high",
      color: "yellow",
      start: -3,
      due: 21,
      labels: ["research", "launch"],
      checklist: [
        { text: "Choose five workflows", state: "done" },
        { text: "Watch the first session", state: "doing" },
        { text: "Collect follow-up questions", state: "todo" },
      ],
    },
    { title: "Record the demo walkthrough", column: "in_progress", color: "brown", due: 5 },
    {
      title: "Write three customer case studies",
      column: "in_progress",
      priority: "high",
      due: 8,
      checklist: [
        { text: "Pick the customers", state: "done" },
        { text: "Interview notes", state: "doing" },
        { text: "Final drafts", state: "todo" },
      ],
    },
    { title: "Update the privacy policy for analytics", column: "in_progress", color: "teal", due: 3 },
    { title: "Make the pricing toggle accessible", column: "in_progress", by: "agent", updates: ["Keyboard support done. Labels next."] },
    { title: "Optimise the hero image weight", column: "in_progress", by: "agent" },
    { title: "Wire up the contact form to the CRM", column: "in_progress", by: "agent", labels: ["integration"] },
    { title: "Localise the error messages", column: "in_progress" },

    {
      title: "Accessibility audit of checkout",
      column: "review",
      by: "agent",
      priority: "high",
      color: "orange",
      due: 1,
      evidence: {
        summary: "Keyboard pass done. Two focus traps fixed on the payment step.",
        branch: "fix/checkout-focus",
        tests: { status: "passed", details: "Checkout end-to-end suite, 14 specs" },
      },
    },
    { title: "Review pricing copy with finance", column: "review", priority: "high", color: "orange", due: 1 },
    { title: "Run the backup and restore drill", column: "review", color: "slate", due: 3 },
    { title: "Refresh the About page copy", column: "review", color: "brown", due: 0 },
    {
      title: "Write the v1.0 changelog",
      column: "review",
      by: "agent",
      evidence: {
        summary: "Every merged change since 0.1.0, grouped by area.",
        tests: { status: "not_run", details: "Read-through only" },
      },
    },
    {
      title: "Check the sitemap after the URL change",
      column: "review",
      by: "agent",
      evidence: { summary: "Sitemap lists the new URLs and no old ones.", tests: { status: "passed", details: "Crawl of 180 pages" } },
    },
    {
      title: "Review the new onboarding flow",
      column: "review",
      by: "agent",
      priority: "high",
      color: "teal",
      start: -2,
      due: 4,
      evidence: {
        summary: "The first task, project switch and agent connection are clear in one pass.",
        tests: { status: "passed", details: "Keyboard and phone-width walkthrough" },
      },
    },
    { title: "QA the pricing page on mobile", column: "review", color: "red", start: -1, due: 2, labels: ["web", "qa"] },

    { title: "Pick the launch date", column: "done", by: "human" },
    { title: "Set up the domain and SSL", column: "done" },
    { title: "Collect the case study quotes", column: "done" },
    { title: "Pick the press list", column: "done", color: "pink" },
    { title: "Agree the launch-day hours", column: "done", color: "violet" },
    { title: "Set up the status page domain", column: "done", color: "blue" },
    { title: "Migrate the blog to the new theme", column: "done", by: "agent" },
    { title: "Write the cookie policy", column: "done" },
    { title: "Fix the sign-up typo", column: "done", by: "agent" },
    { title: "Book the launch webinar room", column: "done" },
    {
      title: "Compress the product screenshots",
      column: "done",
      by: "agent",
      updates: ["Twelve screenshots, all under 200 KB now."],
    },
    { title: "Add the terms of service link to the footer", column: "done" },

    { title: "Old waitlist popup", column: "discarded", priority: "low", color: "slate" },
    {
      title: "Launch confetti animation",
      column: "discarded",
      priority: "low",
      comments: [{ by: "human", text: "Too much for the brand. Dropped." }],
    },
  ],
};

export const HOME_AND_ERRANDS: DemoProject = {
  name: "Home and errands",
  description: "A small personal board for the life admin around a busy launch month.",
  cards: [
    { title: "Book the dentist check-up", column: "inbox", by: "human", due: 10, labels: ["health"] },
    { title: "Sort the spare room boxes", column: "inbox" },
    {
      title: "Renew the car insurance",
      column: "inbox",
      priority: "high",
      due: 14,
      comments: [{ by: "human", text: "Quotes from two companies are in the drive folder." }],
    },
    {
      title: "Find a new water filter",
      column: "inbox",
      by: "agent",
      labels: ["shopping"],
      comments: [{ by: "agent", text: "Three filters under 40 EUR. Comparison is in the card." }],
    },
    { title: "Pick up the parcel from the post office", column: "inbox", due: 2, labels: ["errand"] },
    { title: "Book the winter tire change", column: "inbox", priority: "high", due: 6, labels: ["car"] },
    { title: "Plan meals for the week", column: "inbox", by: "human", due: 1 },
    {
      title: "Plant the tomato seedlings",
      column: "ready",
      color: "red",
      checklist: [
        { text: "Buy soil", state: "done" },
        { text: "Buy seedlings", state: "todo" },
      ],
    },
    {
      title: "Fix the squeaky hallway door",
      column: "ready",
      blocked: { by: "human", reason: "Need a new hinge from the hardware shop" },
    },
    { title: "Plan the weekend hike", column: "ready", color: "teal", start: 3, due: 5, labels: ["weekend"] },
    { title: "Clear the gutters", column: "ready", priority: "normal" },
    { title: "Replace the hallway light bulb", column: "ready", color: "yellow", due: 3, labels: ["repairs"] },
    { title: "Buy supplies for the guest room", column: "ready", color: "blue", start: 4, due: 10, labels: ["shopping"] },
    { title: "Plan the family dinner", column: "ready", color: "pink", start: 7, due: 13, labels: ["home"] },
    {
      title: "Paint the bathroom ceiling",
      column: "in_progress",
      priority: "high",
      start: -2,
      due: 3,
      checklist: [
        { text: "Sand", state: "done" },
        { text: "Prime", state: "doing" },
        { text: "Paint", state: "todo" },
      ],
    },
    {
      title: "Plan the garden layout",
      column: "in_progress",
      by: "agent",
      color: "pink",
      updates: ["Two beds and one path. Sketch is in the notes."],
      comments: [{ by: "agent", text: "The south bed gets the most sun. Put the tomatoes there." }],
    },
    {
      title: "Sort the tax receipts",
      column: "in_progress",
      by: "human",
      color: "orange",
      start: -6,
      due: 16,
      labels: ["admin"],
      checklist: [
        { text: "Gather paper receipts", state: "done" },
        { text: "Export card statements", state: "doing" },
        { text: "File the deductible items", state: "todo" },
      ],
      comments: [{ by: "human", text: "A slow one, but future me will be grateful when it is finished." }],
    },
    {
      title: "Prep the guest room",
      column: "review",
      by: "human",
      color: "teal",
      start: 1,
      due: 6,
      checklist: [
        { text: "Fresh sheets", state: "done" },
        { text: "Clear the desk", state: "done" },
        { text: "Put out spare towels", state: "todo" },
      ],
    },
    { title: "Pay the water bill", column: "done", by: "human" },
    { title: "Book the flights for the June trip", column: "done" },
    { title: "Return the library books", column: "done" },
    { title: "Change the smoke alarm batteries", column: "done", color: "yellow" },
    { title: "Learn the ukulele this year", column: "discarded", color: "slate" },
    { title: "Replace the kitchen tap washer", column: "inbox", labels: ["repairs"] },
    { title: "Organise the photo albums", column: "inbox", by: "human", due: 20 },
    { title: "Buy a birthday gift for Sam", column: "ready", priority: "high", due: 6, labels: ["gifts"] },
    { title: "Book the car service", column: "ready", due: 9 },
    {
      title: "Declutter the hall cupboard",
      column: "in_progress",
      by: "human",
      start: -1,
      checklist: [
        { text: "Coats", state: "done" },
        { text: "Shoes", state: "doing" },
        { text: "Bags", state: "todo" },
      ],
    },
    {
      title: "Compare home insurance quotes",
      column: "review",
      by: "agent",
      evidence: { summary: "Cheapest option is 12% lower with the same cover." },
      comments: [{ by: "agent", text: "Two of the three quotes include the flood cover." }],
    },
    { title: "Cancel the old gym membership", column: "done" },
    { title: "Order new bin bags", column: "done", by: "agent" },
    { title: "Send the birthday invitations", column: "done", by: "human" },
    { title: "Replace the broken drawer handle", column: "done", color: "brown" },
  ],
};
