import { useState } from "react";
import "@google/model-viewer";
import { View } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import bgImage from "@/assets/peace-ar-space-cannabis.jpg";
import ArtemisLiveChat from "@/components/ArtemisLiveChat";
import SpaceArcade from "@/components/SpaceArcade";
import HotDealsDJConsole from "@/components/HotDealsDJConsole";
import InteractiveMandala from "@/components/peace/InteractiveMandala";
import SitePage, { SiteHero } from "@/components/site/SitePage";
import { SiteFacts } from "@/components/site/Program";
import { EventPanel, EventRoom, EventShare } from "@/components/site/EventParts";

const SHARE_URL = "https://startupfactoryhub.com/peacear";
// Single shared 200-seat event room (created once, reused by every attendee).
const SHARED_ROOM_URL =
  "/live-video?room=peace-ar-summit";
const SHARE_TEXT =
  "Join PEACE/AR — a luxury online summit on cannabis in space. Live room for 200, AR models, mandalas, arcade and a virtual DJ.";

const KHRONOS =
  "https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0";
const NASA = "https://raw.githubusercontent.com/nasa/NASA-3D-Resources/master/3D%20Models";

/** Topic-related AR exhibits — NASA hardware, cultivation, botany and lab gear. */
const AR_PICKS = [
  { id: "nasa-rover", name: "NASA Rover", src: `${NASA}/Mars%202020%20Perseverance%20Rover/Mars%202020%20Perseverance%20Rover.glb`, note: "Mars 2020 Perseverance — NASA 3D Resources" },
  { id: "nasa-rover-mer", name: "Rover MER-B", src: `${NASA}/Mars%20Exploration%20Rover%20-%20Opportunity%20%28MER-B%29/Mars%20Exploration%20Rover%20-%20Opportunity%20%28MER-B%29.glb`, note: "Opportunity rover — surface science platform" },
  { id: "avocado", name: "Botany Sample", src: `${KHRONOS}/Avocado/glTF-Binary/Avocado.glb`, note: "Microgravity plant specimen" },
  { id: "lantern", name: "Grow Light", src: `${KHRONOS}/Lantern/glTF-Binary/Lantern.glb`, note: "Full-spectrum lighting rig" },
  { id: "water-bottle", name: "Nutrient Flask", src: `${KHRONOS}/WaterBottle/glTF-Binary/WaterBottle.glb`, note: "Hydroponic nutrient vessel" },
  { id: "boom-box", name: "Sound System", src: `${KHRONOS}/BoomBox/glTF-Binary/BoomBox.glb`, note: "Summit DJ hardware" },
  { id: "gateway-station", name: "Orbital Greenhouse", src: `${NASA}/Gateway/Gateway%20Core.glb`, note: "Deep-space habitat module" },
  { id: "nasa-astronaut", name: "Crew Botanist", src: `${NASA}/Astronaut/Astronaut.glb`, note: "Life-sciences crew member" },
];

export default function PeaceAR() {
  const { role } = useUserRole();
  const [modelIndex, setModelIndex] = useState(0);
  const model = AR_PICKS[modelIndex];

  return (
    <SitePage className="site-event">
      <SiteHero
        visual={
          <img
            src={bgImage}
            alt="Greenhouse dome in orbit, with cannabis plants above the Earth"
            width={1920}
            height={1088}
            className="aspect-[4/3] w-full rounded-xl object-cover"
          />
        }
        title={<>Cannabis <span className="text-accent">in space</span></>}
        lead="PEACE/AR is an online summit for founders, researchers and investors working on cultivation, biotech and wellness beyond Earth. Meet in the live room, place the exhibits in your own room and play with the mandala."
      >
        <a href="#room" className="site-btn">Go to the live room</a>
        <EventShare url={SHARE_URL} text={SHARE_TEXT} subject="PEACE/AR — Cannabis in Space Summit" />
      </SiteHero>

      <SiteFacts
        facts={[
          ["Focus", "Science, cultivation and wellness in microgravity"],
          ["Format", "Panels, demos and open networking"],
          ["Place", "Online, open worldwide"],
          ["Live room", "Up to 200 people"],
        ]}
      />

      <div className="container mx-auto grid grid-cols-1 gap-6 px-4 py-10 sm:px-6 sm:py-14">
        <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="grid min-w-0 grid-cols-1 gap-6">
            <div id="room" className="scroll-mt-28">
              <EventPanel title="Live room">
                <EventRoom src={SHARED_ROOM_URL} title="PEACE/AR live room" action="Enter the live room" />
              </EventPanel>
            </div>
            <ArtemisLiveChat />
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-6">
            <EventPanel title="Exhibits in AR">
              <div className="mb-3 flex flex-wrap gap-1.5">
                {AR_PICKS.map((m, i) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-pressed={i === modelIndex}
                    onClick={() => setModelIndex(i)}
                    className={`rounded-md border px-2.5 py-1.5 text-sm ${
                      i === modelIndex ? "border-primary bg-primary/20 text-foreground" : "border-border text-foreground/80 hover:border-primary"
                    }`}
                  >
                    {m.name}
                  </button>
                ))}
              </div>
              <div className="relative h-72">
                <model-viewer
                  key={model.id}
                  src={model.src}
                  alt={`3D model of ${model.name}`}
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
                  shadow-intensity="1.4"
                  exposure="1.1"
                  camera-orbit="45deg 65deg auto"
                  style={{ width: "100%", height: "100%", backgroundColor: "transparent", borderRadius: "0.75rem" }}
                >
                  <button
                    slot="ar-button"
                    className="absolute bottom-3 right-3 z-10 flex items-center gap-1.5 rounded-md bg-primary px-3 py-2 text-sm font-semibold text-primary-foreground"
                  >
                    <View className="w-4 h-4" /> View in AR
                  </button>
                </model-viewer>
              </div>
              <p className="mt-2 text-sm text-muted-foreground">{model.note}</p>
              <a
                href={`intent://arvr.google.com/scene-viewer/1.0?file=${encodeURIComponent(model.src)}&mode=ar_preferred&title=${encodeURIComponent(model.name)}#Intent;scheme=https;package=com.google.android.googlequicksearchbox;action=android.intent.action.VIEW;S.browser_fallback_url=https://developers.google.com/ar;end;`}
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

        <EventPanel title="Interactive mandala" aside="Move inside it to bend it">
          <InteractiveMandala height={440} />
        </EventPanel>

        {role === "admin" && (
          <EventPanel title="Virtual DJ" aside="Only administrators see this">
            <div className="overflow-x-auto"><HotDealsDJConsole /></div>
          </EventPanel>
        )}
      </div>
    </SitePage>
  );
}
