/**
 * Cosmic Origin Portfolio — era film + content
 * Story: Home (Earth/Moon/Sun) → Well sucks all → Bang → Galaxy/Solar rebuild → Earth + ISS return
 */

import { FILM } from '../experience/FilmTiming.js';

export const profile = {
  name: 'Harsh Gupta',
  role: 'Software Developer',
  tagline:
    'Building real-world products, web applications, and intelligent systems across frontend, backend, and ML.',
  bio: "I'm Harsh, a Software Developer passionate about building scalable web applications and intelligent systems. I work across full-stack development, backend systems, and AI/ML to transform ideas into practical products that solve real-world problems.",
  resume:
    'https://drive.google.com/file/d/1dwU3vL7TasUlS47uNt6ZmSFYF8CtgdEd/view?usp=drive_link',
  location: 'Delhi, India',
};

export const timeline = [
  { year: '2020', label: 'High School' },
  { year: '2022', label: 'Senior Secondary' },
  { year: '2024', label: 'SIH Semi-Finalist' },
  { year: 'Now', label: 'Full-Stack & AI' },
];

export const projects = [
  {
    id: 'findit',
    title: 'FindIt-Nexus',
    short:
      'Location-based marketplace connecting local businesses and service discovery with realtime geospatial search.',
    tech: ['Next.js', 'React', 'Node.js', 'Sanity', 'Clerk', 'Stripe', 'Firebase'],
    github: 'https://github.com/Harshcbx8/FindIt-Nexus',
    live: null,
    color: 0x3dd6c6,
  },
  {
    id: 'visual-ai',
    title: 'VISUAL-AI',
    short:
      'Multimodal AI platform integrating text, voice, image, video, and gesture with a realtime Three.js visualization layer.',
    tech: ['Python', 'TensorFlow', 'NLP', 'Three.js', 'WebGL'],
    github: 'https://github.com/Harshcbx8/Visual-Ai',
    live: 'https://visual-ai-modal.vercel.app/',
    color: 0x5b8cff,
  },
  {
    id: 'cadv',
    title: 'CADV',
    short:
      'AI medical imaging system for cardiac abnormality detection with deep learning segmentation and 3D visualization.',
    tech: ['PyTorch', 'FastAPI', 'Streamlit', 'TorchIO', 'PyVista'],
    github: 'https://github.com/Harshcbx8/CADV',
    live: null,
    color: 0xe8a838,
  },
  {
    id: 'sih',
    title: 'SIH 2024 Ticketing',
    short:
      'Multilingual chatbot ticketing system with NLP, secure payments, and a React booking experience.',
    tech: ['React', 'Python', 'NLP', 'Firebase', 'REST'],
    github: 'https://github.com/Harshcbx8/SIH-Project',
    live: null,
    color: 0xff6b4a,
  },
  {
    id: 'sports',
    title: 'Sports Plays',
    short:
      'Front-end sports site showcasing plays, match summaries, and player insights with responsive design.',
    tech: ['HTML', 'CSS', 'JavaScript'],
    github: 'https://github.com/Harshcbx8/SportsPlays',
    live: 'https://harshcbx8.github.io/SportsPlays/',
    color: 0x7dffb3,
  },
];

export const skillGroups = [
  {
    id: 'languages',
    title: 'Languages',
    items: ['JavaScript', 'TypeScript', 'Java', 'Python', 'C', 'C++'],
  },
  {
    id: 'web',
    title: 'Web',
    items: ['HTML5', 'CSS3', 'Tailwind', 'Bootstrap', 'REST APIs'],
  },
  {
    id: 'frontend',
    title: 'Frontend',
    items: ['React', 'Next.js', 'Three.js', 'ShadCN/UI', 'Framer Motion'],
  },
  {
    id: 'backend',
    title: 'Backend',
    items: ['Node.js', 'Express', 'FastAPI', 'Serverless'],
  },
  {
    id: 'data',
    title: 'Data',
    items: ['MongoDB', 'SQL', 'Firebase'],
  },
  {
    id: 'aiml',
    title: 'AI / ML',
    items: ['PyTorch', 'TensorFlow', 'NumPy', 'Pandas', 'Scikit-learn', 'OpenCV'],
  },
];

export const skills = [
  { id: 'js', label: 'JavaScript', group: 0 },
  { id: 'ts', label: 'TypeScript', group: 0 },
  { id: 'py', label: 'Python', group: 0 },
  { id: 'java', label: 'Java', group: 0 },
  { id: 'react', label: 'React', group: 1 },
  { id: 'next', label: 'Next.js', group: 1 },
  { id: 'three', label: 'Three.js', group: 1 },
  { id: 'node', label: 'Node.js', group: 2 },
  { id: 'express', label: 'Express', group: 2 },
  { id: 'fastapi', label: 'FastAPI', group: 2 },
  { id: 'mongo', label: 'MongoDB', group: 3 },
  { id: 'sql', label: 'SQL', group: 3 },
  { id: 'firebase', label: 'Firebase', group: 3 },
  { id: 'torch', label: 'PyTorch', group: 4 },
  { id: 'tf', label: 'TensorFlow', group: 4 },
  { id: 'opencv', label: 'OpenCV', group: 4 },
];

