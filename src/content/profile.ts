export const PROFILE = {
  name: 'Muhammad Arham Khan',
  shortName: 'Arham Khan',
  initials: 'MAK',
  subjects: 'Security research · Systems · Detection',
  role: 'Security and systems engineer · Site Reliability Engineer at iVolve Technologies',
  location: 'Karachi, Pakistan',
  github: 'https://github.com/M-Arham-Khan',
  githubHandle: 'M-Arham-Khan',
  email: 'marhamkhank@gmail.com',
  linkedin: 'https://www.linkedin.com/in/m-arham-khan/',
  siteUrl: 'https://m-arham-khan.github.io/security/',
  /**
   * Facts below come from the author's own résumé / earlier verified profile.
   * No certifications, employers, metrics, CVEs, clients, or publications are invented.
   */
  bio: [
    'Muhammad Arham Khan works as a Site Reliability Engineer at iVolve Technologies and studied at NED University of Engineering and Technology in Karachi.',
    'His production scope covers edge and network security, private cloud and virtualisation, Kubernetes and DevSecOps, observability, identity and mail systems, and storage with disaster recovery.',
    'This site is a set of original demonstrations about how binaries, logs, hardware buses, and AI agents can be inspected. It is a public lab notebook, not a client record.',
  ],
  demonstrated: [
    { area: 'Instruction-level reasoning', how: 'MAK-01 models every byte and both branch outcomes of a 12-byte fixture.', evidence: '#/lab/mak-01' },
    { area: 'Detection and log pipelines', how: 'MAK-02 traces one denied request through a schema-drift gap and a corrected replay.', evidence: '#/lab/mak-02' },
    { area: 'Time and provenance', how: 'The evidence clock shows how unsynchronised clocks misorder one event.', evidence: '#/lab/evidence-clock' },
    { area: 'Hardware and buses', how: 'The bus microscope decodes a UART 8N1 frame bit by bit.', evidence: '#/lab/bus-microscope' },
    { area: 'AI agent boundaries', how: 'The agent boundary replays a denied out-of-scope tool call.', evidence: '#/lab/agent-boundary' },
    { area: 'Infrastructure and security operations', how: 'Production scope from the résumé: firewalls, WAF, VPN, Wazuh, OpenStack, Kubernetes, Ceph, mail and backup systems.', evidence: '#/about' },
  ],
  methodology: [
    'State what the fixture is, and what it is not.',
    'Separate observation from inference. Label synthetic material.',
    'Derive labels, counts, and badges from canonical data.',
    'Show the limitation next to the claim.',
    'Keep every interaction local, inert, and reviewable.',
  ],
  credits: [
    'Typefaces: IBM Plex Sans and IBM Plex Mono (SIL Open Font License 1.1), self-hosted through Fontsource.',
    '3D rendering: Three.js (MIT License), bundled locally.',
    'All geometry, glyphs, fixtures, and text on this site are original to this repository unless cited.',
  ],
  privacy: 'No trackers, no analytics, no cookies, no remote runtime requests. Display preferences and the local trace history stay in this browser only.',
} as const

export const HANDOFF_REMINDER =
  'Add real public security projects when they can be shared safely. Keep client names, hostnames, IP addresses, logs, and credentials out of the public build.'
