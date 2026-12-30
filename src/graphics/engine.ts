import * as THREE from 'three'
import { AGENT_EDGES, AGENT_NODES, MAK01_BLOCKS, MAK02_BOUNDARIES, MAK02_STEPS, UART_PINS } from '../content/fixtures'
import { TOPICS, TOPIC_GROUPS } from '../content/topics'
import type { InputPreset, Revision, Team } from '../content/types'
import { frameBits } from '../domain/uart'

export type EngineMode = 'processor' | 'incident' | 'board' | 'agent' | 'atlas'

export type ProcessorPayload = {
  input: InputPreset
  va: number
  blockId: string
  skipped: string[]
  edges: { from: string; to: string; active: boolean }[]
}

export type IncidentPayload = { team: Team; step: number; revision: Revision }
export type BoardPayload = { pin: string; bit: number | null }
export type AgentPayload = { edge: string | null }
export type AtlasPayload = { node: string | null }

export type StagePayload =
  | { mode: 'processor'; processor: ProcessorPayload }
  | { mode: 'incident'; incident: IncidentPayload }
  | { mode: 'board'; board: BoardPayload }
  | { mode: 'agent'; agent: AgentPayload }
  | { mode: 'atlas'; atlas: AtlasPayload }

export type LabelKind = 'block' | 'pin' | 'node' | 'boundary' | 'wall'

export type ProjectedLabel = {
  id: string
  text: string
  sub?: string
  x: number
  y: number
  priority: number
  kind: LabelKind
  selectable: boolean
  dim?: boolean
}

export type PickKind = 'block' | 'pin' | 'node'

export type StageHandlers = {
  onLabels: (labels: ProjectedLabel[]) => void
  onReady: () => void
  onError: (reason: string) => void
  onPick: (kind: PickKind, id: string) => void
}

export type Engine = {
  setPayload: (payload: StagePayload, overview: boolean) => void
  setMotion: (on: boolean) => void
  setReducedTransparency: (on: boolean) => void
  resetView: () => void
  dispose: () => void
}

type Pose = {
  dir: THREE.Vector3
  target: THREE.Vector3
  height: number
  fitWidth: number
  shiftRight: number
  shiftDown: number
}

type SceneEntry = {
  root: THREE.Group
  update: (payload: StagePayload) => void
  labels: () => LabelAnchor[]
  pickables: THREE.Object3D[]
  pose: (overview: boolean, aspect: number) => Pose
  dispose: () => void
}

type LabelAnchor = {
  id: string
  text: string
  sub?: string
  world: THREE.Vector3
  priority: number
  kind: LabelKind
  selectable: boolean
  dim?: boolean
}

const COLORS = {
  carbon: 0x090d10,
  ceramic: 0x1a2429,
  ceramicLight: 0x28353c,
  copper: 0xb87333,
  amber: 0xffc66d,
  vermilion: 0xff806e,
  cyan: 0x64d9ff,
  orchid: 0xc3a2ff,
  glass: 0x7fb6c8,
  rule: 0x3a4a52,
  deep: 0x10171b,
  silicon: 0x323f46,
  pcb: 0x0d2a26,
  white: 0xe4ecea,
}

const teamColor = (team: Team): number => (team === 'red' ? COLORS.vermilion : team === 'blue' ? COLORS.cyan : COLORS.orchid)

function chamfer(points: THREE.Vector3[], size: number): THREE.Vector3[] {
  if (points.length < 3) return points.slice()
  const out: THREE.Vector3[] = [points[0].clone()]
  for (let i = 1; i < points.length - 1; i++) {
    const prev = points[i - 1]
    const curr = points[i]
    const next = points[i + 1]
    const a = curr.clone().sub(prev)
    const b = curr.clone().sub(next)
    const la = a.length()
    const lb = b.length()
    const ca = Math.min(size, la * 0.4)
    const cb = Math.min(size, lb * 0.4)
    out.push(curr.clone().add(a.normalize().multiplyScalar(-ca)))
    out.push(curr.clone().add(b.normalize().multiplyScalar(-cb)))
  }
  out.push(points[points.length - 1].clone())
  return out
}

function curveFromPoints(points: THREE.Vector3[]): THREE.CurvePath<THREE.Vector3> {
  const path = new THREE.CurvePath<THREE.Vector3>()
  for (let i = 0; i < points.length - 1; i++) {
    path.add(new THREE.LineCurve3(points[i], points[i + 1]))
  }
  return path
}

function standard(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.35, ...opts })
}

function lineMat(color: number, opacity = 1): THREE.LineBasicMaterial {
  return new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity })
}

function disposeTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh
    if (mesh.geometry) mesh.geometry.dispose()
    const mat = mesh.material as THREE.Material | THREE.Material[] | undefined
    if (Array.isArray(mat)) mat.forEach((m) => m.dispose())
    else if (mat) mat.dispose()
  })
}

/* ───────────────────────────── Processor scene ───────────────────────────── */

const ISLAND_W = (length: number) => Math.max(length * 0.62, 1.1)

function blockGeometry() {
  const gap = 0.9
  const widths = MAK01_BLOCKS.map((b) => ISLAND_W(b.length))
  const total = widths.reduce((a, b) => a + b, 0) + gap * (MAK01_BLOCKS.length - 1)
  let cursor = -total / 2
  const out: Record<string, { x: number; width: number }> = {}
  MAK01_BLOCKS.forEach((b, i) => {
    out[b.id] = { x: cursor + widths[i] / 2, width: widths[i] }
    cursor += widths[i] + gap
  })
  return out
}

