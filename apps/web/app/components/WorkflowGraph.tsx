"use client";

import {
  ReactFlow,
  Background,
  Controls,
  Handle,
  Position,
  type Node,
  type Edge,
  type NodeProps,
} from "@xyflow/react";
import { useMemo } from "react";
import type { WorkflowNode } from "../../lib/api";
import { NODE_LABEL } from "../../lib/api";

const NODE_ORDER: WorkflowNode[] = ["intake", "compliance", "human_review", "finance", "done"];

const NODE_BORDER: Record<WorkflowNode, string> = {
  intake: "rgba(73, 190, 255, 0.55)",
  compliance: "rgba(159, 122, 234, 0.55)",
  human_review: "rgba(255, 174, 31, 0.55)",
  finance: "rgba(19, 222, 185, 0.55)",
  done: "rgba(161, 161, 170, 0.55)",
};

const NODE_TEXT: Record<WorkflowNode, string> = {
  intake: "#cffafe",
  compliance: "#ede9fe",
  human_review: "#fef3c7",
  finance: "#d1fae5",
  done: "#f4f4f5",
};

type StepNodeData = {
  label: string;
  state: "active" | "visited" | "pending";
  node: WorkflowNode;
};
type StepNode = Node<StepNodeData, "step">;

const handleStyle: React.CSSProperties = {
  background: "#3f3f46",
  border: "1px solid #3f3f46",
};

function StepNodeComponent({ data }: NodeProps<StepNode>) {
  const isActive = data.state === "active";
  return (
    <div
      style={{
        width: 130,
        padding: "8px 12px",
        borderRadius: 8,
        border: `1px solid ${NODE_BORDER[data.node]}`,
        background: "rgba(24, 24, 27, 0.8)",
        color: NODE_TEXT[data.node],
        fontSize: 14,
        fontWeight: 500,
        textAlign: "center",
        opacity: data.state === "pending" ? 0.4 : 1,
        boxShadow: isActive ? "0 0 0 2px rgba(96, 165, 250, 0.7)" : undefined,
        backdropFilter: "blur(4px)",
        animation: isActive ? "pulseRing 1.6s ease-out infinite" : undefined,
      }}
    >
      <Handle type="target" position={Position.Left} style={handleStyle} />
      {data.label}
      <Handle type="source" position={Position.Right} style={handleStyle} />
    </div>
  );
}

const nodeTypes = { step: StepNodeComponent };

interface Props {
  currentNode: WorkflowNode | null;
  visited: Set<WorkflowNode>;
}

export default function WorkflowGraph({ currentNode, visited }: Props) {
  const { nodes, edges } = useMemo(() => {
    const ns: StepNode[] = NODE_ORDER.map((key, i) => {
      const isActive = currentNode === key;
      const wasVisited = visited.has(key);
      const state: StepNodeData["state"] = isActive
        ? "active"
        : wasVisited
        ? "visited"
        : "pending";
      return {
        id: key,
        type: "step",
        position: { x: i * 170, y: 30 },
        data: { label: NODE_LABEL[key], state, node: key },
      };
    });

    const es: Edge[] = NODE_ORDER.slice(0, -1).map((from, i) => {
      const to = NODE_ORDER[i + 1];
      const wasTraversed = visited.has(from) && (visited.has(to) || currentNode === to);
      return {
        id: `${from}->${to}`,
        source: from,
        target: to,
        animated: currentNode === to,
        style: {
          stroke: wasTraversed ? "#60a5fa" : "#3f3f46",
          strokeWidth: wasTraversed ? 2 : 1.25,
        },
      };
    });

    return { nodes: ns, edges: es };
  }, [currentNode, visited]);

  return (
    <div
      style={{
        height: 176,
        width: "100%",
        borderRadius: 8,
        border: "1px solid #27272a",
        background: "rgba(24, 24, 27, 0.4)",
      }}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
        minZoom={0.4}
        maxZoom={2}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
        colorMode="dark"
      >
        <Background gap={20} size={1} color="#27272a" />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  );
}
