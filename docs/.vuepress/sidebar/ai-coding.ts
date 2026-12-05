import { arraySidebar } from "vuepress-theme-hope";
import { ICONS } from "./constants.js";

export const aiCoding = arraySidebar([
  {
    text: "必看文章",
    icon: ICONS.STAR,
    collapsible: true,
    expanded: true,
    children: [
      {
        text: "⭐ Claude Code 使用指南和最佳实践",
        link: "practices/claudecode-tips",
      },
      {
        text: "⭐ Codex 使用指南和最佳实践",
        link: "practices/codex-best-practices",
      },
      {
        text: "⭐ Gemini 与 Antigravity 技巧",
        link: "practices/gemini-antigravity-tips",
      },
      {
        text: "⭐ Vibe Coding 实用技巧",
        link: "practices/the-cool-tricks-for-vibe-coding",
      },
      {
        text: "⭐ AI 编程 Skills 选型清单",
        link: "practices/programmer-essential-skills",
      },
    ],
  },
  {
    text: "入门与选型",
    icon: ICONS.BASIC,
    collapsible: true,
    children: [
      {
        text: "CLI 还是 IDE？",
        link: "practices/cli-vs-ide",
      },
      {
        text: "AI 编程面试题",
        link: "practices/ai-ide",
      },
    ],
  },
  {
    text: "编程工具指南",
    icon: ICONS.TOOL,
    collapsible: true,
    children: [
      {
        text: "Claude Code 常用命令",
        link: "practices/claudecode-commands",
      },
      {
        text: "oh-my-pi（OMP）入门",
        link: "practices/oh-my-pi",
      },
      {
        text: "Ghostty 终端配置",
        link: "practices/ghostty",
      },
      {
        text: "IDEA 中使用 CC GUI",
        link: "project/cc-guide",
      },
    ],
  },
  {
    text: "开发工作流",
    icon: ICONS.GIT,
    collapsible: true,
    children: [
      {
        text: "Spec Coding 规范驱动开发",
        link: "practices/spec-coding",
      },
      {
        text: "用 CLAUDE.md 写项目规则",
        link: "practices/claude-md-best-practices",
      },
      {
        text: "用 Agent View 管理多会话",
        link: "practices/claudecode-agentview",
      },
    ],
  },
  {
    text: "Skills 选用",
    icon: ICONS.COMPONENT,
    collapsible: true,
    children: [
      {
        text: "Skills 选型与精简",
        link: "practices/skill-selection-and-pruning",
      },
      {
        text: "mattpocock/skills 使用指南",
        link: "practices/mattpocock-skills",
      },
      {
        text: "用 draw.io Skill 画技术图",
        link: "practices/drawio-chart-skill",
      },
    ],
  },
  {
    text: "Claude Code 原理",
    icon: ICONS.FRAMEWORK,
    collapsible: true,
    children: [
      {
        text: "上下文管理",
        link: "principles/claude-code-context-management",
      },
      {
        text: "记忆系统",
        link: "principles/claude-code-memory",
      },
      {
        text: "Skills 加载机制",
        link: "principles/claude-code-skills",
      },
      {
        text: "Hooks 触发机制",
        link: "principles/claude-code-hooks",
      },
      {
        text: "多 Agent 协作",
        link: "principles/claude-code-multi-agent",
      },
    ],
  },
  {
    text: "项目实战",
    icon: ICONS.PROJECT,
    collapsible: true,
    children: [
      {
        text: "Qoder：深分页优化与重构",
        link: "cases/idea-qoder-plugin",
      },
      {
        text: "Trae：Redis 排障与重构",
        link: "cases/trae-m2.7",
      },
      {
        text: "GLM-5.1：JVM 诊断与慢查询",
        link: "cases/cc-glm5.1",
      },
      {
        text: "DeepSeek V4：代码审计与迁移",
        link: "cases/deepseek-v4-claude-code",
      },
      {
        text: "MiniMax M3：Redis SCAN 与监控",
        link: "cases/cc-m3",
      },
      {
        text: "Kimi K3：全栈开发与 Java 改造",
        link: "cases/kimi-k3",
      },
    ],
  },
]);