function makeProcessorScene(): SceneEntry {
  const root = new THREE.Group()
  const layout = blockGeometry()
  const zCenter = 0.4

  const substrate = new THREE.Mesh(
    new THREE.BoxGeometry(12.4, 0.35, 7.2),
    standard(COLORS.ceramic, { roughness: 0.86, metalness: 0.12 }),
  )
  substrate.position.y = -0.18
  root.add(substrate)

  const substrateEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(substrate.geometry),
    lineMat(COLORS.rule, 0.75),
  )
  substrateEdges.position.copy(substrate.position)
  root.add(substrateEdges)

  // Copper traces etched into the substrate (deterministic seeds, no randomness).
  const traceGroup = new THREE.Group()
  const tracePaths: THREE.Vector3[][] = []
  let seed = 0x4d414b
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 0xffffffff
  }
  for (let i = 0; i < 9; i++) {
    const startX = -5.9
    const startZ = -2.8 + i * 0.68 + next() * 0.12
    const endX = 5.9
    const endZ = -2.8 + i * 0.68 + next() * 0.12
    const bendX = -3.6 + i * 0.82 + next() * 0.3
    const pts = chamfer(
      [
        new THREE.Vector3(startX, 0.02, startZ),
        new THREE.Vector3(bendX, 0.02, startZ),
        new THREE.Vector3(bendX, 0.02, endZ),
        new THREE.Vector3(endX, 0.02, endZ),
      ],
      0.16,
    )
    tracePaths.push(pts)
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    traceGroup.add(new THREE.Line(geo, lineMat(COLORS.copper, 0.55)))
  }
  root.add(traceGroup)

  // Vias
  const viaGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10)
  const viaMat = standard(COLORS.copper, { roughness: 0.35, metalness: 0.85 })
  const viaPositions: [number, number][] = [
    [-5.4, 2.5],
    [-5.4, -2.5],
    [5.4, 2.5],
    [5.4, -2.5],
    [-2.4, 2.9],
    [-0.6, -2.7],
    [1.8, 2.8],
    [3.6, -2.6],
  ]
  viaPositions.forEach(([x, z]) => {
    const via = new THREE.Mesh(viaGeo, viaMat)
    via.position.set(x, 0.03, z)
    root.add(via)
  })

  // Smoked translucent layer with address grid
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(11.9, 6.7),
    new THREE.MeshPhysicalMaterial({
      color: COLORS.glass,
      transparent: true,
      opacity: 0.09,
      roughness: 0.25,
      metalness: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  )
  glass.rotation.x = -Math.PI / 2
  glass.position.set(0, 1.05, zCenter)
  root.add(glass)

  const gridPts: number[] = []
  for (let x = -5.8; x <= 5.81; x += 0.94) {
    gridPts.push(x, 1.06, -2.9, x, 1.06, 3.7)
  }
  for (let z = -2.9; z <= 3.71; z += 0.66) {
    gridPts.push(-5.8, 1.06, z, 5.8, 1.06, z)
  }
  const gridGeo = new THREE.BufferGeometry()
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPts, 3))
  root.add(new THREE.LineSegments(gridGeo, lineMat(COLORS.cyan, 0.16)))

  // Silicon islands = basic blocks
  type Island = {
    mesh: THREE.Mesh
    mat: THREE.MeshStandardMaterial
    edges: THREE.LineSegments
    edgeMat: THREE.LineBasicMaterial
    baseY: number
    targetLift: number
  }
  const islands: Record<string, Island> = {}
  const pickables: THREE.Object3D[] = []
  const blockOrder = ['entry', 'set', 'ret']
  for (const id of blockOrder) {
    const block = MAK01_BLOCKS.find((b) => b.id === id)
    const pos = layout[id]
    if (!block || !pos) continue
    const height = 0.55
    const geo = new THREE.BoxGeometry(pos.width, height, 1.9)
    const mat = standard(COLORS.silicon, { roughness: 0.5, metalness: 0.42 })
    const mesh = new THREE.Mesh(geo, mat)
    const baseY = 1.55 + height / 2
    mesh.position.set(pos.x, baseY, zCenter)
    mesh.userData.pick = { kind: 'block', id: block.va }
    root.add(mesh)
    pickables.push(mesh)
    const edgeMat = lineMat(COLORS.rule, 0.9)
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(pos.width + 0.04, height + 0.04, 1.94)), edgeMat)
    edges.position.copy(mesh.position)
    root.add(edges)
    islands[id] = { mesh, mat, edges, edgeMat, baseY, targetLift: 0 }

    // Small pad on top carrying the block's address stripe
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(pos.width * 0.72, 0.035, 0.1),
      standard(COLORS.amber, { emissive: COLORS.amber, emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.3 }),
    )
    stripe.position.set(pos.x, baseY + height / 2 + 0.02, zCenter - 0.55)
    stripe.name = `stripe:${id}`
    root.add(stripe)
  }

  // Entry pad
  const entryPad = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.07, 16),
    standard(COLORS.amber, { emissive: COLORS.amber, emissiveIntensity: 0.25, metalness: 0.7, roughness: 0.3 }),
  )
  entryPad.position.set(-5.6, 0.04, 2.5)
  root.add(entryPad)

  // Dynamic edge group and path
  const dynamic = new THREE.Group()
  root.add(dynamic)
  let edgeGroup = new THREE.Group()
  dynamic.add(edgeGroup)

  let pathMesh: THREE.Mesh | null = null
  let pathCurve: THREE.CurvePath<THREE.Vector3> | null = null
  const bead = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 16, 12),
    standard(COLORS.amber, { emissive: COLORS.amber, emissiveIntensity: 1.2, roughness: 0.2 }),
  )
  bead.visible = false
  dynamic.add(bead)

  let currentPathKey = ''
  let state: ProcessorPayload = { input: 0, va: 0x401004, blockId: '', skipped: ['x'], edges: [] }
  let pulseStart = -1
  let pulseDuration = 950

  const rebuildEdges = () => {
    dynamic.remove(edgeGroup)
    disposeTree(edgeGroup)
    edgeGroup = new THREE.Group()
    const source = islands[state.blockId]
    if (source) {
      for (const e of state.edges) {
        const dest = islands[e.to]
        if (!dest) continue
        const a = new THREE.Vector3(source.mesh.position.x, source.baseY + 0.34, zCenter)
        const b = new THREE.Vector3(dest.mesh.position.x, dest.baseY + 0.34, zCenter)
        const mid = a.clone().lerp(b, 0.5)
        mid.y += 0.22
        const curve = new THREE.QuadraticBezierCurve3(a, mid, b)
        const tube = new THREE.TubeGeometry(curve, 20, e.active ? 0.045 : 0.022, 6, false)
        const mat = new THREE.MeshStandardMaterial({
          color: e.active ? COLORS.amber : COLORS.rule,
          emissive: e.active ? COLORS.amber : 0x000000,
          emissiveIntensity: e.active ? 0.7 : 0,
          roughness: 0.4,
          metalness: 0.3,
          transparent: !e.active,
          opacity: e.active ? 1 : 0.75,
        })
        edgeGroup.add(new THREE.Mesh(tube, mat))
        const arrow = new THREE.Mesh(
          new THREE.ConeGeometry(e.active ? 0.11 : 0.075, e.active ? 0.26 : 0.18, 8),
          mat,
        )
        arrow.position.copy(b)
        arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())
        edgeGroup.add(arrow)
      }
    }
    dynamic.add(edgeGroup)
  }

  const rebuildPath = () => {
    const key = `${state.blockId}`
    if (key === currentPathKey) return
    currentPathKey = key
    if (pathMesh) {
      dynamic.remove(pathMesh)
      pathMesh.geometry.dispose()
      ;(pathMesh.material as THREE.Material).dispose()
      pathMesh = null
    }
    const dest = islands[state.blockId]
    if (!dest) {
      pathCurve = null
      return
    }
    const destY = dest.baseY + 0.62
    const pts = chamfer(
      [
        new THREE.Vector3(-5.6, 0.12, 2.5),
        new THREE.Vector3(-5.6, 0.52, 2.5),
        new THREE.Vector3(dest.mesh.position.x, 0.52, 2.5),
        new THREE.Vector3(dest.mesh.position.x, destY, zCenter),
      ],
      0.28,
    )
    pathCurve = curveFromPoints(pts)
    const tube = new THREE.TubeGeometry(pathCurve, 110, 0.045, 7, false)
    const skipped = state.skipped.includes(state.blockId)
    const mat = new THREE.MeshStandardMaterial({
      color: skipped ? COLORS.vermilion : COLORS.amber,
      emissive: skipped ? COLORS.vermilion : COLORS.amber,
      emissiveIntensity: 0.55,
      roughness: 0.35,
      metalness: 0.2,
    })
    pathMesh = new THREE.Mesh(tube, mat)
    dynamic.add(pathMesh)
    bead.material = mat
  }

  const startPulse = () => {
    pulseStart = performance.now()
    bead.visible = true
  }

  const scene: SceneEntry = {
    root,
    pickables,
    pose: (_overview, _aspect) => {
      return {
        dir: new THREE.Vector3(6, 7, 9).normalize(),
        target: new THREE.Vector3(0, 1.05, zCenter),
        height: 10.6,
        fitWidth: 13.9,
        shiftRight: 0,
        shiftDown: 0,
      }
    },
    update: (payload) => {
      if (payload.mode !== 'processor') return
      const prevBlock = state.blockId
      const prevSkipped = state.skipped.join(',')
      state = payload.processor
      Object.entries(islands).forEach(([id, island]) => {
        const selected = id === state.blockId
        const skipped = state.skipped.includes(id)
        island.targetLift = selected ? 0.38 : 0
        island.mat.color.setHex(selected ? 0x5a4a2c : skipped ? 0x2b2424 : COLORS.silicon)
        island.mat.emissive.setHex(selected ? COLORS.amber : 0x000000)
        island.mat.emissiveIntensity = selected ? 0.32 : 0
        island.mat.opacity = skipped && !selected ? 0.6 : 1
        island.mat.transparent = skipped && !selected
        island.edgeMat.color.setHex(selected ? COLORS.amber : skipped ? COLORS.vermilion : COLORS.rule)
        island.edgeMat.opacity = skipped && !selected ? 0.65 : 0.95
      })
      rebuildEdges()
      rebuildPath()
      if (prevBlock !== state.blockId || prevSkipped !== state.skipped.join(',')) startPulse()
    },
    labels: () => {
      const anchors: LabelAnchor[] = []
      for (const block of MAK01_BLOCKS) {
        const pos = layout[block.id]
        if (!pos) continue
        const skipped = state.skipped.includes(block.id)
        const selected = block.id === state.blockId
        anchors.push({
          id: `block-${block.va}`,
          text: `0x${block.va.toString(16).toUpperCase()} · ${block.label}${skipped ? ' · skipped' : ''}`,
          sub: `${block.length} byte${block.length === 1 ? '' : 's'} · ${block.id === 'entry' ? 'xor · test · je' : block.id === 'set' ? 'mov eax, 1' : 'ret'}`,
          world: new THREE.Vector3(pos.x, 2.6, zCenter),
          priority: selected ? 10 : 5,
          kind: 'block',
          selectable: true,
          dim: skipped && !selected,
        })
      }
      anchors.push({
        id: 'entry-pad',
        text: 'entry pad',
        sub: 'trace starts here',
        world: new THREE.Vector3(-5.6, 0.35, 2.5),
        priority: 2,
        kind: 'block',
        selectable: false,
      })
      return anchors
    },
    dispose: () => disposeTree(root),
  }

  // expose the pulse hook through update-time animation via custom property
  ;(scene as SceneEntry & { __pulse?: { active: boolean; apply: (t: number) => void } }).__pulse = {
    apply: (_t: number) => {
      if (pulseStart < 0) return
      const raw = Math.min((performance.now() - pulseStart) / pulseDuration, 1)
      const eased = 1 - Math.pow(1 - raw, 3)
      if (pathCurve) {
        const p = pathCurve.getPointAt(Math.min(Math.max(eased, 0), 1))
        bead.position.copy(p)
        bead.visible = raw < 1
      }
    if (raw >= 1) {
        bead.visible = false
        pulseStart = -1
      }
    },
    get active() {
      return pulseStart >= 0
    },
  }

  ;(scene as SceneEntry & { __smooth?: () => boolean }).__smooth = () => {
    let moving = false
    for (const island of Object.values(islands)) {
      const targetY = island.baseY + island.targetLift
      const dy = targetY - island.mesh.position.y
      if (Math.abs(dy) > 0.002) {
        island.mesh.position.y += dy * 0.28
        island.edges.position.y = island.mesh.position.y
        moving = true
      }
    }
    return moving
  }

  return scene
}

