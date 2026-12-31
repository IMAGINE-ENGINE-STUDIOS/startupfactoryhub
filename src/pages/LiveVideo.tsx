import SitePage, { SiteMessage } from '@/components/site/SitePage';
import { useSearchParams } from "react-router-dom";
import LiveVideoRoom from "@/components/LiveVideoRoom";

// One-time capacity gates (founder directives, 2026-11-24 and 2026-12-04):
// these rooms show a maximum-capacity screen to everyone; nobody enters the
// room. Membership is offered as the way to secure a spot at upcoming events.
// Remove an entry after its event.
const CAPACITY_FULL_ROOMS: Record<
  string,
  { registered: number; capacity: number; nextEvents: string; footer: string }
> = {
  "evt-startup-factory-hub-mvs6fr-8f603aa0": {
    registered: 333,
    capacity: 250,
    nextEvents: "pitch events",
    footer: "Startup Factory Hub · Pitch Event II — Tuesday, November 24, 2026",
  },
  "evt-accelerators-network-mvs6i-c637932d": {
    registered: 270,
    capacity: 250,
    nextEvents: "networking events",
    footer:
      "Startup Factory Hub · Accelerators Networking Event — Friday, December 4, 2026",
  },
};

export default function LiveVideo() {
  const [params] = useSearchParams();
  const room = params.get("room") || "main";
  const full = CAPACITY_FULL_ROOMS[room];
  if (full) {
    return (
      <SitePage>
        <SiteMessage
          shape="ticket"
          title="This live room is full"
          actions={<a href="https://startupfactoryhub.com/MEMBERSHIP" className="site-btn">Join the Members Club for $50 a month</a>}
        >
          <p>
            {full.registered} people registered for a room that holds {full.capacity}. Members get guaranteed
            access to the next {full.nextEvents}.
          </p>
          <p className="mt-4 text-sm text-muted-foreground">{full.footer}</p>
        </SiteMessage>
      </SitePage>
    );
  }
  return <LiveVideoRoom room={room} />;
}
