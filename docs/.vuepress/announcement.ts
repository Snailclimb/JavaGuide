// 每次上新换一个 id，已关闭旧公告的读者也能看到新公告。
export const announcement = {
  id: "2026-12-full-stack-go",
  expiresAt: Date.parse("2026-12-31T00:00:00+08:00"),
  label: "内容上新",
  links: [
    { text: "全栈开发实战", shortText: "全栈实战", link: "/full-stack/" },
    { text: "Go 后端面试指南", shortText: "Go 面试", link: "/go/" },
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
