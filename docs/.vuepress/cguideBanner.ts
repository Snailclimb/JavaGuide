// 路径相对于 docs/。栏目和路线在导语后展示，未列出的页面默认不投放。
export const guideBanners: Record<string, "full" | "compact"> = {
  "home.md": "full",
  "java/README.md": "full",
  "go/README.md": "compact",
  "python/README.md": "compact",
  "cs-basics/README.md": "compact",
  "full-stack/README.md": "full",
  "ai/README.md": "full",
  "ai-coding/README.md": "full",
  "database/README.md": "compact",
  "distributed-system/README.md": "compact",
  "system-design/README.md": "compact",
  "high-performance/README.md": "compact",
  "high-availability/README.md": "compact",
  "tools/README.md": "compact",
  "interview-preparation/README.md": "full",
  "interview-preparation/backend-interview-plan.md": "compact",

  "roadmap/README.md": "full",
  "roadmap/java-roadmap.md": "full",
  "roadmap/java-to-ai-roadmap.md": "full",
  "roadmap/backend-to-ai-agent-roadmap.md": "full",
  "roadmap/full-stack-roadmap.md": "full",
  "roadmap/test-development-roadmap.md": "compact",
};

// 仅这些文章在正文开头展示对应项目的精简卡片，项目 ID 来自 cguideProjectData.ts。
export const articleProjects: Record<string, string> = {
  "interview-preparation/backend-project-interview-guide.md": "interview-guide",
  "distributed-system/rpc/rpc-intro.md": "java-rpc-framework",
  "java/concurrent/completablefuture-intro.md": "java-rpc-framework",
  "ai/framework/spring-ai.md": "interview-guide",
  "ai/rag/rag-basis.md": "interview-guide",
  "ai/agent/multi-agent.md": "agent-invest",
  "ai-coding/practices/codex-best-practices.md": "dsh-picks",
  "full-stack/frontend-backend-deployment.md": "dsh-picks",
};
