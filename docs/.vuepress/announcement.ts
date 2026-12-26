// 每次上新换一个 id，已关闭旧公告的读者也能看到新公告。
export const announcement = {
  id: "2026-12-dsh-picks-agent-invest",
  expiresAt: Date.parse("2027-01-09T00:00:00+08:00"),
  label: "项目上线",
  links: [
    {
      text: "AI 全栈开发",
      shortText: "AI 全栈",
      link: "https://cguide.cn/books/dsh-picks/",
    },
    {
      text: "多 Agent 股票分析",
      shortText: "多 Agent 股票分析",
      link: "https://cguide.cn/books/agent-invest/",
    },
  ],
};

export const dismissalKey = "javaguide:announcement:dismissed";

// 首屏绘制前决定是否为公告留出空间，避免刷新时正文跳动。
export const announcementInit = `(() => {
  if (Date.now() >= ${announcement.expiresAt}) return;
  try {
    if (localStorage.getItem("${dismissalKey}") === ${JSON.stringify(announcement.id)}) return;
  } catch {}
  document.documentElement.classList.add("has-site-announcement");
})();`;
