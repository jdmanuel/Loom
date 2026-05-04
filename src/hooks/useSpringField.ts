import { startTransition, useEffect, useRef, useState } from 'react';

export type FieldSettings = {
  meshTension: number;
  rebound: number;
  drift: number;
};

type Vector = {
  x: number;
  y: number;
};

type SimNode = {
  id: number;
  row: number;
  col: number;
  restX: number;
  restY: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  energy: number;
};

type SimEdge = {
  id: string;
  a: number;
  b: number;
  restLength: number;
  stiffness: number;
};

type Simulation = {
  width: number;
  height: number;
  rows: number;
  cols: number;
  baseSpacing: number;
  nodes: SimNode[];
  edges: SimEdge[];
};

type DragState = {
  nodeId: number | null;
  pointer: Vector | null;
};

export type RenderNode = {
  id: number;
  x: number;
  y: number;
  energy: number;
  radius: number;
  dragging: boolean;
};

export type RenderEdge = {
  id: string;
  points: [number, number, number, number];
  intensity: number;
  width: number;
};

export type FieldSnapshot = {
  nodes: RenderNode[];
  edges: RenderEdge[];
  draggingNodeId: number | null;
};

type SpringFieldConfig = {
  width: number;
  height: number;
  rows?: number;
  cols?: number;
  settings: FieldSettings;
};

const clamp = (value: number, min: number, max: number) =>
  Math.min(max, Math.max(min, value));

const magnitude = (x: number, y: number) => Math.hypot(x, y);

function createSimulation(
  width: number,
  height: number,
  rows: number,
  cols: number,
): Simulation {
  const xPadding = Math.max(76, width * 0.13);
  const yPadding = Math.max(76, height * 0.15);
  const usableWidth = Math.max(width - xPadding * 2, 140);
  const usableHeight = Math.max(height - yPadding * 2, 140);
  const spacingX = cols > 1 ? usableWidth / (cols - 1) : usableWidth;
  const spacingY = rows > 1 ? usableHeight / (rows - 1) : usableHeight;
  const baseSpacing = Math.min(spacingX, spacingY);
  const lateralJitter = baseSpacing * 0.08;
  const verticalJitter = baseSpacing * 0.05;

  const nodes: SimNode[] = [];
  const edges: SimEdge[] = [];

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const xOffset = row % 2 === 0 ? -lateralJitter : lateralJitter;
      const yOffset = Math.sin(col * 0.82) * verticalJitter;
      const x = xPadding + col * spacingX + xOffset;
      const y = yPadding + row * spacingY + yOffset;

      nodes.push({
        id: row * cols + col,
        row,
        col,
        restX: x,
        restY: y,
        x,
        y,
        vx: 0,
        vy: 0,
        energy: 0,
      });
    }
  }

  const connect = (
    aIndex: number,
    bIndex: number,
    stiffness: number,
  ) => {
    const a = nodes[aIndex];
    const b = nodes[bIndex];

    const dx = b.restX - a.restX;
    const dy = b.restY - a.restY;

    edges.push({
      id: `${a.id}-${b.id}`,
      a: a.id,
      b: b.id,
      restLength: Math.hypot(dx, dy),
      stiffness,
    });
  };

  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const index = row * cols + col;

      if (col < cols - 1) {
        connect(index, index + 1, 1);
      }

      if (row < rows - 1) {
        connect(index, index + cols, 1);
      }

      if (row < rows - 1 && col < cols - 1) {
        connect(index, index + cols + 1, 0.72);
      }

      if (row < rows - 1 && col > 0) {
        connect(index, index + cols - 1, 0.72);
      }
    }
  }

  return {
    width,
    height,
    rows,
    cols,
    baseSpacing,
    nodes,
    edges,
  };
}

