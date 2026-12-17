import { unlockConfig } from "./config";

const normalize = (path: string) =>
  path.toLowerCase().replace(/(?:\.html|\/)$/, "");

export function previewHeight(path: string): number | null {
  const current = normalize(path);
  const { protectedPaths, protectedPrefixes } = unlockConfig;
  const exact = Object.keys(protectedPaths).find(
    (p) => normalize(p) === current,
  );
  if (exact) return Number.parseInt(protectedPaths[exact], 10);

  // 目录规则只作用于文章，保留栏目首页的完整导航。
  if (/\/(?:index\.html)?$/i.test(path)) return null;
  const prefix = Object.keys(protectedPrefixes).find((p) =>
    current.startsWith(`${normalize(p)}/`),
  );
  return prefix ? Number.parseInt(protectedPrefixes[prefix], 10) : null;
}

const headings = "h1,h2,h3,h4,h5,h6";

export function findPreviewEnd(content: HTMLElement, target: number) {
  // 不为文末的统一推广内容单独弹出验证。
  const last =
    content.querySelector(":scope > h2#写在最后")?.previousElementSibling ??
    content.lastElementChild;
  const top = content.getBoundingClientRect().top;
  if (!last || last.getBoundingClientRect().bottom - top <= target) return null;

  let section: Element | null = null;
  let fallback: Element | null = null;
  // 在目标高度的 50% 到 150% 之间优先选择最近的章节边界。
  const tolerance = target / 2;
  let sectionDistance = tolerance;
  let blockDistance = Infinity;

  // 主题用负外边距给锚点留出导航栏高度，所以以标题前一个块的底边为准。
  for (
    let el = content.firstElementChild;
    el && el !== last;
    el = el.nextElementSibling
  ) {
    if (el.matches(headings)) continue;
    const bottom = el.getBoundingClientRect().bottom - top;
    if (bottom <= 0) continue;
    const distance = Math.abs(bottom - target);
    if (distance < blockDistance) {
      fallback = el;
      blockDistance = distance;
    }
    if (bottom > target + tolerance) break;
    if (
      el.nextElementSibling?.matches(headings) &&
      distance <= sectionDistance
    ) {
      section = el;
      sectionDistance = distance;
    }
  }

  // 附近没有合适的章节时，至少保留完整的段落、表格或代码块。
  return section ?? fallback;
}
