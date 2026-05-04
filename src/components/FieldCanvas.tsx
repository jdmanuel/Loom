import { Circle, Group, Layer, Line, Stage } from 'react-konva';
import type { KonvaEventObject } from 'konva/lib/Node';
import { useElementSize } from '../hooks/useElementSize';
import {
  type FieldSettings,
  useSpringField,
} from '../hooks/useSpringField';

type FieldCanvasProps = {
  settings: FieldSettings;
};

const edgeStroke = (intensity: number) => {
  const cool = {
    r: 84,
    g: 200,
    b: 255,
  };
  const warm = {
    r: 252,
    g: 211,
    b: 122,
  };
  const blend = clamp01(intensity / 1.1);
  const r = Math.round(cool.r + (warm.r - cool.r) * blend);
  const g = Math.round(cool.g + (warm.g - cool.g) * blend);
  const b = Math.round(cool.b + (warm.b - cool.b) * blend);

  return `rgba(${r}, ${g}, ${b}, ${0.24 + blend * 0.46})`;
};

const glowStroke = (intensity: number) => {
  const blend = clamp01(intensity);
  const r = Math.round(40 + 150 * blend);
  const g = Math.round(170 + 50 * blend);
  const b = Math.round(210 + 30 * blend);

  return `rgba(${r}, ${g}, ${b}, ${0.16 + blend * 0.25})`;
};

const nodeCoreColor = (energy: number, dragging: boolean) => {
  if (dragging) {
    return '#fff2ba';
  }

  const blend = clamp01(energy / 1.2);
  const r = Math.round(112 + 136 * blend);
  const g = Math.round(219 + 20 * blend);
  const b = Math.round(228 - 78 * blend);

  return `rgb(${r}, ${g}, ${b})`;
};

const nodeAuraColor = (energy: number, dragging: boolean) => {
  if (dragging) {
    return 'rgba(255, 221, 140, 0.36)';
  }

  const blend = clamp01(energy / 1.2);
  const r = Math.round(71 + 177 * blend);
  const g = Math.round(214 + 19 * blend);
  const b = Math.round(235 - 120 * blend);

  return `rgba(${r}, ${g}, ${b}, ${0.14 + blend * 0.24})`;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

export function FieldCanvas({ settings }: FieldCanvasProps) {
  const { ref, size } = useElementSize<HTMLDivElement>();
  const {
    snapshot,
    beginDrag,
    beginNearestDrag,
    updateDragPointer,
    endDrag,
  } = useSpringField({
    width: size.width,
    height: size.height,
    settings,
  });

  const syncPointer = (
    event: KonvaEventObject<PointerEvent | MouseEvent | TouchEvent>,
  ) => {
    const stage = event.target.getStage();

    if (!stage) {
      return;
    }

    const pointer = stage.getPointerPosition();
    updateDragPointer(pointer);
  };

  const beginNearestFromStage = (
    event: KonvaEventObject<PointerEvent | MouseEvent | TouchEvent>,
  ) => {
    const stage = event.target.getStage();

    if (!stage) {
      return;
    }

    const pointer = stage.getPointerPosition();

    if (pointer) {
      beginNearestDrag(pointer);
    }
  };

  return (
    <div className="field-canvas" ref={ref}>
      {size.width > 0 && size.height > 0 ? (
        <>
          <Stage
            height={size.height}
            onPointerDown={beginNearestFromStage}
            onPointerLeave={endDrag}
            onPointerMove={syncPointer}
            onPointerUp={endDrag}
            width={size.width}
          >
            <Layer listening={false}>
              {snapshot.edges.map((edge) => (
                <Line
                  key={`${edge.id}-glow`}
                  lineCap="round"
                  opacity={0.9}
                  points={edge.points}
                  shadowBlur={12 + edge.intensity * 14}
                  shadowColor={glowStroke(edge.intensity)}
                  stroke={glowStroke(edge.intensity)}
                  strokeWidth={edge.width + 2.4}
                />
              ))}

              {snapshot.edges.map((edge) => (
                <Line
                  key={edge.id}
                  lineCap="round"
                  points={edge.points}
                  stroke={edgeStroke(edge.intensity)}
                  strokeWidth={edge.width}
                />
              ))}
            </Layer>

            <Layer>
              {snapshot.nodes.map((node) => (
                <Group key={node.id}>
                  <Circle
                    fill={nodeAuraColor(node.energy, node.dragging)}
                    listening={false}
                    radius={node.radius + 12 + node.energy * 6}
                    x={node.x}
                    y={node.y}
                  />
                  <Circle
                    fill={nodeAuraColor(node.energy, node.dragging)}
                    listening={false}
                    radius={node.radius + 5}
                    shadowBlur={14 + node.energy * 12}
                    shadowColor={nodeAuraColor(node.energy, node.dragging)}
                    x={node.x}
                    y={node.y}
                  />
                  <Circle
                    fill={nodeCoreColor(node.energy, node.dragging)}
                    hitStrokeWidth={28}
                    onPointerDown={(event) => {
                      event.cancelBubble = true;

                      const stage = event.target.getStage();
                      const pointer = stage?.getPointerPosition();

                      if (pointer) {
                        beginDrag(node.id, pointer);
                      }
                    }}
                    radius={node.radius}
                    shadowBlur={8 + node.energy * 6}
                    shadowColor={nodeCoreColor(node.energy, node.dragging)}
                    stroke={
                      node.dragging
                        ? 'rgba(255, 248, 210, 0.92)'
                        : 'rgba(226, 247, 244, 0.4)'
                    }
                    strokeWidth={node.dragging ? 1.6 : 1}
                    x={node.x}
                    y={node.y}
                  />
                  <Circle
                    fill={
                      node.dragging
                        ? 'rgba(255, 255, 242, 0.95)'
                        : 'rgba(255, 255, 255, 0.88)'
                    }
                    listening={false}
                    radius={Math.max(1.8, node.radius * 0.24)}
                    x={node.x}
                    y={node.y}
                  />
                </Group>
              ))}
            </Layer>
          </Stage>

          <div className="field-canvas__overlay">
            <div className="field-badge">
              <span className="field-badge__dot" />
              Drag nodes to stretch the field
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
