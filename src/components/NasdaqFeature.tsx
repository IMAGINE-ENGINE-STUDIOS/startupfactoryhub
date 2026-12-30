import nasdaqFeature from "@/assets/nasdaq-feature.jpg";

const NasdaqFeature = () => {
  return (
    <section className="relative w-full h-screen">
      <img 
        src={nasdaqFeature} 
        alt="Startup Factory Hub featured on NASDAQ Tower in Times Square, New York City" 
        className="w-full h-full object-cover"
        loading="lazy"
      />
      {/* Light bottom-only gradient so the image stays fully visible */}
      <div className="absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/70 via-black/30 to-transparent pointer-events-none" />

      <div className="absolute inset-x-0 bottom-0 pb-14 md:pb-20">
        <div className="container mx-auto px-4 text-white sm:px-6">
          <p className="font-semibold">As featured in</p>
          <h2 className="mt-3 max-w-3xl font-display text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-balance sm:text-5xl lg:text-6xl">
            Featured on the NASDAQ Tower
          </h2>
          <p className="mt-4 max-w-xl text-lg">Startup Factory Hub showcased in Times Square, New York City</p>
        </div>
      </div>
    </section>
  );
};

export default NasdaqFeature;