/* ───────────────────────────── Incident scene ───────────────────────────── */

function makeIncidentScene(): SceneEntry {
  const root = new THREE.Group()
  const padXs = [-5, -2.5, 0, 2.5, 5]
  const pickables: THREE.Object3D[] = []

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(12.4, 0.18, 3.4),
    standard(COLORS.ceramic, { roughness: 0.85, metalness: 0.15 }),
  )
  base.position.set(0, -0.1, 0)
  root.add(base)
  root.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(12.44, 0.2, 3.44)), lineMat(COLORS.rule, 0.7)),
  )

  type Pad = { pillar: THREE.Mesh; mat: THREE.MeshStandardMaterial; ring: THREE.Mesh; ringMat: THREE.MeshStandardMaterial }
  const pads: Pad[] = []
  padXs.forEach((x, i) => {
    const h = 0.9 + i * 0.18
    const mat = standard(COLORS.ceramicLight, { roughness: 0.5, metalness: 0.45 })
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.8, h, 0.8), mat)
    pillar.position.set(x, h / 2, 0)
    root.add(pillar)
    const ringMat = standard(COLORS.rule, { roughness: 0.4, metalness: 0.5, emissive: COLORS.rule, emissiveIntensity: 0 })
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.035, 8, 28), ringMat)
    ring.rotation.x = Math.PI / 2
    ring.position.set(x, 0.12, 0)
    root.add(ring)
    pads.push({ pillar, mat, ring, ringMat })
    // small service wall between boundaries
    if (i < padXs.length - 1) {
      const wallMat = new THREE.MeshStandardMaterial({
        color: COLORS.glass,
        transparent: true,
        opacity: 0.06,
        roughness: 0.3,
        metalness: 0,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.4), wallMat)
      wall.rotation.y = Math.PI / 2
      wall.position.set((x + padXs[i + 1]) / 2, 1.2, 0)
      root.add(wall)
    }
  })

  const marker = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24),
    standard(COLORS.amber, { emissive: COLORS.amber, emissiveIntensity: 0.9, roughness: 0.3 }),
  )
  root.add(marker)
  const markerStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.015, 0.015, 2.2, 6),
    standard(COLORS.amber, { emissive: COLORS.amber, emissiveIntensity: 0.4, transparent: true, opacity: 0.6 }),
  )
  root.add(markerStem)

  let pathGroup = new THREE.Group()
  root.add(pathGroup)

  let state: IncidentPayload = { team: 'red', step: 0, revision: 'before' }
  let targetX = padXs[0]
  let markerColorTarget = COLORS.amber

  const rebuildPath = () => {
    disposeTree(pathGroup)
    root.remove(pathGroup)
    pathGroup = new THREE.Group()
    // denial marker at policy pad
    const denyMark = new THREE.Mesh(
      new THREE.BoxGeometry(0.2, 0.2, 0.2),
      standard(COLORS.vermilion, { emissive: COLORS.vermilion, emissiveIntensity: 0.5, roughness: 0.4 }),
    )
    denyMark.position.set(padXs[1], 1.5, 0)
    pathGroup.add(denyMark)

    const addWire = (fromIdx: number, toIdx: number, color: number, opacity: number, radius: number) => {
      const pts = chamfer(
        [
          new THREE.Vector3(padXs[fromIdx], 0.3, 1.5),
          new THREE.Vector3(padXs[fromIdx], 0.3, 1.9),
          new THREE.Vector3(padXs[toIdx], 0.3, 1.9),
          new THREE.Vector3(padXs[toIdx], 0.3, 1.5),
        ],
        0.15,
      )
      const curve = curveFromPoints(pts)
      const tube = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 50, radius, 6, false),
        new THREE.MeshStandardMaterial({
          color,
          emissive: color,
          emissiveIntensity: 0.35,
          transparent: opacity < 1,
          opacity,
          roughness: 0.5,
        }),
      )
      pathGroup.add(tube)
    }

    // request -> denial path
    addWire(0, 1, 0x5f7a86, 0.35, 0.02)
    if (state.revision === 'before') {
      addWire(2, 3, COLORS.amber, 0.9, 0.045)
      // gap between collector and evaluation
      const gapPts: THREE.Vector3[] = []
      for (let x = padXs[3] + 0.4; x <= padXs[4] - 0.4; x += 0.24) {
        gapPts.push(new THREE.Vector3(x, 0.31, 1.9), new THREE.Vector3(x + 0.11, 0.31, 1.9))
      }
      const gapGeo = new THREE.BufferGeometry().setFromPoints(gapPts)
      pathGroup.add(new THREE.LineSegments(gapGeo, lineMat(COLORS.vermilion, 0.85)))
    } else {
      addWire(2, 3, COLORS.cyan, 0.9, 0.045)
      addWire(3, 4, COLORS.cyan, 0.9, 0.045)
    }
    root.add(pathGroup)
  }

  const scene: SceneEntry = {
    root,
    pickables,
    pose: () => ({
      dir: new THREE.Vector3(3.5, 6.5, 10).normalize(),
      target: new THREE.Vector3(0, 1.1, 0.4),
      height: 9.4,
      fitWidth: 13.6,
      shiftRight: 0,
      shiftDown: 0,
    }),
    update: (payload) => {
      if (payload.mode !== 'incident') return
      const prevRevision = state.revision
      state = payload.incident
      targetX = padXs[state.step] ?? 0
      markerColorTarget = teamColor(state.team)
      if (prevRevision !== state.revision) rebuildPath()
    },
    labels: () => {
      const anchors: LabelAnchor[] = MAK02_BOUNDARIES.map((b, i) => {
        const x = padXs[i] ?? 0
        const row = MAK02_STEPS[i]
        const selected = i === state.step
        const exists = state.revision === 'after' ? Boolean(row?.existsAfter) : Boolean(row?.existsBefore)
        return {
          id: `boundary-${b.id}`,
          text: b.label,
          sub: `+${row?.t ?? 0} ms · ${row?.boundary === 'policy' ? 'deny' : selected ? (state.revision === 'after' ? 'event reaches rule' : 'gap') : selected ? 'selected' : exists ? 'event present' : 'no audit event'}`,
          world: new THREE.Vector3(x, 2.25, 0.6),
          priority: selected ? 10 : 5,
          kind: 'boundary' as const,
          selectable: false,
        }
      })
      anchors.push({
        id: 'view-label',
        text: `MAK-02 · synthetic · ${state.team} perspective · ${state.revision}`,
        world: new THREE.Vector3(0, 3.4, -0.6),
        priority: 6,
        kind: 'boundary',
        selectable: false,
      })
      return anchors
    },
    dispose: () => disposeTree(root),
  }

  ;(scene as SceneEntry & { __pulse?: { active: boolean; apply: (t: number) => void } }).__pulse = {
    apply: (snap: number) => {
      const dx = targetX - marker.position.x
      if (Math.abs(dx) > 0.004) {
        marker.position.x += dx * (snap >= 1 ? 1 : 0.22)
      } else {
        marker.position.x = targetX
      }
      marker.position.y = 2.9 + Math.sin(performance.now() * 0.003) * 0.03
      markerStem.position.set(marker.position.x, 1.75, 0)
      const mat = marker.material as THREE.MeshStandardMaterial
      mat.color.setHex(markerColorTarget)
      mat.emissive.setHex(markerColorTarget)
      pads.forEach((p, i) => {
        const selected = i === state.step
        p.mat.emissive.setHex(selected ? markerColorTarget : 0x000000)
        p.mat.emissiveIntensity = selected ? 0.35 : 0
        p.ringMat.color.setHex(selected ? markerColorTarget : COLORS.rule)
        p.ringMat.emissive.setHex(selected ? markerColorTarget : 0x000000)
        p.ringMat.emissiveIntensity = selected ? 0.6 : 0
      })
    },
    get active() {
      return Math.abs(targetX - marker.position.x) > 0.004
    },
  }
  rebuildPath()
  return scene
}

