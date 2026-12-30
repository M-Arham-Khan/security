import type { Topic } from './types'

export const TOPICS: Topic[] = [
  {
    id: 'reverse-engineering',
    label: 'Reverse engineering and binary analysis',
    summary:
      'Reading a compiled program back into instructions, blocks, data, and intent. Tools include Ghidra, IDA Pro, Binary Ninja, radare2, GDB, LLDB, and WinDbg across x86-64, ARM64, and RISC-V.',
    related: ['binary-exploitation', 'hardware-embedded'],
    references: ['ghidra-docs', 'ida-docs', 'wireshark-bytes'],
    evidenceIds: ['mak-01', 'paper-01'],
    group: 'analysis',
    glyph: 'listing',
  },
  {
    id: 'binary-exploitation',
    label: 'Binary exploitation and systems security',
    summary:
      'Memory corruption classes, lifetime errors, allocator behaviour, crash triage, and the defences built against them: stack canaries, NX, ASLR, CFI, and sanitizers. Handled here as conceptual, defensive study.',
    related: ['reverse-engineering', 'fuzzing'],
    references: ['phrack', 'project-zero'],
    evidenceIds: ['mak-01'],
    group: 'analysis',
    glyph: 'memory',
  },
  {
    id: 'application-security',
    label: 'Application and API security',
    summary:
      'Trust boundaries, identity, authorization, session management, OAuth/OIDC, GraphQL, API schemas, secure code review, threat modeling, and remediation verification.',
    related: ['cloud-identity', 'ai-agent-security'],
    references: ['owasp-genai', 'project-zero'],
    evidenceIds: ['mak-02'],
    group: 'defense',
    glyph: 'boundary',
  },
  {
    id: 'fuzzing',
    label: 'Fuzzing and software assurance',
    summary:
      'Property tests, mutation, corpus minimization, coverage feedback, AFL++, libFuzzer, sanitizer reports, deduplication, and regression tests that keep a fix fixed.',
    related: ['binary-exploitation', 'malware-analysis'],
    references: ['project-zero', 'explorable-explanations'],
    evidenceIds: ['paper-01'],
    group: 'analysis',
    glyph: 'coverage',
  },
  {
    id: 'malware-analysis',
    label: 'Malware analysis and hunting',
    summary:
      'Static triage, file metadata, imports, strings, entropy, behavioural observations, sandbox reports, and YARA or Sigma rules with explicit confidence levels. High entropy alone proves little.',
    related: ['dfir', 'osint-threat-intel'],
    references: ['phrack', 'attack-navigator'],
    evidenceIds: ['mak-02'],
    group: 'analysis',
    glyph: 'entropy',
  },
  {
    id: 'dfir',
    label: 'Blue team and DFIR',
    summary:
      'SIEM, EDR, network detection with Zeek, Suricata, and Wireshark, memory and disk artifacts, timelines, chain of custody, and recovery. Provenance, gaps, and clock uncertainty stay visible.',
    related: ['malware-analysis', 'osint-threat-intel'],
    references: ['wireshark-bytes', 'perfetto'],
    evidenceIds: ['mak-02', 'evidence-clock', 'paper-02'],
    group: 'defense',
    glyph: 'lanes',
  },
  {
    id: 'osint-threat-intel',
    label: 'OSINT and threat intelligence',
    summary:
      'Source provenance, corroboration, uncertainty, STIX/TAXII, ATT&CK, attribution limits, and public reporting. Observed edges stay separate from inferred edges.',
    related: ['dfir', 'research-culture'],
    references: ['attack-navigator', 'phrack'],
    evidenceIds: ['evidence-clock'],
    group: 'defense',
    glyph: 'evidence-graph',
  },
  {
    id: 'hardware-embedded',
    label: 'Hardware, embedded and IoT',
    summary:
      'Firmware layouts, boot chains, UART, SPI, I²C, JTAG, SWD, logic analyzers, microcontrollers, secure boot, and update integrity. Traces connect a selected pin to its timing.',
    related: ['reverse-engineering', 'cloud-identity'],
    references: ['imhex', 'perfetto'],
    evidenceIds: ['bus-microscope'],
    group: 'analysis',
    glyph: 'board',
  },
  {
    id: 'cloud-identity',
    label: 'Cloud, identity and platforms',
    summary:
      'Linux, Windows, network segmentation, firewalls, OpenStack, VMware, Kubernetes, OpenShift, containers, RBAC, secrets management, SBOMs, and CI/CD. Customer infrastructure stays private.',
    related: ['application-security', 'languages-automation'],
    references: ['owasp-genai', 'cyberchef'],
    evidenceIds: ['agent-boundary'],
    group: 'platforms',
    glyph: 'layers',
  },
  {
    id: 'ai-agent-security',
    label: 'AI, LLM and agent security',
    summary:
      'Embeddings, model evaluation, data provenance, prompt injection, retrieval boundaries, tool permissions, human approval, output validation, and audit trails for agent runs.',
    related: ['application-security', 'cloud-identity'],
    references: ['owasp-genai', 'attack-navigator'],
    evidenceIds: ['agent-boundary'],
    group: 'platforms',
    glyph: 'agent-loop',
  },
  {
    id: 'languages-automation',
    label: 'Languages and automation',
    summary:
      'Organised by use: Assembly, C, C++, Rust, Zig, Go, Python, Bash, PowerShell, JavaScript, TypeScript, Java, Kotlin, C#, Ruby, Lua, and SQL for analysis, tooling, and automation. Tool familiarity is distinct from authorship.',
    related: ['cloud-identity', 'fuzzing'],
    references: ['cyberchef', 'threejs-examples'],
    evidenceIds: ['mak-01', 'bus-microscope'],
    group: 'platforms',
    glyph: 'braces',
  },
  {
    id: 'research-culture',
    label: 'Research culture',
    summary:
      'Historical ezines such as Phrack, Project Zero, independent researchers, conference proceedings, coordinated disclosure, ethics, digital rights, and the history of hacktivism — read from the original sources.',
    related: ['osint-threat-intel', 'malware-analysis'],
    references: ['phrack', 'project-zero', 'explorable-explanations'],
    evidenceIds: ['paper-01', 'paper-02'],
    group: 'defense',
    glyph: 'zine',
  },
]

export const TOPIC_GROUPS: { id: Topic['group']; label: string }[] = [
  { id: 'analysis', label: 'Analysis layer' },
  { id: 'defense', label: 'Defense layer' },
  { id: 'platforms', label: 'Platform layer' },
]

export function topicById(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id)
}
