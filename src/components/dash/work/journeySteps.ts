import type { ShapeName } from "@/components/about/codeShapes";
import type { WorkText } from "@/translations/dashWork";
import type { JourneyStep } from "@/hooks/useResources";

export interface Task {
  id: string;
  text: string;
  completed: boolean;
}

export interface StepDef {
  /** Stored in roadmap_progress.step_id. */
  id: string;
  title: WorkText;
  text: WorkText;
  /** The filter the resources of this step are stored under. */
  stage: JourneyStep;
  shape: ShapeName;
  tasks: [id: string, text: WorkText][];
}

/** In the order they are walked: step 7 was added later and comes before 6. */
export const STEPS: StepDef[] = [
  {
    id: "1", title: "Idea Validation", stage: "idea", shape: "brain",
    text: "Validate your startup idea with market research and customer interviews",
    tasks: [
      ["iv-1", "Define problem statement"],
      ["iv-2", "Identify target audience"],
      ["iv-3", "Conduct customer interviews (min 10)"],
      ["iv-4", "Validate problem-solution fit"],
    ],
  },
  {
    id: "2", title: "Market Research", stage: "research", shape: "globe",
    text: "Deep dive into your target market, competitors, and industry trends",
    tasks: [
      ["mr-1", "Analyze top 5 competitors"],
      ["mr-2", "Calculate Total Addressable Market (TAM)"],
      ["mr-3", "Define unique value proposition"],
      ["mr-4", "Create buyer personas"],
    ],
  },
  {
    id: "3", title: "MVP Development", stage: "mvp", shape: "chip",
    text: "Build your minimum viable product and test core features",
    tasks: [
      ["mvp-1", "Define core features"],
      ["mvp-2", "Choose technology stack"],
      ["mvp-3", "Build working prototype"],
      ["mvp-4", "Conduct internal testing"],
    ],
  },
  {
    id: "4", title: "User Validation", stage: "validation", shape: "orb",
    text: "Test your MVP with real users and gather feedback",
    tasks: [
      ["uv-1", "Recruit beta testers"],
      ["uv-2", "Conduct usability testing"],
      ["uv-3", "Gather user feedback"],
      ["uv-4", "Iterate based on feedback"],
    ],
  },
  {
    id: "5", title: "Product Launch", stage: "launch", shape: "rocket",
    text: "Launch your product to the market with a comprehensive go-to-market strategy",
    tasks: [
      ["pl-1", "Finalize marketing materials"],
      ["pl-2", "Set up analytics tracking"],
      ["pl-3", "Launch on Product Hunt"],
      ["pl-4", "Announce on social media"],
    ],
  },
  {
    id: "7", title: "Get Customers, Sell & Grow", stage: "launch", shape: "city",
    text: "List what you sell, start conversations, close your first sales and grow from real traction",
    tasks: [
      ["gc-1", "List what you sell on your public page (Products & Services tab)"],
      ["gc-2", "Make your startup profile easy to find in the network"],
      ["gc-3", "Start conversations with potential customers"],
      ["gc-4", "Reply to every inquiry in your inbox"],
      ["sg-1", "Make your first sale through your public page checkout"],
      ["sg-2", "Follow up with every buyer and ask for a referral"],
      ["sg-3", "Review your traction every week: views, conversations, sales"],
    ],
  },
  {
    id: "6", title: "Funding", stage: "growth", shape: "growth",
    text: "Prepare your deck and financial model, meet investors and close your round",
    tasks: [
      ["gf-1", "Create investor pitch deck"],
      ["gf-2", "Build 3-year financial model"],
      ["gf-3", "Identify target investors (VCs/Angels)"],
      ["gf-4", "Schedule investor meetings"],
      ["gf-5", "Complete due diligence process"],
      ["gf-6", "Use your traction (profile views, conversations, sales) in investor conversations"],
    ],
  },
];

export const CUSTOM_SHAPE: ShapeName = "spacecraft";
export const JOURNEY_SHAPES: readonly ShapeName[] = [...STEPS.map((s) => s.shape), CUSTOM_SHAPE];

export const TRL: [title: WorkText, text: WorkText][] = [
  ["Basic Principles", "Basic principles observed and reported"],
  ["Concept Formulated", "Technology concept and/or application formulated"],
  ["Proof of Concept", "Experimental proof of concept demonstrated"],
  ["Lab Validation", "Technology validated in laboratory environment"],
  ["Relevant Environment", "Technology validated in relevant environment"],
  ["Demonstration", "Technology demonstrated in relevant environment"],
  ["Prototype Demo", "System prototype demonstration in operational environment"],
  ["System Complete", "System complete and qualified through test and demonstration"],
  ["System Proven", "Actual system proven through successful mission operations"],
  ["Production Ready", "System ready for full commercial deployment"],
];
