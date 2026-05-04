import { plannerTool } from "./tools/planner.js";
import { docManagerTools } from "./tools/doc-manager.js";
import { slidesManagerTools } from "./tools/slides-manager.js";
import { deliverTools } from "./tools/deliver.js";
import { workflowTool } from "./tools/workflow.js";

export default {
  id: "agent-pilot",
  name: "Agent-Pilot",
  description:
    "AI Agent-driven office collaboration assistant: from IM conversation to presentation in one click. Supports task planning, document generation, slides creation, and delivery.",

  register(api: any) {
    // Scene B: Task planning
    api.registerTool(plannerTool);

    // Scene C: Document generation
    for (const tool of docManagerTools) {
      api.registerTool(tool);
    }

    // Scene D: Presentation generation
    for (const tool of slidesManagerTools) {
      api.registerTool(tool);
    }

    // Scene F: Delivery & archiving
    for (const tool of deliverTools) {
      api.registerTool(tool);
    }

    // Cross-scene orchestration
    api.registerTool(workflowTool);
  },
};
