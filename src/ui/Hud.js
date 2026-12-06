import { eras, hudChips } from '../data/portfolio.js';

export class Hud {
  constructor({ chipsEl, fillEl, readoutEl, onPhaseClick }) {
    this.chipsEl = chipsEl;
    this.fillEl = fillEl;
    this.readoutEl = readoutEl;
    this.chipButtons = [];

    hudChips.forEach((chip) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'phase-chip';
      btn.textContent = chip.phase;
      btn.dataset.chip = chip.id;
      const targetEra = eras.find((e) => e.id === chip.eraIds[0]);
      btn.addEventListener('click', () => onPhaseClick?.(targetEra));
      chipsEl.appendChild(btn);
      this.chipButtons.push({ btn, chip });
    });
  }

  setProgress(t, activeEraId) {
    const pct = Math.round(t * 100);
    this.fillEl.style.width = `${pct}%`;
    this.readoutEl.textContent = `T+${t.toFixed(2)}`;

    const activeEra = eras.find((e) => e.id === activeEraId);
    const activeChip = activeEra?.chip || 'VOID';

    this.chipButtons.forEach(({ btn, chip }) => {
      btn.classList.toggle('is-active', chip.phase === activeChip);
    });
  }
}
