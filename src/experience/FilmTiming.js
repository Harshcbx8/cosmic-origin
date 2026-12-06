/**
 * Opening film (t ∈ [0,1]) — linear with scroll.
 * 0→0.08 moon · 0.09→0.11 outbound · 0.11→0.26 flyby (ends as Neptune leaves frame) ·
 * 0.26 flip → small BH · scroll grows BH → 0.40 white ·
 * 0.40→0.41 full white · 0.41+ Milky Way · 0.41→0.45 light-speed to solar arm.
 */
export const FILM = {
  moonEnd: 0.08,
  sunFaceEnd: 0.09,
  outboundEnd: 0.11,
  /** Flyby ends when Neptune clears screen — flip fires here. */
  zoomEnd: 0.26,
  /** BH scale grow starts immediately after flip. */
  sunSwellStart: 0.261,
  sunRingStart: 0.262,
  /** BH peak ~65% screen; white cover begins. */
  bhFadeStart: 0.4,
  /** Full white handoff → galaxy. */
  systemEnd: 0.41,
  /** Galaxy fully formed; light-speed dive ends near here. */
  galaxyPeak: 0.45,
  reverseStart: 0.73,
};

FILM.flybyEnd = FILM.zoomEnd;
FILM.giantMid = (FILM.zoomEnd + FILM.systemEnd) * 0.5;
FILM.blastStart = FILM.bhFadeStart;
FILM.bhScrubEnd = FILM.systemEnd;
FILM.filmEnd = FILM.systemEnd;
FILM.dimEnd = FILM.systemEnd;
