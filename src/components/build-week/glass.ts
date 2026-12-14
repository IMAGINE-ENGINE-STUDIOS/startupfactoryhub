/**
 * Build Week portal — the Liquid Glass recipe, defined ONCE.
 *
 * Founder order (2026-12-14): "the design needs to be glassmorphic tech
 * style — of everything." The recipe translates her approved Liquid Glass
 * language (design record: studio-visual-tools/popup-design/APPROVED.md —
 * crystal translucent surface, specular edge highlights, light refraction
 * at the rim, floating shadow; refraction trades opacity↔strength only,
 * never distortion) onto this portal's dark futuristic theme: deep-navy
 * backdrop (#080B12 family), Matrix/Tron animation behind, teal→cyan
 * platform accents.
 *
 * Founder order (2026-12-14, cyberpunk pass): NO rounded corners anywhere
 * in the portal — every radius in this recipe is SQUARE (rounded-[2px],
 * a hairline chamfer so neon edges don't alias), and the portal backdrop
 * is her cyberpunk cityscape (see PortalBackdrop.tsx).
 *
 * Every portal surface uses one of these strings — never a hand-tuned
 * one-off, and never a flat opaque dark box:
 *
 *   BW_GLASS_CARD   main panels (the shadcn Cards): translucent gradient
 *                   fill — bright cyan-white light entering top-left
 *                   (rgba(165,243,252,0.13)) falling to deep navy glass
 *                   (rgba(4,16,31,0.38)) — over backdrop-blur-xl +
 *                   saturate-150; a REAL 1px bright hairline
 *                   (border-white/25); specular top edge
 *                   (inset 0 1px 0 white/32) + teal rim light at the base
 *                   (inset 0 -1px 0 teal/10); floating depth shadow; the
 *                   SQUARE cyberpunk corner (rounded-[2px]).
 *   BW_GLASS_PANEL  panels/rows nested inside a glass card — lighter
 *                   frost (white/5 fill, white/16 hairline).
 *   BW_GLASS_DASHED empty/placeholder slots inside glass — same frost,
 *                   dashed rim.
 *   BW_GLASS_CHIP   small deep-glass chips that must stay readable
 *                   (countdown cells, the Lovable code): brighter cyan
 *                   hairline (cyan-200/40), deeper navy base.
 *   BW_GLASS_HERO   the hero shells that sit over the Matrix rain —
 *                   near-clear glass (white/4 + a 3px blur) so the rain
 *                   refracts through, with a strong specular top edge.
 *   BW_GLASS_FRAME  thin glass frame around the live globe.
 *   BW_GLASS_INPUT  form fields inside glass panels: translucent fill,
 *                   bright edge, cyan focus ring.
 *   BW_GLASS_BUTTON secondary/outline buttons inside glass panels:
 *                   translucent fill, bright edge, brighter on hover.
 *                   (Primary CTAs keep their lit accent fill — they are
 *                   the light source, like the banner's bulbs.)
 *   BW_GLASS_ALERT  the amber submissions-closed banner, as amber glass.
 */

export const BW_GLASS_CARD =
  'min-w-0 rounded-[2px] border border-white/25 bg-[linear-gradient(155deg,rgba(165,243,252,0.13),rgba(45,212,191,0.05)_40%,rgba(4,16,31,0.38)_80%)] backdrop-blur-xl backdrop-saturate-150 shadow-[inset_0_1px_0_rgba(255,255,255,0.32),inset_0_-1px_0_rgba(45,212,191,0.10),inset_1px_0_0_rgba(255,255,255,0.06),0_22px_48px_-20px_rgba(0,0,0,0.8),0_0_32px_rgba(45,212,191,0.10)] transition-shadow duration-300 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.42),inset_0_-1px_0_rgba(45,212,191,0.14),inset_1px_0_0_rgba(255,255,255,0.08),0_24px_54px_-20px_rgba(0,0,0,0.85),0_0_46px_rgba(45,212,191,0.20)]';

export const BW_GLASS_PANEL =
  'rounded-[2px] border-white/[0.16] bg-white/[0.05] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.16),inset_0_-1px_0_rgba(45,212,191,0.05)]';

export const BW_GLASS_DASHED =
  'rounded-[2px] border-white/25 bg-white/[0.04] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.10)]';

export const BW_GLASS_CHIP =
  'rounded-[2px] border-cyan-200/40 bg-[linear-gradient(160deg,rgba(165,243,252,0.14),rgba(2,10,24,0.55))] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.30),0_0_18px_rgba(34,211,238,0.18)]';

export const BW_GLASS_HERO =
  'rounded-[2px] border-white/25 bg-white/[0.04] backdrop-blur-[3px] shadow-[inset_0_1px_0_rgba(255,255,255,0.28),inset_0_-40px_70px_-40px_rgba(45,212,191,0.22),0_24px_50px_-24px_rgba(0,0,0,0.8)]';

export const BW_GLASS_FRAME =
  'rounded-[2px] border-white/25 bg-white/[0.04] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_0_30px_rgba(45,212,191,0.10)]';

export const BW_GLASS_INPUT =
  'rounded-[2px] border-white/25 bg-white/[0.06] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14),inset_0_10px_18px_-12px_rgba(0,0,0,0.6)] placeholder:text-slate-400 focus-visible:border-cyan-200/50 focus-visible:ring-cyan-300/40';

export const BW_GLASS_BUTTON =
  'rounded-[2px] border-white/30 bg-white/[0.07] backdrop-blur-md text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.25),0_0_16px_rgba(45,212,191,0.10)] hover:border-white/45 hover:bg-white/[0.14] hover:text-white';

export const BW_GLASS_ALERT =
  'rounded-[2px] border-amber-200/35 bg-amber-300/[0.08] backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_0_24px_rgba(251,191,36,0.08)]';