/* ───────────────────────────── Board scene ───────────────────────────── */

const PIN_POSITIONS: Record<string, [number, number]> = {
  vcc: [-2.4, 1.85],
  tx: [-0.8, 1.85],
  rx: [0.8, 1.85],
  gnd: [2.4, 1.85],
}

function makeBoardScene(): SceneEntry {
  const root = new THREE.Group()

  const board = new THREE.Mesh(
    new THREE.BoxGeometry(9.2, 0.22, 5.6),
    standard(COLORS.pcb, { roughness: 0.72, metalness: 0.14 }),
  )
  board.position.y = -0.11
  root.add(board)
  root.add(
    new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(9.24, 0.24, 5.64)), lineMat(0x2f6a5f, 0.9)),
  )

  // MCU
  const chip = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.3, 1.9),
    standard(0x1b242b, { roughness: 0.45, metalness: 0.55 }),
  )
  chip.position.set(-1.2, 0.15, -0.3)
  root.add(chip)
  const chipOutline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.94, 0.34, 1.94)), lineMat(COLORS.rule, 0.9))
  chipOutline.position.set(-1.2, 0.15, -0.3)
  root.add(chipOutline)
  const chipPinsGeo = new THREE.BoxGeometry(0.1, 0.05, 0.3)
  const chipPinMat = standard(COLORS.copper, { metalness: 0.85, roughness: 0.3 })
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1
    const offset = -0.6 + (i % 4) * 0.4
    const pinA = new THREE.Mesh(chipPinsGeo, chipPinMat)
    pinA.position.set(-1.2 + offset, 0.02, -0.3 + side * 1.08)
    root.add(pinA)
  }

  // Copper traces between chip and pin header
  const traceMat = lineMat(COLORS.copper, 0.85)
  const pinIds = ['vcc', 'tx', 'rx', 'gnd']
  pinIds.forEach((id, i) => {
    const [px, pz] = PIN_POSITIONS[id]
    const startX = -1.65 + i * 0.3
    const pts = chamfer(
      [
        new THREE.Vector3(startX, 0.013, -0.3),
        new THREE.Vector3(startX, 0.013, 0.9),
        new THREE.Vector3(px, 0.013, 0.9),
        new THREE.Vector3(px, 0.013, pz - 0.3),
      ],
      0.14,
    )
    root.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), traceMat))
  })

  // Silk-screen outline + label bars
  const silk = lineMat(COLORS.white, 0.35)
  const silkRect = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-3, 0.015, -2.2),
    new THREE.Vector3(3.2, 0.015, -2.2),
    new THREE.Vector3(3.2, 0.015, -2.2),
    new THREE.Vector3(3.2, 0.015, 1.2),
    new THREE.Vector3(3.2, 0.015, 1.2),
    new THREE.Vector3(-3, 0.015, 1.2),
    new THREE.Vector3(-3, 0.015, 1.2),
    new THREE.Vector3(-3, 0.015, -2.2),
  ])
  root.add(new THREE.LineSegments(silkRect, silk))

  // Pin header pads
  const padGeo = new THREE.CylinderGeometry(0.25, 0.25, 0.34, 18)
  type PinObj = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }
  const pinObjs: Record<string, PinObj> = {}
  const pickables: THREE.Object3D[] = []
  UART_PINS.forEach((pin) => {
    const [x, z] = PIN_POSITIONS[pin.id]
    const mat = standard(COLORS.copper, { metalness: 0.8, roughness: 0.32, emissive: COLORS.amber, emissiveIntensity: 0 })
    const mesh = new THREE.Mesh(padGeo, mat)
    mesh.position.set(x, 0.17, z)
    mesh.userData.pick = { kind: 'pin', id: pin.id }
    root.add(mesh)
    pickables.push(mesh)
    const hole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.36, 14),
      new THREE.MeshBasicMaterial({ color: COLORS.carbon }),
    )
    hole.position.set(x, 0.18, z)
    root.add(hole)
    pinObjs[pin.id] = { mesh, mat }
  })

  // TX activity LED
  const ledMat = standard(COLORS.amber, { emissive: COLORS.amber, emissiveIntensity: 0.3, roughness: 0.3 })
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.12, 14, 10), ledMat)
  led.position.set(1.4, 0.2, -1.4)
  root.add(led)

  let state: BoardPayload = { pin: 'tx', bit: null }

  const scene: SceneEntry = {
    root,
    pickables,
    pose: () => ({
      dir: new THREE.Vector3(4, 8.5, 8).normalize(),
      target: new THREE.Vector3(0, 0.3, 0.1),
      height: 8.6,
      fitWidth: 11.6,
      shiftRight: 0,
      shiftDown: 0,
    }),
    update: (payload) => {
      if (payload.mode !== 'board') return
      state = payload.board
      Object.entries(pinObjs).forEach(([id, pin]) => {
        const selected = id === state.pin
        pin.mat.color.setHex(selected ? COLORS.amber : COLORS.copper)
        pin.mat.emissive.setHex(selected ? COLORS.amber : COLORS.amber)
        pin.mat.emissiveIntensity = selected ? 0.55 : 0
      })
      const bits = frameBits(0x41)
      const bitValue = state.bit === null ? 0 : (bits[state.bit] ?? 0)
      ledMat.emissiveIntensity = state.pin === 'tx' ? 0.25 + bitValue * 1.1 : 0.15
      ledMat.color.setHex(state.pin === 'tx' && bitValue ? COLORS.amber : 0x5b4a2a)
    },
    labels: () => {
      return UART_PINS.map((pin) => {
        const [x, z] = PIN_POSITIONS[pin.id]
        const selected = pin.id === state.pin
        return {
          id: `pin-${pin.id}`,
          text: pin.label,
          sub: selected ? pin.signal : pin.id === 'tx' ? 'click to inspect UART' : 'selectable pin',
          world: new THREE.Vector3(x, 0.72, z),
          priority: selected ? 10 : 5,
          kind: 'pin' as const,
          selectable: true,
        }
      })
    },
    dispose: () => disposeTree(root),
  }
  return scene
}

