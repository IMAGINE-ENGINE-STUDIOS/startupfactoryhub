import { useState } from "react";
import { Link } from "react-router-dom";
import "@google/model-viewer";
import { View } from "lucide-react";
import ArtemisLiveChat from "@/components/ArtemisLiveChat";
import SpaceArcade from "@/components/SpaceArcade";
import ArtemisVisitorCounter from "@/components/ArtemisVisitorCounter";
import { CesiumISSTracker } from "@/components/CesiumISSTracker";
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteFacts } from "@/components/site/Program";
import { EventPanel, EventRoom, EventShare } from "@/components/site/EventParts";

const NASA_BASE = "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models";

const SHARE_URL = "https://startupfactoryhub.com/artemis-watch-party";
const SHARE_TEXT = "Join me at the Artemis II Watch Party: NASA stream, AR, 3D models, arcade games and a live space station tracker.";

const ArtemisWatchParty = () => {
  // Started by hand so the page does not open with a video already running.
  const [playing, setPlaying] = useState(false);

  return (
    <SitePage className="site-event">
      <SiteHero
        shape="spacecraft"
        title={<>Artemis II <span className="text-accent">watch party</span></>}
        lead="Four astronauts around the Moon, on the first crewed flight beyond low Earth orbit since Apollo 17. Watch NASA's stream with founders, mentors and space fans, talk in the live room and follow the space station."
      >
        <a href="#stream" className="site-btn" onClick={() => setPlaying(true)}>Watch the stream</a>
        <EventShare url={SHARE_URL} text={SHARE_TEXT} subject="Join the Artemis II Watch Party" />
      </SiteHero>

      <SiteFacts
        facts={[
          ["Mission", "Crewed lunar flyby"],
          ["Crew", "4 astronauts"],
          ["Vehicle", "Orion on SLS Block 1"],
          ["Launch party", "April 1, 2026"],
        ]}
      />

      <div className="container mx-auto grid grid-cols-1 gap-6 px-4 py-10 sm:px-6 sm:py-14">
        <div id="stream" className="scroll-mt-28">
          <EventPanel title="NASA mission stream">
            <div className="aspect-video overflow-hidden rounded-lg border border-border bg-background">
              {playing ? (
                <iframe
                  src="https://www.youtube.com/embed/Tf_UjBMIzNo?autoplay=1&mute=1&rel=0&modestbranding=1"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share; fullscreen"
                  allowFullScreen
                  className="h-full w-full border-0"
                  title="Artemis II NASA stream"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center gap-4 p-4 text-center">
                  <button type="button" className="site-btn" onClick={() => setPlaying(true)}>Play the stream</button>
                  <p className="text-sm text-muted-foreground">Plays from YouTube, without sound at first.</p>
                </div>
              )}
            </div>
          </EventPanel>
        </div>

        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <EventPanel title="Community room">
              <EventRoom src="/live-video?room=artemis" title="Artemis community room" action="Enter the room" />
            </EventPanel>
            <ArtemisLiveChat />
          </div>
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <EventPanel title="Perseverance rover in AR">
              <p className="mb-3 text-sm text-foreground/80">Point your phone at the floor, place the rover and walk around it.</p>
              <div className="relative h-80">
                  <model-viewer
                src={`${NASA_BASE}/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`}
                alt="3D model of the NASA Perseverance Rover"
                ar
                ar-modes="webxr scene-viewer quick-look"
                ar-scale="auto"
                ar-placement="floor"
                xr-environment
                environment-image="neutral"
                auto-rotate
                camera-controls
                touch-action="pan-y"
                loading="eager"
                shadow-intensity="1.5"
                shadow-softness="0.8"
                exposure="1.1"
                camera-orbit="45deg 65deg auto"
                min-camera-orbit="auto auto 5%"
                max-camera-orbit="auto auto 200%"
                interaction-prompt="auto"
                style={{
                  width: "100%",
                  height: "100%",
                  backgroundColor: "transparent",
                  borderRadius: "0.75rem",
                }}
              >
                <button
                  slot="ar-button"
                  className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
                >
                  <View className="w-4 h-4" />
                  View in AR
                </button>
              </model-viewer>
              </div>
              <a
                href={`intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(`${NASA_BASE}/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`)}&mode=ar_preferred&title=NASA%20Perseverance%20Rover#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=https://developers.google.com/ar;end;`}
                className="site-btn mt-4 w-full sm:!hidden"
              >
                Open in Google AR
              </a>
            </EventPanel>
            <EventPanel title="Space arcade">
              <SpaceArcade />
            </EventPanel>
          </div>
        </div>

        <EventPanel title="Space station tracker" aside="Live position of the ISS">
          <CesiumISSTracker />
        </EventPanel>

        <ArtemisVisitorCounter />

        <div className="site-panel flex flex-wrap items-center justify-between gap-6 rounded-xl p-6 sm:p-8">
          <div>
            <h2 className="text-xl sm:text-2xl">Hot Deals in the space industry</h2>
            <p className="mt-2 text-foreground/80">The pitch competition that followed on April 16, 2026, in collaboration with the NASA Technology Transfer Program.</p>
          </div>
          <Link to="/hot-deals-space" className="site-btn">Go to Hot Deals</Link>
        </div>
      </div>
    </SitePage>
  );
};

export default ArtemisWatchParty;
