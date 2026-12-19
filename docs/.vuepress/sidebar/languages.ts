import { go } from "./go.js";
import { java } from "./java.js";
import { python } from "./python.js";

// 顶部菜单和语言页共用同一份顺序，主题按当前文章自动展开对应分组。
const languages = [java, go, python];

export const languageLinks = languages.map(({ text, icon, prefix }) => ({
  text,
  icon,
  link: prefix,
}));

export const languageSidebars = Object.fromEntries(
  languages.map(({ prefix }) => [prefix, languages]),
);