/* ───────────────────────────── Agent scene ───────────────────────────── */

function makeAgentScene(): SceneEntry {
  const root = new THREE.Group()
  const pickables: THREE.Object3D[] = []

  const floor = new THREE.Mesh(
    new THREE.BoxGeometry(12.4, 0.16, 6.4),
    standard(COLORS.ceramic, { roughness: 0.88, metalness: 0.1 }),
  )
  floor.position.y = -0.1
  root.add(floor)
  root.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(12.44, 0.18, 6.44)), lineMat(COLORS.rule, 0.7)))

  type NodeObj = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }
  const nodeObjs: Record<string, NodeObj> = {}
  AGENT_NODES.forEach((node) => {
    const isUntrusted = node.id === 'retrieval'
    const isTool = node.id === 'send'
    const mat = standard(isUntrusted ? 0x4a2b27 : COLORS.ceramicLight, {
      roughness: 0.5,
      metalness: 0.4,
      emissive: isUntrusted ? COLORS.vermilion : 0x000000,
      emissiveIntensity: isUntrusted ? 0.12 : 0,
    })
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.5), mat)
    mesh.position.set(node.x, 0.36, node.z)
    mesh.userData.pick = { kind: 'node', id: node.id }
    root.add(mesh)
    pickables.push(mesh)
    const cap = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.05, 0.16),
      standard(isTool ? COLORS.vermilion : isUntrusted ? COLORS.vermilion : COLORS.cyan, {
        emissive: isTool ? COLORS.vermilion : isUntrusted ? COLORS.vermilion : COLORS.cyan,
        emissiveIntensity: 0.45,
        roughness: 0.4,
      }),
    )
    cap.position.set(node.x, 0.64, node.z)
    root.add(cap)
    nodeObjs[node.id] = { mesh, mat }
  })

  // Policy boundary wall on the right side
  const wallMat = new THREE.MeshStandardMaterial({
    color: COLORS.cyan,
    transparent: true,
    opacity: 0.09,
    roughness: 0.3,
    metalness: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  })
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 2.6), wallMat)
  wall.position.set(2.55, 1.25, 0)
  wall.rotation.y = Math.PI / 2
  root.add(wall)
  const wallFrame = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.PlaneGeometry(6.2, 2.6)),
    lineMat(COLORS.cyan, 0.55),
  )
  wallFrame.position.copy(wall.position)
  wallFrame.rotation.copy(wall.rotation)
  root.add(wallFrame)

  type EdgeObj = { tube: THREE.Mesh; mat: THREE.MeshStandardMaterial; mid: THREE.Vector3; edgeId: string }
  const edgeObjs: EdgeObj[] = []
  AGENT_EDGES.forEach((edge) => {
    const a = AGENT_NODES.find((n) => n.id === edge.from)
    const b = AGENT_NODES.find((n) => n.id === edge.to)
    if (!a || !b) return
    const start = new THREE.Vector3(a.x, 0.42, a.z)
    const end = new THREE.Vector3(b.x, 0.42, b.z)
    const mid = start.clone().lerp(end, 0.5)
    mid.y += 0.45
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end)
    const mat = new THREE.MeshStandardMaterial({
      color: COLORS.rule,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.5,
      metalness: 0.2,
    })
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 28, 0.03, 6, false), mat)
    root.add(tube)
    const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 8), mat)
    arrow.position.copy(end)
    arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), end.clone().sub(curve.getPoint(0.94)).normalize())
    root.add(arrow)
    edgeObjs.push({ tube, mat, mid, edgeId: edge.id })
  })

  let state: AgentPayload = { edge: null }

  const scene: SceneEntry = {
    root,
    pickables,
    pose: () => ({
      dir: new THREE.Vector3(2.5, 7.5, 10).normalize(),
      target: new THREE.Vector3(0, 0.9, 0),
      height: 9.2,
      fitWidth: 12.1,
      shiftRight: 0,
      shiftDown: 0,
    }),
    update: (payload) => {
      if (payload.mode !== 'agent') return
      state = payload.agent
      const selectedEdge = AGENT_EDGES.find((e) => e.id === state.edge)
      const endpoints = selectedEdge ? [selectedEdge.from, selectedEdge.to] : []
      Object.entries(nodeObjs).forEach(([id, node]) => {
        const sel = endpoints.includes(id)
        node.mat.emissive.setHex(sel ? COLORS.amber : id === 'retrieval' ? COLORS.vermilion : 0x000000)
        node.mat.emissiveIntensity = sel ? 0.3 : id === 'retrieval' ? 0.12 : 0
      })
      for (const obj of edgeObjs) {
        const edge = AGENT_EDGES.find((e) => e.id === obj.edgeId)
        if (!edge) continue
        const selected = obj.edgeId === state.edge
        const denied = edge.outcome === 'denied'
        const color = selected ? COLORS.amber : denied ? COLORS.vermilion : edge.outcome === 'completed' ? COLORS.cyan : COLORS.rule
        obj.mat.color.setHex(color)
        obj.mat.emissive.setHex(selected || denied ? color : 0x000000)
        obj.mat.emissiveIntensity = selected ? 0.65 : denied ? 0.22 : 0
      }
    },
    labels: () => {
      const anchors: LabelAnchor[] = AGENT_NODES.map((n) => ({
        id: `agent-node-${n.id}`,
        text: n.label,
        sub: n.id === 'retrieval' ? 'untrusted input' : n.id === 'send' ? 'out of scope' : n.id === 'summary' ? 'completed locally' : n.role.split('.')[0],
        world: new THREE.Vector3(n.x, 1.15, n.z),
        priority: 5,
        kind: 'node',
        selectable: false,
      }))
      anchors.push({
        id: 'agent-wall',
        text: 'read-only boundary',
        sub: 'no external send',
        world: new THREE.Vector3(2.55, 2.75, -1.4),
        priority: 8,
        kind: 'wall',
        selectable: false,
      })
      const selectedEdge = AGENT_EDGES.find((e) => e.id === state.edge)
      if (selectedEdge) {
        const obj = edgeObjs.find((e) => e.edgeId === selectedEdge.id)
        if (obj) {
          anchors.push({
            id: 'agent-edge-label',
            text: selectedEdge.label,
            sub: selectedEdge.outcome,
            world: obj.mid.clone().add(new THREE.Vector3(0, 0.25, 0)),
            priority: 12,
            kind: 'node',
            selectable: false,
          })
        }
      }
      return anchors
    },
    dispose: () => disposeTree(root),
  }
  return scene
}

