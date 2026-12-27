// 多图总览按窗口高度缩放后小字难读，可用 scroll 让读者放大后滚动查看。
type ImageSize = [width: number, height: number, preview?: "scroll"];

const interactionPage =
  "full-stack/frontend-backend-interaction-interview-questions.md";

// 按 docs/ 下的文章路径和原图文件名配置例外，优先于系列默认值。
// 高度按原图比例四舍五入，供加载前预留空间（CSS px）。
export const articleImageSizes: Record<string, Record<string, ImageSize>> = {
  "about-the-author/cguide.md": {
    "screenshot-cguide-desktop-reading.webp": [800, 230],
    "screenshot-cguide-mobile-reading.webp": [540, 545],
    "screenshot-cguide-backend-system-design-toc-v2.webp": [800, 416],
    "screenshot-cguide-resume-review-inbox.webp": [528, 640],
    "image-20220725093504807.png": [800, 437],
    "image-20220211223559179.png": [800, 634],
  },
  // 旧星球链接可直达文末的“如何加入”，上方截图需在加载前占位。
  "about-the-author/zhishixingqiu-two-years.md": {
    "640-20230727145252757.png": [800, 402],
    "praise-that-the-planet-received.png": [800, 490],
    "job-hunting-results-from-members-2025.png": [800, 418],
    "image-20220211231206733.png": [800, 866],
    "javamianshizhibei-content-overview.png": [800, 1571],
    "practical-project-introduction-template.png": [800, 396],
    "image-20220723120918434.png": [450, 295],
    "image-20230421154518800.png": [800, 173],
    "image-20230902091117181.png": [620, 1784],
    "Xnip2023-04-21_15-48-13.png": [800, 861],
    "image-20220304123156348.png": [588, 255],
    [encodeURIComponent("简历修改2.jpg")]: [286, 1220],
    "image-20220725093504807.png": [800, 437],
    "image-20220211223559179.png": [800, 634],
    "image-20220308143815840.png": [450, 505],
    [encodeURIComponent("球友每日打卡也能学到很多东西.jpg")]: [450, 441],
    [encodeURIComponent("确实是学习交流的好地方.jpg")]: [450, 443],
    "1682063464099.png": [650, 633],
  },
  "ai-coding/practices/claude-md-best-practices.md": {
    "rule-file-roles-f82e7f2c9d.webp": [520, 347],
    "spec-pipeline.svg": [600, 490],
    "context-focus-4f10af1ebb.webp": [520, 347],
    "claude-rule-loading.svg": [600, 344],
    "claude-rule-includes-eb76d887ed.webp": [520, 347],
    "rule-maintenance.svg": [600, 496],
  },
  "ai-coding/practices/claudecode-commands.md": {
    "simplify-parallel-review.svg": [584, 272],
  },
  "ai-coding/practices/claudecode-tips.md": {
    "claude-rule-loading.svg": [600, 344],
    "skill-loading-e9af18573f.webp": [520, 347],
    "subagent-context.svg": [600, 337],
    "git-worktrees.svg": [600, 340],
  },
  "ai-coding/practices/codex-best-practices.md": {
    "skill-loading-e9af18573f.webp": [520, 347],
  },
  "ai-coding/practices/drawio-chart-skill.md": {
    "rule-maintenance.svg": [600, 496],
    "agent-handoff.svg": [600, 506],
    "spec-pipeline.svg": [600, 490],
    "spec-management.svg": [600, 574],
  },
  "ai-coding/practices/mattpocock-skills.md": {
    "grilling-decision-tree.webp": [576, 384],
    "mattpocock-research-sdk-events.webp": [504, 336],
    "bug-reproduction-feedback-loop.webp": [480, 320],
    "review-worktree.svg": [600, 308],
    "code-review-two-tracks.webp": [576, 384],
    "mattpocock-skills-overview.webp": [480, 600],
    "to-spec-test-seams.webp": [520, 347],
    "implement-test-commit-review.webp": [576, 384],
    "tdd-one-behavior-at-a-time.webp": [600, 400],
    "mattpocock-skills-install-options.webp": [504, 336],
  },
  "ai-coding/practices/skill-selection-and-pruning.md": {
    "context-focus-4f10af1ebb.webp": [520, 347],
    "pdf-skill-loading-dc525e4a73.webp": [480, 320],
  },
  "ai-coding/practices/spec-coding.md": {
    "spec-pipeline.svg": [600, 490],
    "spec-management.svg": [600, 574],
    "agent-handoff.svg": [600, 506],
  },
  "ai-coding/practices/the-cool-tricks-for-vibe-coding.md": {
    "git-worktrees.svg": [600, 340],
    "spec-pipeline.svg": [600, 490],
    "skill-loading-e9af18573f.webp": [520, 347],
    "context-focus-4f10af1ebb.webp": [520, 347],
    "subagent-context.svg": [600, 337],
  },
  "ai-coding/principles/claude-code-context-management.md": {
    "subagent-context.svg": [600, 337],
    "agent-harness.svg": [700, 443],
    "return-prompt-context-25b8a420af.webp": [520, 347],
    "context-length-position.svg": [580, 320],
  },
  "ai-coding/principles/claude-code-hooks.md": {
    "pdf-skill-loading-dc525e4a73.webp": [480, 320],
  },
  "ai-coding/principles/claude-code-memory.md": {
    "claude-rule-loading.svg": [600, 344],
    "rule-file-roles-f82e7f2c9d.webp": [520, 347],
    "pdf-skill-loading-dc525e4a73.webp": [480, 320],
  },
  "ai-coding/principles/claude-code-multi-agent.md": {
    "subagent-context.svg": [600, 337],
    "git-worktrees.svg": [600, 340],
    "agent-handoff.svg": [600, 506],
  },
  "ai-coding/principles/claude-code-skills.md": {
    "rule-file-roles-f82e7f2c9d.webp": [520, 347],
    "pdf-skill-loading-dc525e4a73.webp": [480, 320],
  },
  "ai/agent/agent-basis.md": {
    "llm-vs-ai-agent.webp": [480, 320],
    "java-tool-default-threshold.webp": [480, 320],
    "return-prompt-context-25b8a420af.webp": [520, 347],
    "trace-id-branch.svg": [560, 290],
    "contract-handoff-e656c122ea.webp": [480, 320],
  },
  "ai/agent/agent-memory.md": {
    "memory-vs-current-evidence.webp": [480, 320],
    "project-memory-axes-51b3010fe9.webp": [520, 347],
    "context-length-position.svg": [580, 320],
  },
  "ai/agent/context-engineering.md": {
    "model-local-context.webp": [480, 320],
    "context-focus-4f10af1ebb.webp": [520, 347],
    "exchange-confirmation-9139aa0f66.webp": [480, 320],
    "return-prompt-context-25b8a420af.webp": [520, 347],
    "context-length-position.svg": [580, 320],
  },
  "ai/agent/harness-engineering.md": {
    "agent-harness.svg": [700, 443],
    "context-length-position.svg": [580, 320],
    "minions-ci-review.svg": [600, 326],
  },
  "ai/agent/loop-engineering.md": {
    "article-review-loop.svg": [600, 326],
    "skill-loading-e9af18573f.webp": [520, 347],
    "return-prompt-context-25b8a420af.webp": [520, 347],
  },
  "ai/agent/mcp.md": {
    "local-or-mcp.svg": [600, 356],
    "mcp-tool-authorization.svg": [560, 536],
  },
  "ai/agent/multi-agent.md": {
    "debate-evidence.svg": [560, 403],
  },
  "ai/agent/prompt-engineering.md": {
    "mail-tool-permissions.svg": [580, 332],
  },
  "ai/agent/skills.md": {
    "context-focus-4f10af1ebb.webp": [520, 347],
    "pdf-skill-loading-dc525e4a73.webp": [480, 320],
  },
  "ai/agent/workflow-graph-loop.md": {
    "article-review-loop.svg": [600, 326],
    "timeout-retry-application-id.webp": [480, 320],
  },
  "ai/ai-core-concepts.md": {
    // 从分类和标签摘要直达 Agent、RAG 时，预留上方插图的高度。
    "llm-token-process.png": [800, 533],
    "llm-context-window.png": [800, 541],
    "llm-temperature-params.png": [800, 591],
    "prompt-four-element-framework.svg": [800, 373],
    "structured-output-function-calling-function-calling-pipeline.png": [
      800, 533,
    ],
    "agent-core-arch.png": [800, 533],
    "agent-loop-flow.png": [800, 533],
    "agent-memory-arch.png": [800, 533],
    "agent-memory-rag-vs-memory.svg": [800, 499],
    "mcp-simple-diagram.png": [800, 533],
    "skill-prompt-function-calling-mcp-comparison.webp": [800, 533],
    "skill-agent-execution-link.webp": [800, 450],
    "agent-harness.svg": [700, 443],
    "harness-engineering-layers-arch.png": [800, 586],
    "loop-engineering-outer-loop.webp": [800, 427],
    "graphrag-vs-rag.webp": [480, 320],
    "schema-capabilities.svg": [600, 264],
    "order-next-action-17d722c261.webp": [480, 320],
    "return-prompt-context-25b8a420af.webp": [520, 347],
    "project-memory-axes-51b3010fe9.webp": [520, 347],
    "local-or-mcp.svg": [600, 356],
    "ann-recall-example.svg": [560, 248],
  },
  "ai/framework/agentscope-java.md": {
    "agent-timeout-background-task.webp": [480, 320],
    "runtime-context-agent-state.webp": [480, 320],
    "tool-event-timeline.svg": [520, 272],
    "max-iters-summary.webp": [480, 320],
    "interrupt-timing.svg": [480, 244],
  },
  "ai/framework/ai-framework-selection.md": {
    "timeout-retry-application-id.webp": [480, 320],
    "memory-rag-tool-calling.webp": [480, 320],
    "bind-tools-vs-agent.webp": [480, 320],
    "order-selection-snapshot.svg": [480, 206],
  },
  "ai/framework/langchain.md": {
    "tool-dependency-rounds.webp": [540, 360],
    "chain-and-agent.webp": [480, 320],
    "middleware-scope.svg": [540, 259],
    "order-report-validation.webp": [480, 320],
    "tool-call-matching.svg": [480, 212],
  },
  "ai/framework/langchain4j.md": {
    "message-window-tool-rounds.webp": [480, 320],
    "retrieved-content-in-memory.webp": [480, 320],
    "chat-model-ai-services.webp": [480, 320],
    "ai-services-proxy.svg": [520, 273],
    "chat-memory-identity.svg": [480, 248],
    "invoice-schema-check.svg": [560, 253],
  },
  "ai/framework/langgraph.md": {
    "article-review-loop.svg": [600, 326],
    "superstep-state-visibility.webp": [480, 320],
    "reducer-review-updates.webp": [480, 320],
    "superstep-join.svg": [520, 303],
    "interrupt-node-replay.svg": [480, 250],
    "pending-writes-recovery.svg": [480, 224],
  },
  "ai/framework/llamaindex.md": {
    "upserts-before-splitting.webp": [480, 320],
    "document-and-nodes.webp": [480, 320],
    "retriever-query-engine.webp": [480, 320],
    "vector-store-lookup.svg": [520, 264],
    "response-synthesis.svg": [520, 296],
    "citation-source-split.svg": [480, 240],
  },
  "ai/framework/openai-agents-sdk.md": {
    "input-guardrail-timing.webp": [480, 320],
    "model-local-context.webp": [480, 320],
    "agent-runner-roles.webp": [480, 320],
    "session-run-state.svg": [480, 273],
    "handoff-nested-runs.svg": [480, 260],
  },
  "ai/framework/spring-ai.md": {
    "history-query-rewrite.webp": [480, 320],
    "session-memory-messages.svg": [520, 269],
    "chat-client-round-trip.svg": [520, 260],
    "advisor-retrieval-loop.svg": [480, 242],
  },
  "ai/framework/spring-ai-alibaba.md": {
    "state-answer-write-strategies.webp": [480, 320],
    "agent-framework-graph-core.webp": [480, 320],
    "approval-tool-batch.webp": [480, 320],
    "react-agent-graph.svg": [480, 273],
    "routing-output-keys.svg": [480, 284],
  },
  "ai/interview-questions/agent-interview-questions.md": {
    "project-memory-axes-51b3010fe9.webp": [520, 347],
  },
  "ai/interview-questions/llm-interview-questions.md": {
    "sse-contiguous-progress.svg": [512, 196],
  },
  "ai/interview-questions/rag-interview-questions.md": {
    "rag-evaluation.svg": [580, 292],
  },
  "ai/llm-basis/llm-api-engineering.md": {
    "llm-request-stream.svg": [540, 280],
    "sse-contiguous-progress.svg": [512, 196],
    "rate-limit-layers.svg": [530, 300],
    "validation-recovery.svg": [590, 338],
    "schema-capabilities.svg": [600, 264],
  },
  "ai/llm-basis/llm-evaluation.md": {
    "rag-evaluation.svg": [580, 292],
    "agent-tool-evaluation.svg": [550, 286],
    "evaluation-gates.svg": [554, 266],
  },
  "ai/llm-basis/llm-model-selection.md": {
    "blind-evaluation-same-input.webp": [480, 320],
  },
  "ai/llm-basis/llm-operation-mechanism.md": {
    "token-budget.svg": [520, 263],
  },
  "ai/llm-basis/structured-output-function-calling.md": {
    "tool-call-matching.svg": [480, 212],
    "schema-retry.svg": [536, 300],
    "structured-output-fallback.svg": [520, 294],
    "schema-capabilities.svg": [600, 264],
  },
  "ai/rag/embedding-reranker.md": {
    "model-migration.svg": [530, 308],
  },
  "ai/rag/graphrag.md": {
    "rag-index-and-retrieval-explainer.webp": [480, 320],
    "graphrag-knowledge-relationship-explainer.webp": [480, 320],
    "graphrag-vs-rag.webp": [480, 320],
    "hybrid-routing.svg": [560, 316],
  },
  "ai/rag/rag-basis.md": {
    "rag-index-and-retrieval-explainer.webp": [480, 320],
  },
  "ai/rag/rag-document-processing.md": {
    "rag-document-processing-semantic-loss.webp": [480, 320],
    "parent-child-chunks.svg": [536, 310],
    "multimodal-retrieval.svg": [604, 368],
  },
  "ai/rag/rag-knowledge-update.md": {
    "incremental-index-update.svg": [618, 396],
    "index-alias-swap.svg": [536, 268],
  },
  "ai/rag/rag-optimization.md": {
    "parent-child-chunks.svg": [536, 310],
    "evidence-path.svg": [580, 265],
    "optimization-loop.svg": [536, 272],
    "hybrid-rrf.svg": [542, 316],
    "candidate-counts.svg": [536, 284],
    "failure-diagnosis.svg": [538, 382],
  },
  "ai/rag/rag-vector-store.md": {
    "vector-store-decision.svg": [616, 316],
    "ann-recall-example.svg": [560, 248],
    "hnsw-search-path.svg": [600, 386],
  },
  "ai/system-design/ai-application-architecture.md": {
    "application-layers.svg": [566, 324],
    "return-prompt-context-25b8a420af.webp": [520, 347],
  },
  "ai/system-design/ai-observability.md": {
    "evaluation-gates.svg": [554, 266],
  },
  "ai/system-design/ai-voice.md": {
    "voice-turn-sequence.svg": [480, 583],
    "voice-subtitle-submit.svg": [480, 307],
    "voice-tts-playback.svg": [480, 278],
  },
  "ai/system-design/llm-gateway.md": {
    "model-vs-provider-failover.webp": [480, 320],
  },
  "database/basis.md": {
    "dbms-functions.svg": [560, 280],
    "relational-keys.svg": [540, 310],
    "student-enrollment.svg": [696, 360],
    "stored-procedure.svg": [540, 286],
    "database-design-cycle.svg": [540, 320],
  },
  "database/mysql/innodb-implementation-of-mvcc.md": {
    "undo-first-update.svg": [544, 266],
    "undo-second-update.svg": [544, 266],
    "rc-t4.svg": [544, 271],
    "rc-t6.svg": [544, 271],
    "rc-t9.svg": [544, 271],
    "rr-t4.svg": [544, 271],
    "rr-t6.svg": [544, 271],
    "rr-t9.svg": [544, 271],
  },
  "database/mysql/mysql-index.md": {
    "innodb-leaf-pages.svg": [640, 344],
    "innodb-covering-index.svg": [600, 264],
    "innodb-composite-order.svg": [640, 232],
  },
  "database/mysql/mysql-index-invalidation.md": {
    "skip-scan-boundary.svg": [520, 322],
  },
  "database/mysql/mysql-to-elasticsearch-sync.md": {
    "transactional-outbox-recovery.webp": [480, 270],
    "brand-change-es-documents.webp": [548, 365],
  },
  "database/redis/redis-questions-02.md": {
    "cache-expiry-batch-jitter.webp": [440, 293],
  },
  "database/redis/redis-stream-mq.md": {
    "stream-pending-claim.svg": [574, 438],
    "redis-stream-ack-pending-lag.webp": [580, 387],
  },
  "distributed-system/distributed-lock.md": {
    "stock-lock-timeline.svg": [604, 310],
  },
  "distributed-system/distributed-transaction.md": {
    "two-phase-decision.svg": [580, 321],
    "transactional-outbox-recovery.webp": [480, 270],
  },
  "distributed-system/protocol/cap-and-base-theorem.md": {
    "cap-partition.svg": [530, 284],
    "pacelc-tradeoffs.svg": [554, 286],
    "rate-limit-cascade.svg": [538, 338],
    "acid-base-transitions.svg": [586, 352],
    "cap-acid-base.svg": [530, 296],
  },
  "distributed-system/protocol/paxos-algorithm.md": {
    "paxos-roles.svg": [532, 308],
    "paxos-majority.svg": [570, 330],
    "dueling-proposers.svg": [522, 342],
    "paxos-round-trips.svg": [558, 254],
    "leader-value-recovery.svg": [574, 366],
    "leader-gap-recovery.svg": [550, 366],
  },
  "high-performance/cdn.md": {
    "dns-edge-routing.svg": [608, 448],
  },
  "high-performance/message-queue/rocketmq-questions.md": {
    "mq-benefits.svg": [540, 280],
    "queue-competing-consumers.svg": [480, 212],
    "topic-independent-groups.svg": [520, 258],
    "balance-granularity.svg": [560, 268],
    "broker-access-paths.svg": [600, 337],
    "broker-heartbeat.svg": [520, 268],
    "producer-routing.svg": [520, 312],
    "consumer-offset.svg": [520, 312],
    "message-lifecycle.svg": [576, 222],
    "scheduled-message-lifecycle.svg": [576, 222],
    "message-group-order.svg": [546, 254],
    "transaction-message-check.svg": [580, 378],
    "cluster-and-broadcast.svg": [506, 260],
  },
  "high-availability/high-availability-system-design.md": {
    "rate-limit-vs-concurrency.webp": [480, 320],
  },
  "high-availability/idempotency.md": {
    "timeout-retry-application-id.webp": [480, 320],
    "payment-callback-idempotency.webp": [600, 400],
  },
  "high-availability/timeout-and-retry.md": {
    "rpc-timeout-lost-response.webp": [420, 280],
  },
  "java/basis/java-basic-questions-01.md": {
    "prefix-postfix.svg": [480, 260],
    "int-bit-shifts.svg": [564, 288],
    "loop-control.svg": [526, 328],
    "primitive-type-widths.svg": [514, 334],
    "integer-boxing.svg": [496, 234],
  },
  "java/basis/java-basic-questions-02.md": {
    "object-oriented-features.svg": [536, 306],
    "person-copy.svg": [594, 290],
  },
  "java/collection/hashmap-source-code.md": {
    "hashmap-put-flow.svg": [680, 452],
  },
  "java/concurrent/java-concurrent-questions-01.md": {
    "thread-monitor-states.svg": [640, 326],
  },
  "java/concurrent/java-thread-pool-best-practices.md": {
    "worker-count-vs-queue-length.webp": [440, 293],
    "thread-pool-database-connections.webp": [488, 325],
    "thread-pool-task-exceptions.webp": [480, 320],
  },
  "java/jvm/memory-area.md": {
    "thread-program-counter.svg": [528, 294],
    "java-stack-frames.svg": [528, 322],
    "native-stack.svg": [540, 298],
    "heap-generations.svg": [528, 290],
    "method-area-storage.svg": [536, 308],
    "runtime-constant-pool.svg": [516, 254],
    "string-intern-table.svg": [548, 324],
    "direct-byte-buffer.svg": [532, 290],
    "hotspot-object-creation.svg": [572, 414],
  },
  "cs-basics/network/http-vs-https.md": {
    "digital-signature.svg": [560, 252],
  },
  "cs-basics/network/tcp-connection-and-disconnection.md": {
    "connection-queues.svg": [600, 298],
    "handshake-isn.svg": [520, 344],
    "delayed-syn.svg": [520, 336],
    "close-wait.svg": [520, 404],
    "time-wait-retry.svg": [480, 310],
  },
  "cs-basics/network/tcp-time-wait.md": {
    "time-wait-retry.svg": [480, 310],
  },
  "cs-basics/operating-system/linux-intro.md": {
    "linux-file-permissions.svg": [504, 236],
    "file-hardlink-symlink.webp": [720, 405],
  },
  "cs-basics/operating-system/operating-system-basic-questions-01.md": {
    "macos-desktop.png": [620, 403],
  },
  "java/concurrent/java-concurrent-questions-02.md": {
    "stamped-lock-modes.svg": [480, 306],
  },
  "java/concurrent/java-concurrent-questions-03.md": {
    "pool-size-and-queue.svg": [604, 320],
    "ttl-context-transfer.svg": [496, 252],
    "thread-pool-task-exceptions.webp": [480, 320],
  },
  "java/concurrent/java-thread-pool-summary.md": {
    "pool-size-and-queue.svg": [604, 320],
    "executor-task-submission.svg": [560, 286],
    "fixed-thread-pool.svg": [560, 336],
    "single-thread-executor.svg": [560, 296],
    "cached-thread-pool.svg": [560, 305],
  },
  "java/concurrent/threadlocal.md": {
    "threadlocal-overview.svg": [568, 334],
    "threadlocal-cleared.png": [438, 170],
    "threadlocal-retained.png": [438, 170],
    "kibana-request-id.png": [480, 112],
  },
  "system-design/framework/spring/async.md": {
    "async-proxy.svg": [584, 314],
  },
  "system-design/framework/spring/Async.md": {
    "async-proxy.svg": [584, 314],
  },
  "system-design/framework/spring/spring-transaction.md": {
    "transaction-managers.svg": [552, 338],
    "spring-proxy-self-invocation.webp": [504, 336],
  },
  "database/elasticsearch/elasticsearch-questions-01.md": {
    "elasticsearch-shard-top-k.webp": [480, 320],
  },
  "system-design/framework/netty.md": {
    "netty-eventloop-blocking.webp": [480, 320],
  },
  "system-design/framework/spring/springboot-knowledge-and-questions-summary.md":
    {
      "jdbc-template-backoff.webp": [510, 340],
    },
  "system-design/design-pattern.md": {
    "freight-decorator-order.webp": [420, 280],
  },
  "interview-preparation/self-test-of-common-interview-questions.md": {
    "worker-count-vs-queue-length.webp": [440, 293],
    "cache-expiry-batch-jitter.webp": [440, 293],
  },
  "interview-preparation/java-roadmap.md": {
    "mock-vs-concurrent-db-test.webp": [480, 320],
  },
  "system-design/system-design-questions.md": {
    "expired-code-poster.webp": [480, 320],
    "tutorial-overview.webp": [504, 601, "scroll"],
  },
  "distributed-system/distributed-process-coordination/zookeeper/zookeeper-plus.md":
    {
      "two-phase-decision.svg": [580, 321],
    },
  "high-performance/message-queue/kafka-questions-01.md": {
    "kafka-offset-skip.svg": [558, 269],
    "kafka-topic-layout.svg": [580, 310],
  },
  "java/basis/java-basic-questions-03.md": {
    "proxy-types-and-invocation.svg": [564, 282],
  },
  "system-design/framework/spring/ioc-and-aop.md": {
    "proxy-types-and-invocation.svg": [564, 282],
  },
  "system-design/framework/spring/spring-knowledge-and-questions-summary.md": {
    "proxy-types-and-invocation.svg": [564, 282],
    "bean-init-callback-order.svg": [590, 300],
  },
  "database/redis/redis-questions-01.md": {
    "cache-expiry-batch-jitter.webp": [440, 293],
    "redis-io-threads-command-execution.webp": [480, 320],
  },
  "high-availability/limit-request.md": {
    "rate-limit-vs-concurrency.webp": [480, 320],
  },
  "java/basis/proxy.md": {
    "proxy-types-and-invocation.svg": [564, 282],
  },
  "system-design/framework/mybatis/mybatis-interview.md": {
    "mybatis-orders-batch-details.webp": [524, 349],
  },
  "system-design/state-machine-and-workflow.md": {
    "transactional-outbox-recovery.webp": [480, 270],
  },
  "high-performance/message-queue/message-queue.md": {
    "consumer-group-partition-limit.webp": [532, 355],
  },
  "java/basis/generics-and-wildcards.md": {
    "pecs-producer-consumer.webp": [456, 304],
  },
  "java/jvm/classloader.md": {
    "class-identity-defining-loader.webp": [544, 363],
  },
  "java/jvm/jvm-in-action.md": {
    "screenshot-hotspot-thread-id.webp": [316, 447],
  },
  "full-stack/frontend-stack-selection.md": {
    "selection-reset.svg": [480, 216],
    "order-export-scope.svg": [480, 300],
    "first-html.svg": [480, 264],
  },
  "full-stack/javascript-typescript-for-backend.md": {
    "console-async-filter.webp": [360, 200],
    "default-values.svg": [420, 273],
    "shallow-copy.svg": [480, 288],
    "async-filter.svg": [480, 324],
    "foreach-await.svg": [480, 300],
    "settled-http-status.svg": [480, 264],
  },
  "full-stack/vue-react-for-backend.md": {
    "react-update-queue.svg": [450, 270],
    "filtered-total.svg": [480, 228],
    "component-key.svg": [480, 324],
    "network-vue-initiator.webp": [480, 219],
    "duplicate-load.svg": [480, 300],
    "ignore-per-request.svg": [480, 300],
    "early-assertion.svg": [480, 252],
  },
  "full-stack/frontend-backend-deployment.md": {
    "vite-proxy.svg": [480, 252],
    "proxy-prefix.svg": [480, 312],
    "network-login-redirect.webp": [460, 505],
    "html-revalidation.svg": [480, 300],
    "rolling-assets.svg": [520, 390],
    "entry-rollback.svg": [480, 288],
  },
  [interactionPage]: {
    "network-name-payload.webp": [380, 263],
    "long-id-precision.svg": [450, 225],
    "cors-preflight.svg": [480, 312],
    "page-snapshot.svg": [480, 264],
    "debounce-throttle.svg": [480, 312],
    "latest-search.svg": [520, 312],
    "retry-request-id.svg": [480, 300],
    "export-id-comparison.svg": [480, 240],
  },
  "full-stack/spring-dto-compatibility.md": {
    "remark-update.svg": [450, 270],
    "network-locked-response.webp": [360, 186],
    "json-alias.svg": [480, 300],
    "old-tab-new-api.webp": [540, 360],
    "request-field-rollback.svg": [450, 259],
    "response-rollback.svg": [480, 264],
  },
  "full-stack/frontend-backend-performance.md": {
    "order-request-dependencies.svg": [480, 300],
    "network-order-timing.webp": [480, 418],
    "performance-score-frames.webp": [540, 468],
    "performance-sort-duration.webp": [480, 330],
    "list-loading-state.svg": [480, 264],
    "response-phases.svg": [480, 240],
    "supplier-after-failure.svg": [480, 252],
    "request-waterfall.svg": [520, 468],
  },
  "roadmap/full-stack-roadmap.md": {
    "learning-paths.svg": [520, 351],
    "network-filter-users.webp": [420, 319],
    "network-users-page.webp": [360, 159],
    "regression-before-after.svg": [480, 272],
  },
  // 学习路线摘要可直接跳到 MyBatis，避免前面的书籍和教程截图加载后推移标题。
  "roadmap/java-roadmap.md": {
    "java-learning-route-2024.png": [800, 1302],
    "gongzhonghaoxuanchuan.png": [672, 355],
    "20210409143842888.png": [800, 349],
    "88714e9becd0485aae247772b6ed9949.png": [485, 281],
    "image-20220424103035793.png": [800, 275],
    "image-20220424101217849.png": [800, 320],
    "image-20230721153650488.png": [800, 246],
    "image-20220424112554830.png": [800, 263],
    "image-20220424112413660.png": [800, 236],
    "0b1b046af81f4c94a03e292e66dd6f7d.png": [741, 259],
    "20210710104655705.png": [758, 312],
    "image-20220424113158144.png": [696, 273],
    "image-20220424113210153.png": [687, 278],
    "image-20220424113445246.png": [672, 211],
    "20210409181534319.png": [800, 377],
    "booksimage-20220409150441742.png": [661, 311],
    "up-e113c726a41874ef5fb19f7ac14e38e16ce.png": [800, 306],
    "up-11de8cb239aa7201cc8d78fa28928b9ec7d.png": [800, 491],
    "up-3d31e762933f9e50cc7170b2ebd8433917b.png": [502, 256],
    "20210703120643370.png": [779, 296],
    "image-20220702144954370.png": [650, 110],
    "redis-books.png": [750, 566],
    "awesome-idea-tutorial-website-homepage%20%20%20%20%20%20.png": [800, 522],
    "20210423182350378.png": [800, 776],
    "20210423181725451.png": [800, 341],
    "20210423183640734.png": [714, 358],
    "20210423183749743.png": [800, 883],
    "docker-getting-started-practice-website-homepage.png": [800, 477],
    "docker-1-hour-quick-start-guide.png": [800, 516],
    "linux-private-kitchen-basic-learning.png": [800, 292],
    "20210409151045407.png": [800, 772],
    "20210512202540785.png": [800, 604],
    "image-20220424113546513.png": [699, 220],
    "open-source-project-springboot-technical-course.png": [800, 240],
    "timeout-retry-application-id.webp": [480, 320],
  },
  "roadmap/test-development-roadmap.md": {
    "ai-assist-vs-ai-evaluation.webp": [480, 320],
    "api-vs-ui-order-checks.webp": [480, 320],
    "purchase-limit.svg": [480, 242],
    "cancel-stock-checks.svg": [480, 258],
  },
  "go/go-basic-questions.md": {
    "slice-retention.webp": [540, 360],
  },
  "go/go-concurrency-questions.md": {
    "resize-strategies.webp": [540, 360],
  },
  "go/go-runtime-questions.md": {
    "gmp-download.webp": [540, 360],
  },
  "python/python-basic-questions.md": {
    "decorator-cache-hit.webp": [480, 320],
    "sqlite-except-scope.svg": [660, 374],
    "shallow-copy.svg": [480, 216],
    "generator-consumption.svg": [480, 242],
    "dict-probe.svg": [600, 232],
    "class-messages.svg": [640, 268],
    "order-id-validation.webp": [540, 360],
    "plus-assign.svg": [624, 240],
    "mutable-cart-default.webp": [480, 320],
    "args-forward.svg": [620, 254],
    "method-binding.svg": [646, 263],
    "with-file.svg": [634, 254],
  },
  "python/python-concurrency-questions.md": {
    "event-loop.webp": [540, 360],
    "queue-put-get.webp": [480, 320],
    "await-scheduling.svg": [640, 264],
    "group-failure.svg": [680, 328],
    "thread-timeout.svg": [620, 268],
    "process-thread-coroutine.svg": [680, 312],
    "gil-network-wait.svg": [640, 226],
    "coupon-race.svg": [640, 248],
    "order-deadline.svg": [640, 236],
    "coroutine-timing.svg": [636, 244],
    "event-loop-ready.svg": [650, 254],
    "anyio-capacity.svg": [658, 277],
    "task-future.svg": [646, 265],
    "gather-order.svg": [640, 270],
    "semaphore-scope.svg": [634, 272],
    "wait-for-cleanup.svg": [612, 204],
    "cancel-propagation.svg": [640, 300],
    "thread-pool-single.svg": [638, 234],
  },
  "python/python-runtime-questions.md": {
    "import-client-twice.webp": [540, 360],
    "exception-retention.svg": [660, 350],
    "cycle-counts.svg": [664, 224],
    "method-cache.svg": [640, 232],
    "pymalloc-arena.svg": [544, 228],
    "app-execution.svg": [640, 276],
    "closure-cell.svg": [616, 254],
    "script-process.svg": [606, 228],
    "class-type.svg": [596, 193],
    "object-layout.svg": [656, 304],
    "gc-generations.svg": [640, 282],
    "history-retention.webp": [480, 320],
    "snapshot-trend.svg": [646, 288],
    "latency-savings.svg": [640, 258],
  },
  "python/python-backend-questions.md": {
    "fastapi-response-filter.webp": [480, 320],
    "orm-n-plus-one.webp": [540, 360],
    "worker-pools.svg": [540, 236],
    "download-timeout.svg": [520, 240],
    "fastapi-order-request.webp": [540, 360],
    "route-order.svg": [620, 300],
    "session-checkout.svg": [620, 242],
    "middleware-dependency.svg": [660, 260],
    "flush-rollback.svg": [656, 264],
    "pool-hold.svg": [656, 260],
    "uvicorn-replicas.webp": [480, 320],
    "graceful-stop.svg": [660, 258],
    "latency-percentiles.svg": [646, 279],
    "query-latency.svg": [648, 246],
    "read-timeout.svg": [640, 282],
  },
  "zhuanlan/agent-invest.md": {
    "tutorial-overview.webp": [640, 763],
    "analysis-restored.webp": [800, 500],
    "history-skill-review-desktop-1440.jpg": [800, 500],
    "review-zero-rate-1280.jpg": [800, 450],
    "system-overview.svg": [671, 636],
  },
  "zhuanlan/back-end-interview-high-frequency-system-design-and-scenario-questions.md":
    {
      "tutorial-overview.webp": [640, 763],
      "partial-refund-allocation.webp": [600, 400],
      "set-vs-hyperloglog.webp": [540, 360],
    },
  "zhuanlan/dsh-picks.md": {
    "tutorial-overview.webp": [640, 763],
  },
};

export function getArticleImageSize(
  page: string,
  src: string,
): ImageSize | undefined {
  const path = src.split(/[?#]/, 1)[0];
  const filename = path.slice(path.lastIndexOf("/") + 1);
  const size = articleImageSizes[page]?.[filename];
  if (size) return size;

  if (!filename.endsWith(".webp") || filename.startsWith("screenshot-")) return;

  const isFullStack =
    /^full-stack\/[^/]+\.md$/.test(page) ||
    page === "roadmap/full-stack-roadmap.md";
  if (!isFullStack && !/^go\/[^/]+\.md$/.test(page)) return;

  // 全栈系列的开发者工具截图即使没有指定尺寸，也不套用手绘图的比例。
  if (isFullStack && /^(console|network|performance)-/.test(filename)) return;

  // 前后端交互面试题迁入全栈目录后，仍沿用原来的 OSS 图片地址。
  const section =
    page === interactionPage ? "interview-preparation" : page.split("/", 1)[0];
  if (
    path === `https://oss.javaguide.cn/github/javaguide/${section}/${filename}`
  ) {
    return [480, 320];
  }
}
