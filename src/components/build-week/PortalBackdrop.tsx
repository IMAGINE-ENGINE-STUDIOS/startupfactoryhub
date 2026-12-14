import MatrixEffect from '@/components/MatrixEffect';

/**
 * The Build Week portal's full-page backdrop (founder order 2026-12-14):
 * her cyberpunk cityscape is THE background of the whole portal — home,
 * city lobbies and project pages — fixed and covering the viewport,
 * with the Matrix rain running OVER the image across the entire view
 * (never boxed into a hero or banner), and a dark scrim between them so
 * the glass panels and text stay readable.
 *
 * Layer order (all fixed, all behind the page content at z-10):
 *   1. the cyberpunk city image (cover, centered)
 *   2. a dark navy scrim / vignette over the image
 *   3. the Matrix rain canvas (MatrixEffect, fixed) at low opacity
 *
 * MatrixEffect already respects prefers-reduced-motion (it paints a
 * static field instead of animating) and caps its work to one canvas.
 */
export const BW_CYBERPUNK_BG_URL = '/images/build-week/cyberpunk-city.jpg';

export default function PortalBackdrop() {
  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0"
        style={{
          backgroundImage: `url(${BW_CYBERPUNK_BG_URL})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      />
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(2,6,16,0.78) 0%, rgba(2,6,16,0.66) 40%, rgba(2,6,16,0.82) 100%)',
        }}
      />
      <MatrixEffect position="fixed" opacity={0.13} />
    </>
  );
}
