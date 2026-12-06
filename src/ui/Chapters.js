export class Chapters {
  constructor(root) {
    this.sections = Array.from(root.querySelectorAll('.chapter'));
  }

  setActive(id) {
    this.sections.forEach((section) => {
      section.classList.toggle('is-active', section.dataset.chapter === id);
    });
  }
}