/* ───────────────────────────── Atlas scene ───────────────────────────── */

function atlasPositions(): Record<string, THREE.Vector3> {
  const out: Record<string, THREE.Vector3> = {}
  TOPIC_GROUPS.forEach((group, layer) => {
    const items = TOPICS.filter((t) => t.group === group.id)
    items.forEach((topic, i) => {
      const col = i % 2
      const row = Math.floor(i / 2)
      out[topic.id] = new THREE.Vector3(col === 0 ? -2.6 : 2.6, 0.55 + layer * 1.75, row === 0 ? -1.45 : 1.45)
    })
  })
  return out
}

function makeAtlasScene(): SceneEntry {
  const root = new THREE.Group()
  const pos = atlasPositions()
  const pickables: THREE.Object3D[] = []

  // Layer decks
  TOPIC_GROUPS.forEach((_group, layer) => {
    const y = layer * 1.75 - 0.15
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(8.6, 0.08, 4.8),
      new THREE.MeshStandardMaterial({
        color: layer === 0 ? 0x1c2a30 : layer === 1 ? 0x1b2c2f : 0x222a36,
        transparent: true,
        opacity: 0.55,
        roughness: 0.8,
        metalness: 0.15,
      }),
    )
    deck.position.y = y
    root.add(deck)
    const frame = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(8.64, 0.1, 4.84)), lineMat(COLORS.rule, 0.7))
    frame.position.y = y
    root.add(frame)
  })

  // Edges (deterministic, de-duplicated)
  const edgeSet = new Set<string>()
  const edgePairs: [string, string][] = []
  for (const topic of TOPICS) {
    for (const rel of topic.related) {
      const a = [topic.id, rel].sort().join('|')
      if (edgeSet.has(a)) continue
      if (!pos[topic.id] || !pos[rel]) continue
      edgeSet.add(a)
      edgePairs.push([topic.id, rel])
    }
  }
  const edgeMatBase = new THREE.LineBasicMaterial({ color: COLORS.rule, transparent: true, opacity: 0.55 })
  const edgeLines: { line: THREE.Line; a: string; b: string }[] = []
  for (const [a, b] of edgePairs) {
    const pa = pos[a]
    const pb = pos[b]
    const mid = pa.clone().lerp(pb, 0.5)
    mid.y += 0.5
    const curve = new THREE.QuadraticBezierCurve3(pa, mid, pb)
    const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(24))
    const line = new THREE.Line(geo, edgeMatBase.clone())
    root.add(line)
    edgeLines.push({ line, a, b })
  }

  type NodeObj = { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial }
  const nodeObjs: Record<string, NodeObj> = {}
  const groupColor: Record<string, number> = { analysis: COLORS.amber, defense: COLORS.cyan, platforms: COLORS.orchid }
  for (const topic of TOPICS) {
    const p = pos[topic.id]
    if (!p) continue
    let geo: THREE.BufferGeometry
    if (topic.group === 'analysis') geo = new THREE.OctahedronGeometry(0.32)
    else if (topic.group === 'defense') geo = new THREE.BoxGeometry(0.46, 0.46, 0.46)
    else geo = new THREE.CylinderGeometry(0.28, 0.28, 0.56, 6)
    const mat = standard(groupColor[topic.group] ?? COLORS.amber, {
      emissive: groupColor[topic.group] ?? COLORS.amber,
      emissiveIntensity: 0.08,
      roughness: 0.45,
      metalness: 0.4,
    })
    const mesh = new THREE.Mesh(geo, mat)
    mesh.position.copy(p)
    mesh.userData.pick = { kind: 'node', id: topic.id }
    root.add(mesh)
    pickables.push(mesh)
    nodeObjs[topic.id] = { mesh, mat }
  }

  let state: AtlasPayload = { node: null }

  const scene: SceneEntry = {
    root,
    pickables,
    pose: () => ({
      dir: new THREE.Vector3(5, 8, 9).normalize(),
      target: new THREE.Vector3(0, 2.0, 0),
      height: 10.6,
      fitWidth: 11.4,
      shiftRight: 0,
      shiftDown: 0,
    }),
    update: (payload) => {
      if (payload.mode !== 'atlas') return
      state = payload.atlas
      const selected = state.node
      const neighbors = new Set<string>()
      if (selected) {
        const topic = TOPICS.find((t) => t.id === selected)
        topic?.related.forEach((r) => neighbors.add(r))
      }
      Object.entries(nodeObjs).forEach(([id, node]) => {
        const isSel = id === selected
        const isRel = neighbors.has(id)
        const topic = TOPICS.find((t) => t.id === id)
        const base = groupColor[topic?.group ?? 'analysis'] ?? COLORS.amber
        node.mesh.scale.setScalar(isSel ? 1.5 : isRel ? 1.15 : 1)
        node.mat.emissiveIntensity = isSel ? 0.85 : isRel ? 0.35 : 0.06
        node.mat.color.setHex(isSel ? COLORS.amber : base)
        node.mat.emissive.setHex(isSel ? COLORS.amber : base)
        node.mesh.rotation.y = topic?.group === 'defense' ? Math.PI / 4 : 0
      })
      for (const e of edgeLines) {
        const mat = e.line.material as THREE.LineBasicMaterial
        const active = Boolean(selected) && (e.a === selected || e.b === selected)
        mat.color.setHex(active ? COLORS.amber : COLORS.rule)
        mat.opacity = active ? 0.95 : selected ? 0.22 : 0.5
      }
    },
    labels: () => {
      const selected = state.node
      return TOPICS.map((t) => {
        const p = pos[t.id]
        const isSel = t.id === selected
        return {
          id: `atlas-${t.id}`,
          text: t.label.length > 30 ? `${t.label.slice(0, 30)}…` : t.label,
          sub: `${t.group} · ${t.evidenceIds.join(', ')}`,
          world: (p ?? new THREE.Vector3()).clone().add(new THREE.Vector3(0, 0.55, 0)),
          priority: isSel ? 12 : 4,
          kind: 'node' as const,
          selectable: true,
        }
      })
    },
    dispose: () => disposeTree(root),
  }
  return scene
}

