import { Link } from "react-router-dom";
import HotDealsEventFeedback from "@/components/HotDealsEventFeedback";
import SitePage from "@/components/site/SitePage";
import { EventShare } from "@/components/site/EventParts";

const FEEDBACK_URL = "https://startupfactoryhub.com/hot-deals/feedback";

const HotDealsFeedbackPage = () => (
  <SitePage className="site-event">
    <div className="container mx-auto max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <Link to="/hot-deals-space" className="site-link">Back to Hot Deals</Link>
      <h1 className="site-title mt-8">How was Hot Deals?</h1>
      <p className="mt-5 max-w-xl text-lg leading-relaxed text-foreground/80">
        Tell us how the event went. It takes 30 seconds, nobody sees your name, and your answers shape the next one.
      </p>
      <div className="my-8">
        <EventShare url={FEEDBACK_URL} text="Rate the Hot Deals event" subject="Rate the Hot Deals event" />
      </div>
      <HotDealsEventFeedback />
    </div>
  </SitePage>
);

export default HotDealsFeedbackPage;