function buildSnapshot(
  simulation: Simulation,
  draggingNodeId: number | null,
): FieldSnapshot {
  const nodes = simulation.nodes.map((node) => ({
    id: node.id,
    x: node.x,
    y: node.y,
    energy: clamp(node.energy, 0, 1.4),
    radius: 5.2 + clamp(node.energy, 0, 1.4) * 8.4,
    dragging: node.id === draggingNodeId,
  }));

  const edges = simulation.edges.map((edge) => {
    const a = simulation.nodes[edge.a];
    const b = simulation.nodes[edge.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const stretch = Math.abs(Math.hypot(dx, dy) - edge.restLength);
    const intensity = clamp(
      stretch / (simulation.baseSpacing * 0.28) +
        (a.energy + b.energy) * 0.42,
      0,
      1.35,
    );

    return {
      id: edge.id,
      points: [a.x, a.y, b.x, b.y] as [number, number, number, number],
      intensity,
      width: 1 + intensity * 2.6 * edge.stiffness,
    };
  });

  return {
    nodes,
    edges,
    draggingNodeId,
  };
}

function exciteNode(
  simulation: Simulation,
  nodeId: number,
  pointer: Vector,
) {
  const node = simulation.nodes[nodeId];
  const impulseX = (pointer.x - node.x) * 0.08;
  const impulseY = (pointer.y - node.y) * 0.08;

  node.vx += impulseX;
  node.vy += impulseY;
  node.energy = clamp(node.energy + 0.36, 0, 1.5);

  for (const edge of simulation.edges) {
    if (edge.a !== nodeId && edge.b !== nodeId) {
      continue;
    }

    const neighborId = edge.a === nodeId ? edge.b : edge.a;
    const neighbor = simulation.nodes[neighborId];
    neighbor.energy = clamp(neighbor.energy + 0.12, 0, 1.2);
  }
}

function stepSimulation(
  simulation: Simulation,
  settings: FieldSettings,
  drag: DragState,
  now: number,
  dt: number,
) {
  const nodes = simulation.nodes;
  const edgeCount = simulation.edges.length;
  const frameScale = clamp(dt * 60, 0.7, 2.2);
  const fx = new Array<number>(nodes.length).fill(0);
  const fy = new Array<number>(nodes.length).fill(0);
  const returnStrength = 0.014 + settings.rebound * 0.018;
  const edgeStrength = 0.01 + settings.meshTension * 0.026;
  const dragStrength = 0.24 + settings.meshTension * 0.045;
  const driftStrength = settings.drift * 0.13;
  const damping = clamp(0.9 - settings.rebound * 0.03, 0.82, 0.92);

  for (const node of nodes) {
    const homeX = node.restX - node.x;
    const homeY = node.restY - node.y;

    fx[node.id] += homeX * returnStrength;
    fy[node.id] += homeY * returnStrength;

    if (driftStrength > 0.0001) {
      const phase = now * 0.00125 + node.row * 0.44 + node.col * 0.3;
      fx[node.id] += Math.sin(phase * 1.6) * driftStrength;
      fy[node.id] += Math.cos(phase * 1.25) * driftStrength;
    }
  }

  for (let index = 0; index < edgeCount; index += 1) {
    const edge = simulation.edges[index];
    const a = nodes[edge.a];
    const b = nodes[edge.b];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const distance = Math.max(magnitude(dx, dy), 0.001);
    const stretch = distance - edge.restLength;
    const force =
      (stretch / distance) * edgeStrength * edge.stiffness;

    fx[a.id] += dx * force;
    fy[a.id] += dy * force;
    fx[b.id] -= dx * force;
    fy[b.id] -= dy * force;
  }

  if (drag.nodeId !== null && drag.pointer) {
    const draggedNode = nodes[drag.nodeId];
    const toPointerX = drag.pointer.x - draggedNode.x;
    const toPointerY = drag.pointer.y - draggedNode.y;

    fx[draggedNode.id] += toPointerX * dragStrength;
    fy[draggedNode.id] += toPointerY * dragStrength;
    draggedNode.energy = clamp(
      draggedNode.energy + 0.08 * frameScale,
      0,
      1.55,
    );
  }

  for (const node of nodes) {
    node.vx = (node.vx + fx[node.id] * frameScale) * damping;
    node.vy = (node.vy + fy[node.id] * frameScale) * damping;
    node.x += node.vx * frameScale;
    node.y += node.vy * frameScale;

    const displacement = magnitude(node.restX - node.x, node.restY - node.y);
    const speed = magnitude(node.vx, node.vy);
    const targetEnergy = clamp(
      displacement / (simulation.baseSpacing * 0.5) + speed * 0.045,
      0,
      1.45,
    );

    node.energy = node.energy * 0.8 + targetEnergy * 0.22;
  }
}

export function useSpringField({
  width,
  height,
  rows = 8,
  cols = 8,
  settings,
}: SpringFieldConfig) {
  const [snapshot, setSnapshot] = useState<FieldSnapshot>({
    nodes: [],
    edges: [],
    draggingNodeId: null,
  });
  const simulationRef = useRef<Simulation | null>(null);
  const dragRef = useRef<DragState>({
    nodeId: null,
    pointer: null,
  });
  const settingsRef = useRef(settings);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    if (width < 80 || height < 80) {
      simulationRef.current = null;
      setSnapshot({
        nodes: [],
        edges: [],
        draggingNodeId: null,
      });
      return;
    }

    const simulation = createSimulation(width, height, rows, cols);
    simulationRef.current = simulation;

    startTransition(() => {
      setSnapshot(buildSnapshot(simulation, dragRef.current.nodeId));
    });
  }, [width, height, rows, cols]);

  useEffect(() => {
    let frameId = 0;
    let previousTime = performance.now();

    const tick = (time: number) => {
      const simulation = simulationRef.current;

      if (simulation) {
        const dt = Math.min((time - previousTime) / 1000, 0.04);
        previousTime = time;

        stepSimulation(
          simulation,
          settingsRef.current,
          dragRef.current,
          time,
          dt || 1 / 60,
        );

        startTransition(() => {
          const current = simulationRef.current;

          if (current) {
            setSnapshot(
              buildSnapshot(current, dragRef.current.nodeId),
            );
          }
        });
      } else {
        previousTime = time;
      }

      frameId = requestAnimationFrame(tick);
    };

    frameId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, []);

  const beginDrag = (nodeId: number, pointer: Vector) => {
    const simulation = simulationRef.current;

    if (!simulation) {
      return;
    }

    exciteNode(simulation, nodeId, pointer);
    dragRef.current = {
      nodeId,
      pointer,
    };
  };

  const beginNearestDrag = (pointer: Vector) => {
    const simulation = simulationRef.current;

    if (!simulation) {
      return;
    }

    const pickupRadius = simulation.baseSpacing * 0.55;
    let winningNodeId: number | null = null;
    let smallestDistance = pickupRadius;

    for (const node of simulation.nodes) {
      const distance = magnitude(pointer.x - node.x, pointer.y - node.y);

      if (distance < smallestDistance) {
        smallestDistance = distance;
        winningNodeId = node.id;
      }
    }

    if (winningNodeId !== null) {
      beginDrag(winningNodeId, pointer);
    }
  };

  const updateDragPointer = (pointer: Vector | null) => {
    if (dragRef.current.nodeId === null) {
      return;
    }

    dragRef.current = {
      ...dragRef.current,
      pointer,
    };
  };

  const endDrag = () => {
    dragRef.current = {
      nodeId: null,
      pointer: null,
    };
  };

  return {
    snapshot,
    beginDrag,
    beginNearestDrag,
    updateDragPointer,
    endDrag,
  };
}