/* ───────────────────────────── Engine ───────────────────────────── */

export function createEngine(container: HTMLElement, handlers: StageHandlers): Engine {
  const canvas = document.createElement('canvas')
  canvas.className = 'stage-canvas'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.touchAction = 'pan-y'
  container.appendChild(canvas)

  let renderer: THREE.WebGLRenderer
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  } catch (error) {
    canvas.remove()
    throw error
  }
  renderer.setClearColor(0x000000, 0)

  const coarse = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(pointer: coarse)').matches
  const maxDpr = coarse ? 1.25 : 1.5
  let dprCap = maxDpr

  const scene = new THREE.Scene()
  scene.add(new THREE.HemisphereLight(0xcfe2ea, 0x0a0f12, 1.05))
  const key = new THREE.DirectionalLight(0xfff0d8, 1.9)
  key.position.set(6, 10, 6)
  scene.add(key)
  const rim = new THREE.DirectionalLight(0x64d9ff, 0.75)
  rim.position.set(-8, 5, -6)
  scene.add(rim)
  const fill = new THREE.DirectionalLight(0xffc66d, 0.25)
  fill.position.set(2, 3, 9)
  scene.add(fill)

  const camera = new THREE.OrthographicCamera(-5, 5, 5, -5, 0.1, 200)

  const entries: Record<EngineMode, SceneEntry> = {
    processor: makeProcessorScene(),
    incident: makeIncidentScene(),
    board: makeBoardScene(),
    agent: makeAgentScene(),
    atlas: makeAtlasScene(),
  }
  for (const entry of Object.values(entries)) {
    entry.root.visible = false
    scene.add(entry.root)
  }

  type Animated = SceneEntry & {
    __pulse?: { active: boolean; apply: (t: number) => void }
    __smooth?: () => boolean
  }

  let mode: EngineMode = 'processor'
  let payload: StagePayload | null = null
  let overview = false
  let motion = true
  let visible = true
  let inView = true
  let rafId = 0
  let disposed = false
  let width = 1
  let height = 1
  let orbitY = 0
  let orbitTarget = 0
  let firstReady = false
  let firstPulseDone = false

  let currentPose: Pose | null = null
  let transition: { from: Pose; to: Pose; start: number; duration: number } | null = null
  let frameTimes: number[] = []
  let lastFrame = 0
  let adaptiveCooldown = 0

  const clonePose = (p: Pose): Pose => ({
    dir: p.dir.clone(),
    target: p.target.clone(),
    height: p.height,
    fitWidth: p.fitWidth,
    shiftRight: p.shiftRight,
    shiftDown: p.shiftDown,
  })

  const lerpPose = (a: Pose, b: Pose, t: number): Pose => ({
    dir: a.dir.clone().lerp(b.dir, t).normalize(),
    target: a.target.clone().lerp(b.target, t),
    height: a.height + (b.height - a.height) * t,
    fitWidth: a.fitWidth + (b.fitWidth - a.fitWidth) * t,
    shiftRight: a.shiftRight + (b.shiftRight - a.shiftRight) * t,
    shiftDown: a.shiftDown + (b.shiftDown - a.shiftDown) * t,
  })

  const measure = () => {
    const w = container.clientWidth
    const h = container.clientHeight
    width = Math.max(1, w)
    height = Math.max(1, h)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, dprCap))
    renderer.setSize(width, height, false)
  }

  const applyCamera = () => {
    if (!currentPose) return
    const aspect = width / height
    const pose = currentPose
    const frustumH = Math.max(pose.height, pose.fitWidth / Math.max(aspect, 0.35))
    camera.left = (-frustumH * aspect) / 2
    camera.right = (frustumH * aspect) / 2
    camera.top = frustumH / 2
    camera.bottom = -frustumH / 2
    camera.updateProjectionMatrix()
    camera.position.copy(pose.target).addScaledVector(pose.dir, 28)
    camera.up.set(0, 1, 0)
    camera.lookAt(pose.target)
    const wide = aspect > 1.12
    const sr = wide ? pose.shiftRight : 0
    const sd = wide ? pose.shiftDown : 0
    camera.translateX(-sr)
    camera.translateY(sd)
    camera.updateMatrixWorld()
  }

  const emitLabels = () => {
    if (!payload) return
    const entry = entries[mode] as Animated
    const anchors = entry.labels()
    if (!anchors.length) {
      handlers.onLabels([])
      return
    }
    entry.root.updateMatrixWorld()
    const out: ProjectedLabel[] = []
    const v = new THREE.Vector3()
    for (const a of anchors) {
      v.copy(a.world).applyMatrix4(entry.root.matrixWorld).project(camera)
      const x = (v.x * 0.5 + 0.5) * width
      const y = (-v.y * 0.5 + 0.5) * height
      if (v.z < -1 || v.z > 1) continue
      out.push({
        id: a.id,
        text: a.text,
        sub: a.sub,
        x,
        y,
        priority: a.priority,
        kind: a.kind,
        selectable: a.selectable,
        dim: a.dim,
      })
    }
    handlers.onLabels(out)
  }

  const schedule = () => {
    if (rafId || disposed || !visible || !inView) return
    rafId = requestAnimationFrame(tick)
  }

  const tick = (now: number) => {
    rafId = 0
    if (disposed || !visible || !inView) return
    let animating = false

    if (transition) {
      const t = Math.min(Math.max((now - transition.start) / transition.duration, 0), 1)
      const eased = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
      currentPose = lerpPose(transition.from, transition.to, eased)
      if (t >= 1) {
        currentPose = clonePose(transition.to)
        transition = null
      } else {
        animating = true
      }
    }

    const entry = entries[mode] as Animated
    entry.root.rotation.y = orbitY

    if (mode === 'processor') {
      if (entry.__pulse) {
        entry.__pulse.apply(1)
        if (entry.__pulse.active) animating = true
      }
      if (entry.__smooth && entry.__smooth()) animating = true
    } else if (mode === 'incident') {
      if (entry.__pulse) {
        entry.__pulse.apply(motion ? 0 : 1)
        if (entry.__pulse.active) animating = true
      }
    }

    if (Math.abs(orbitTarget - orbitY) > 0.001) {
      orbitY += (orbitTarget - orbitY) * (motion ? 0.25 : 1)
      if (Math.abs(orbitTarget - orbitY) <= 0.001) orbitY = orbitTarget
      animating = true
    }

    applyCamera()
    renderer.render(scene, camera)
    emitLabels()

    // Adaptive DPR: if frame times are consistently slow during animation, step down once.
    if (lastFrame && animating && motion) {
      frameTimes.push(now - lastFrame)
      if (frameTimes.length > 12) {
        const avg = frameTimes.reduce((a, b) => a + b, 0) / frameTimes.length
        frameTimes = []
        if (avg > 30 && dprCap > 1 && now > adaptiveCooldown) {
          dprCap = Math.max(1, dprCap - 0.25)
          adaptiveCooldown = now + 4000
          measure()
        }
      }
    }
    lastFrame = animating ? now : 0

    if (animating) schedule()

    if (!firstReady) {
      firstReady = true
      handlers.onReady()
    }
    if (!firstPulseDone && mode === 'processor') {
      firstPulseDone = true
      const e = entries.processor as Animated
      e.__pulse?.apply(1)
      if (e.__pulse?.active) schedule()
    }
  }

  const renderNow = () => {
    if (!currentPose || disposed) return
    if (!visible || !inView) return
    measure()
    schedule()
  }

  // Resize observer
  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return
    measure()
    applyCamera()
    if (visible && inView) {
      renderer.render(scene, camera)
      emitLabels()
    }
  })
  resizeObserver.observe(container)

  // Visibility + viewport
  const onVisibility = () => {
    visible = document.visibilityState !== 'hidden'
    if (visible) renderNow()
  }
  document.addEventListener('visibilitychange', onVisibility)

  const intersectionObserver = new IntersectionObserver(
    (items) => {
      const item = items[0]
      inView = item ? item.isIntersecting : true
      if (inView) renderNow()
    },
    { threshold: 0.01 },
  )
  intersectionObserver.observe(container)

  // Picking + constrained orbit
  const raycaster = new THREE.Raycaster()
  const pointerNdc = new THREE.Vector2()
  let pointerState: { id: number; x: number; y: number; time: number; moved: boolean } | null = null

  const onPointerDown = (e: PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return
    pointerState = { id: e.pointerId, x: e.clientX, y: e.clientY, time: performance.now(), moved: false }
  }
  const onPointerMove = (e: PointerEvent) => {
    if (!pointerState || pointerState.id !== e.pointerId) return
    const dx = e.clientX - pointerState.x
    const dy = e.clientY - pointerState.y
    if (!pointerState.moved && Math.hypot(dx, dy) > 6) pointerState.moved = true
    if (pointerState.moved) {
      if (e.pointerType === 'mouse' || Math.abs(dx) > Math.abs(dy)) {
        orbitTarget = Math.max(-0.45, Math.min(0.45, orbitTarget - dx * 0.0035))
        pointerState.x = e.clientX
        pointerState.y = e.clientY
        if (!motion) orbitY = orbitTarget
        schedule()
      }
    }
  }
  const onPointerUp = (e: PointerEvent) => {
    if (!pointerState || pointerState.id !== e.pointerId) return
    const ps = pointerState
    pointerState = null
    if (ps.moved || performance.now() - ps.time > 500) return
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
    pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
    raycaster.setFromCamera(pointerNdc, camera)
    const entry = entries[mode]
    const hits = raycaster.intersectObjects(entry.pickables, false)
    const hit = hits[0]
    if (hit) {
      const pick = hit.object.userData.pick as { kind: PickKind; id: string | number } | undefined
      if (pick) handlers.onPick(pick.kind, String(pick.id))
    }
  }
  const onPointerCancel = () => {
    pointerState = null
  }
  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerUp)
  canvas.addEventListener('pointercancel', onPointerCancel)

  const onContextLost = (e: Event) => {
    e.preventDefault()
    handlers.onError('context-lost')
  }
  canvas.addEventListener('webglcontextlost', onContextLost)

  measure()
  visible = document.visibilityState !== 'hidden'

  const setPayload = (next: StagePayload, isOverview: boolean) => {
    const nextMode = next.mode
    payload = next
    overview = isOverview
    const entry = entries[nextMode] as Animated
    const modeChanged = mode !== nextMode
    mode = nextMode
    Object.entries(entries).forEach(([key, value]) => {
      value.root.visible = key === nextMode
    })
    entry.update(next)
    const aspect = width / height
    const targetPose = entry.pose(overview, aspect)

    if (modeChanged || !currentPose) {
      const from = currentPose ? clonePose(currentPose) : clonePose(targetPose)
      const animate = motion && currentPose !== null && !modeChanged
      if (modeChanged && motion && currentPose) {
        // scene-to-scene transition keeps the same stage; start from current pose
        transition = { from, to: targetPose, start: performance.now(), duration: 480 }
      } else if (animate) {
        transition = { from, to: targetPose, start: performance.now(), duration: 360 }
      } else {
        currentPose = clonePose(targetPose)
        transition = null
      }
      if (modeChanged) {
        // labels and geometry change immediately; camera transition is optional
        if (!motion) {
          currentPose = clonePose(targetPose)
        } else if (!transition) {
          transition = { from, to: targetPose, start: performance.now(), duration: 480 }
        }
      }
    } else if (motion) {
      const changed =
        Math.abs(targetPose.height - currentPose.height) > 0.001 ||
        Math.abs(targetPose.shiftRight - currentPose.shiftRight) > 0.001 ||
        targetPose.target.distanceTo(currentPose.target) > 0.001
      if (changed) {
        transition = { from: clonePose(currentPose), to: targetPose, start: performance.now(), duration: 360 }
      }
    } else {
      currentPose = clonePose(targetPose)
      transition = null
    }

    if (mode === 'processor' && !firstPulseDone) {
      const proc = entries.processor as Animated
      proc.__pulse?.apply(1)
    }

    renderNow()
  }

  const setMotion = (on: boolean) => {
    motion = on
    if (!on) {
      if (transition && currentPose) {
        currentPose = clonePose(transition.to)
        transition = null
      }
      orbitY = orbitTarget
    }
    schedule()
  }

  const resetView = () => {
    orbitTarget = 0
    if (!motion) orbitY = 0
    if (payload) {
      const entry = entries[mode]
      const targetPose = entry.pose(overview, width / height)
      if (motion && currentPose) {
        transition = { from: clonePose(currentPose), to: targetPose, start: performance.now(), duration: 360 }
      } else {
        currentPose = clonePose(targetPose)
      }
    }
    schedule()
  }

  const dispose = () => {
    disposed = true
    if (rafId) cancelAnimationFrame(rafId)
    resizeObserver.disconnect()
    intersectionObserver.disconnect()
    document.removeEventListener('visibilitychange', onVisibility)
    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerup', onPointerUp)
    canvas.removeEventListener('pointercancel', onPointerCancel)
    canvas.removeEventListener('webglcontextlost', onContextLost)
    for (const entry of Object.values(entries)) entry.dispose()
    renderer.dispose()
    canvas.remove()
  }

  return { setPayload, setMotion, setReducedTransparency: () => {}, resetView, dispose }
}
