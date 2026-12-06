import { projects } from '../data/portfolio.js';

export class ProjectPanel {
  constructor(root) {
    this.root = root;
    this.title = root.querySelector('#panel-title');
    this.short = root.querySelector('#panel-short');
    this.tech = root.querySelector('#panel-tech');
    this.links = root.querySelector('#panel-links');
    this.closeBtn = root.querySelector('#panel-close');
    this.closeBtn.addEventListener('click', () => this.close());
  }

  open(projectId) {
    const project = projects.find((p) => p.id === projectId);
    if (!project) return;

    this.title.textContent = project.title;
    this.short.textContent = project.short;
    this.tech.innerHTML = project.tech.map((item) => `<li>${item}</li>`).join('');

    const links = [];
    if (project.github) {
      links.push(`<a href="${project.github}" target="_blank" rel="noopener">GitHub</a>`);
    }
    if (project.live) {
      links.push(`<a href="${project.live}" target="_blank" rel="noopener">Live</a>`);
    }
    this.links.innerHTML = links.join('');
    this.root.hidden = false;
  }

  close() {
    this.root.hidden = true;
  }
}
