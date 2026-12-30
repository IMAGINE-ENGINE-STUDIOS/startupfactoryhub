import { useState } from "react";
import SpaceModelViewer from "@/components/SpaceModelViewer";
import SpaceArcade from "@/components/SpaceArcade";
import PartnersCarousel from "@/components/PartnersCarousel";
import HotDealsVoting from "@/components/HotDealsVoting";
import HotDealsWinner from "@/components/HotDealsWinner";
import HotDealsAgenda from "@/components/HotDealsAgenda";
import HotDealsSpeakers from "@/components/HotDealsSpeakers";
import HotDealsLiveChat from "@/components/HotDealsLiveChat";
import HotDealsDJConsole from "@/components/HotDealsDJConsole";
import HotDealsEventFeedback from "@/components/HotDealsEventFeedback";
import PersonalRadio from "@/components/dj/PersonalRadio";
import DJMicrophone from "@/components/dj/DJMicrophone";
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { EventPanel, EventRoom, EventShare } from "@/components/site/EventParts";

const NASA_BASE = "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models";

const SPACE_MODELS = [
  { name: "Apollo Lunar Module", src: `${NASA_BASE}/Apollo%20Lunar%20Module/Apollo%20Lunar%20Module.glb`, alt: "Apollo Lunar Module" },
  { name: "Perseverance Rover", src: `${NASA_BASE}/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`, alt: "Perseverance Rover" },
  { name: "James Webb Telescope", src: `${NASA_BASE}/James%20Webb%20Space%20Telescope%20(A)/James%20Webb%20Space%20Telescope%20(A).glb`, alt: "James Webb Telescope" },
];

const SHARE_TEXT =
  "Hot Deals in the Space Industry — Live startup pitches, voting, NASA AR models & more! In collaboration with NASA Technology Transfer Program.";

const HotDealsPortal = () => {
  const [showDJ, setShowDJ] = useState(false);

  return (
    <SitePage className="site-event">
      <PersonalRadio />
      {/* Always mounted, so an announcement goes on while the console is hidden. */}
      <DJMicrophone audioContext={null} destination={null} disabled={false} hidden={!showDJ} />

      <SiteHero
        shape="rocket"
        title={<>Hot Deals in the <span className="text-accent">space industry</span></>}
        lead="A global pitch competition for aerospace and deep tech startups, held online on April 16, 2026. The agenda, the pitch room and the chat stay open here."
      >
        <a href="#agenda" className="site-btn">See the agenda</a>
        <EventShare
          url={window.location.origin + "/hot-deals-space"}
          text={SHARE_TEXT}
          subject="Hot Deals in the Space Industry"
        />
      </SiteHero>

      <div className="container mx-auto grid grid-cols-1 gap-6 px-4 py-10 sm:px-6 sm:py-14">
        <HotDealsWinner />
        <div id="agenda" className="scroll-mt-28">
          <HotDealsAgenda />
        </div>
        <HotDealsVoting />

        <EventPanel title="Live pitch room">
          <EventRoom src="/live-video?room=hotdeals" title="Hot Deals live pitch room" action="Enter the pitch room" />
        </EventPanel>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <HotDealsLiveChat />
          <HotDealsSpeakers />
        </div>

        <HotDealsEventFeedback />

        <EventPanel
          title="DJ console"
          aside={
            <button type="button" className="site-link" aria-expanded={showDJ} onClick={() => setShowDJ((v) => !v)}>
              {showDJ ? "Hide the console" : "Open the console"}
            </button>
          }
        >
          {showDJ ? (
            <>
              {/* Between phone and computer the decks only fit sideways. */}
              <p className="hidden rounded-lg border border-border p-8 text-center md:portrait:block lg:portrait:hidden">
                Turn your tablet sideways to use the console.
              </p>
              <div className="overflow-x-auto md:portrait:hidden lg:portrait:block">
                <HotDealsDJConsole />
              </div>
            </>
          ) : (
            <p className="text-foreground/80">Two decks, effects and a microphone for the music of the event.</p>
          )}
        </EventPanel>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
          <EventPanel title="Spacecraft in 3D">
            <SpaceModelViewer models={SPACE_MODELS} defaultIndex={0} compact />
          </EventPanel>
          <EventPanel title="Space arcade">
            <SpaceArcade />
          </EventPanel>
        </div>
      </div>

      <PartnersCarousel />
    </SitePage>
  );
};

export default HotDealsPortal;
