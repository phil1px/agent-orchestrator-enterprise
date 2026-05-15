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

const COLOR: Record<WorkflowNode, string> = {
  intake:       "border-cyan-500/60   text-cyan-100",
  compliance:   "border-violet-500/60 text-violet-100",
  human_review: "border-amber-500/60  text-amber-100",
  finance:      "border-emerald-500/60 text-emerald-100",
  done:         "border-zinc-500/60   text-zinc-100",
};

type StepNodeData = {
  label: string;
  state: "active" | "visited" | "pending";
  color: string;
};
type StepNode = Node<StepNodeData, "step">;

function StepNodeComponent({ data }: NodeProps<StepNode>) {
  const dim = data.state === "pending" ? "opacity-40" : "";
  const active = data.state === "active" ? "node-active ring-2 ring-blue-400/70" : "";
  return (
    <div
      className={`rounded-lg border ${data.color} ${dim} ${active} bg-zinc-900/80 px-3 py-2 text-sm font-medium text-center backdrop-blur`}
      style={{ width: 130 }}
    >
      <Handle type="target" position={Position.Left} className="!bg-zinc-700 !border-zinc-700" />
      {data.label}
      <Handle type="source" position={Position.Right} className="!bg-zinc-700 !border-zinc-700" />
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
        data: { label: NODE_LABEL[key], state, color: COLOR[key] },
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
    <div className="h-44 w-full rounded-lg border border-zinc-800 bg-zinc-900/40">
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