export const achievements = [
  {
    id: 'leetcode',
    title: '650+ DSA Problems',
    short: 'LeetCode and interview prep across algorithms and complexity analysis.',
    href: 'https://leetcode.com/u/Harsh_Gupta_cbx8/',
  },
  {
    id: 'sih',
    title: 'SIH 2024 Semi-Finalist',
    short: 'Smart India Hackathon national innovation competition.',
    href: 'https://github.com/Harshcbx8/SIH-Project',
  },
  {
    id: 'hacktoberfest',
    title: 'Hacktoberfest 2024',
    short: 'Open-source contributions across collaborative repositories.',
    href: 'https://github.com/Harshcbx8',
  },
  {
    id: 'swayam',
    title: 'Energy Literacy — SWAYAM',
    short: 'Sustainable energy systems and their impact on technology.',
    href: 'https://drive.google.com/file/d/1Rtn33M2rK4HpgtP8IOtlzBnb9_QdiUoI/view?usp=sharing',
  },
];

export const social = {
  linkedin: 'https://www.linkedin.com/in/harsh-gupta-developer-cbx8/',
  github: 'https://github.com/Harshcbx8',
  instagram: 'https://www.instagram.com/_hharxh__/',
  x: 'https://x.com/HarshGupta4289',
};

export const contact = {
  hire: 'assets/html/hire.html',
  contribute: 'assets/html/contactme.html',
};

/**
 * Story beats:
 * HOME open → WELL suck → BANG → COLLECT → STARS → SUN → WORLDS → OCEAN → ORBIT → HOME return
 */
export const eras = [
  {
    id: 'origin',
    range: [0.0, FILM.systemEnd],
    phase: 'HOME',
    chip: 'HOME',
    title: 'Harsh Gupta',
    support: 'Moon elevate → flyby → white sun rings → Milky Way dive.',
    overlay: 'origin',
  },
  {
    id: 'well',
    range: [FILM.systemEnd, 0.52],
    phase: 'WELL',
    chip: 'WELL',
    title: 'The Well',
    support: 'White splash → tornado energy — the well opens.',
    overlay: 'well',
  },
  {
    id: 'bang',
    range: [0.52, 0.58],
    phase: 'BANG',
    chip: 'BANG',
    title: 'Big Bang',
    support: 'Particle tornado around a luminous energy core.',
    overlay: 'bang',
  },
  {
    id: 'collect',
    range: [0.58, 0.66],
    phase: 'COLLECT',
    chip: 'BANG',
    title: 'Matter Gathers',
    support: 'Zoom through the rings as structure gathers.',
    overlay: 'collect',
  },
  {
    id: 'stars',
    range: [0.66, FILM.reverseStart],
    phase: 'STARS',
    chip: 'BANG',
    title: 'Galaxy Forms',
    support: 'Pull back toward the solar overview.',
    overlay: 'stars',
  },
  {
    id: 'sun',
    range: [FILM.reverseStart, 0.85],
    phase: 'SUN',
    chip: 'SUN',
    title: 'Return Pass',
    support: 'Reverse the outbound path — back through the system.',
    overlay: 'sun',
  },
  {
    id: 'worlds',
    range: [0.85, 0.92],
    phase: 'WORLDS',
    chip: 'WORLDS',
    title: 'World Forge',
    support: 'Planets reappear on the homeward flight.',
    overlay: 'worlds',
  },
  {
    id: 'ocean',
    range: [0.92, 0.95],
    phase: 'WORMHOLE',
    chip: 'GATE',
    title: 'Approach',
    support: 'Final approach corridor.',
    overlay: 'ocean',
  },
  {
    id: 'orbit',
    range: [0.95, 0.98],
    phase: 'ORBIT',
    chip: 'ORBIT',
    title: 'Space Age',
    support: 'High-fidelity ISS, asteroid belt, and skill network.',
    overlay: 'orbit',
  },
  {
    id: 'home',
    range: [0.98, 1.0],
    phase: 'HOME',
    chip: 'HOME',
    title: 'Earth · Delhi',
    support: 'Home — same Earth beat as the opening, reversed.',
    overlay: 'home',
  },
];

export const hudChips = [
  { id: 'home', phase: 'HOME', eraIds: ['origin', 'home'] },
  { id: 'well', phase: 'WELL', eraIds: ['well'] },
  { id: 'bang', phase: 'BANG', eraIds: ['bang', 'collect', 'stars'] },
  { id: 'sun', phase: 'SUN', eraIds: ['sun'] },
  { id: 'worlds', phase: 'WORLDS', eraIds: ['worlds'] },
  { id: 'ocean', phase: 'GATE', eraIds: ['ocean'] },
  { id: 'orbit', phase: 'ORBIT', eraIds: ['orbit'] },
];

export const chapters = eras;
