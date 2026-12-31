import { useEffect, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import { useProgramTexts } from "@/translations/programs";
import orlandoWeek from "@/assets/ignition/orlando-week.mp4.asset.json";
import pitchDay from "@/assets/ignition/pitch-day.mp4.asset.json";
import mentorship from "@/assets/ignition/mentorship.mp4.asset.json";
import advisory from "@/assets/ignition/advisory.mp4.asset.json";
import incorporation from "@/assets/ignition/incorporation.mp4.asset.json";
import webinars from "@/assets/ignition/webinars.mp4.asset.json";
import industryDay from "@/assets/ignition/industry-day.mp4.asset.json";
import networking from "@/assets/ignition/networking.mp4.asset.json";
import mediaExposure from "@/assets/ignition/media-exposure.mp4.asset.json";

// In the order of the deliverables in the texts.
const VIDEOS = [orlandoWeek, pitchDay, mentorship, advisory, incorporation, webinars, industryDay, networking, mediaExposure].map((v) => v.url);

/** The nine deliverables as one film, edge to edge. Only the one on screen is downloaded. */
export default function IgnitionReel() {
  const { ignition: t } = useProgramTexts();
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const namesRef = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  const [visible, setVisible] = useState(false);
  const [index, setIndex] = useState(0);
  const [shown, setShown] = useState(false);
  const [chosen, setChosen] = useState(false);
  const [playing, setPlaying] = useState(() => !window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);

  useEffect(() => {
    if (!sectionRef.current) return;
    const nearby = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "500px" });
    const seen = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.15 });
    nearby.observe(sectionRef.current);
    seen.observe(sectionRef.current);
    return () => {
      nearby.disconnect();
      seen.disconnect();
    };
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !near) return;
    video.muted = true;
    if (playing && visible) video.play().catch(() => undefined);
    else video.pause();
  }, [playing, visible, near, index]);

  const show = (i: number, byHand: boolean) => {
    if (byHand) setChosen(true);
    if (i === index) return;
    setShown(false);
    setIndex(i);
    const list = namesRef.current;
    const name = list?.children[i] as HTMLElement | undefined;
    if (list && name && list.scrollWidth > list.clientWidth) list.scrollTo({ left: name.offsetLeft - 16, behavior: "smooth" });
  };
  const item = t.deliverables[index];

  return (
    <section ref={sectionRef} id="what-you-get" className="ign-reel scroll-mt-16" aria-label={t.reelTitle}>
      <h2 className="ign-h2 px-4 pb-8 pt-16 sm:px-6 lg:hidden">{t.reelTitle}</h2>
      <video
        ref={videoRef}
        src={near ? VIDEOS[index] : undefined}
        muted
        playsInline
        preload="auto"
        aria-hidden="true"
        // It moves on by itself until the visitor picks one, which then repeats.
        loop={chosen}
        onEnded={() => show((index + 1) % VIDEOS.length, false)}
        onLoadedData={() => setShown(true)}
        style={{ opacity: shown ? 1 : 0 }}
      />
      <div className="lg:container lg:mx-auto lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:gap-16 lg:px-6 lg:py-20">
        <div className="lg:flex lg:flex-col lg:justify-between">
          <h2 className="ign-h2 hidden max-w-2xl lg:mb-10 lg:block lg:!text-[clamp(2.5rem,4.6vw,4.5rem)]">{t.reelTitle}</h2>
          <div ref={namesRef} className="ign-names relative">
            {t.deliverables.map((d, i) => (
              <button key={d.title} type="button" className="ign-face" aria-pressed={i === index} onClick={() => show(i, true)}>
                {d.title}
              </button>
            ))}
          </div>
        </div>
        <div className="flex min-h-[13rem] items-start gap-5 px-4 pb-14 sm:px-6 lg:items-end lg:justify-end lg:gap-0 lg:p-0 lg:pe-16">
          <button
            type="button"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? t.pause : t.play}
            title={playing ? t.pause : t.play}
            className="grid h-11 w-11 flex-none place-items-center bg-primary text-primary-foreground transition-colors hover:bg-foreground"
          >
            {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <p aria-live={chosen ? "polite" : "off"} className="flex-1 text-lg leading-relaxed lg:max-w-md lg:bg-[hsl(200_40%_3%/0.82)] lg:p-6">
            {item.desc}
          </p>
        </div>
      </div>
    </section>
  );
}
