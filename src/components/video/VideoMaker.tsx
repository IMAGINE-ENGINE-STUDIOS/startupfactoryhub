import { tt } from "@/lib/tt";
import { useState } from "react";
import "@/components/build/build.css";
import AiVideo from "./AiVideo";
import BrandPromo from "./BrandPromo";

/* Video Maker: real AI videos from a description, and a composer that puts
   the member's brand, headline and call to action on top of one. */
export default function VideoMaker() {
  const [tab, setTab] = useState<"ai" | "promo">("ai");
  const [film, setFilm] = useState<{ url: string; name: string } | null>(null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="mb-4 flex shrink-0 gap-6 border-b">
        <button type="button" className="bld-tab" aria-pressed={tab === "ai"} onClick={() => setTab("ai")}>{tt("AI video")}</button>
        <button type="button" className="bld-tab" aria-pressed={tab === "promo"} onClick={() => setTab("promo")}>{tt("Brand promo")}</button>
      </div>
      <div className="min-h-0 flex-1">
        {tab === "ai"
          ? <AiVideo onBrand={(url, name) => { setFilm({ url, name }); setTab("promo"); }} />
          : <BrandPromo film={film} />}
      </div>
    </div>
  );
}
