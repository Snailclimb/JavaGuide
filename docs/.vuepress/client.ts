import { defineClientConfig } from "vuepress/client";
import { defineAsyncComponent, h } from "vue";
import AuthorLink from "./components/AuthorLink.vue";
import SiteBrand from "./components/SiteBrand.vue";
import BlogLayout from "./components/BlogLayout.vue";
import SiteAnnouncement from "./components/SiteAnnouncement.vue";
import DeferredLayoutToggle from "./components/DeferredLayoutToggle.vue";
import ClickImagePreview from "./components/ClickImagePreview.vue";
import GlobalUnlock from "./components/unlock/GlobalUnlock.vue";

const UnlockContent = defineAsyncComponent(
  () => import("./components/unlock/UnlockContent.vue"),
);
const CGuideProjects = defineAsyncComponent(
  () => import("./components/CGuideProjects.vue"),
);
const CGuideBookCard = defineAsyncComponent(
  () => import("./components/CGuideBookCard.vue"),
);
const CGuideBanner = defineAsyncComponent(
  () => import("./components/CGuideBanner.vue"),
);

const CHUNK_LOAD_ERROR_PATTERN =
  /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module|Unable to preload CSS/i;

const getCurrentLocation = (): string =>
  `${window.location.pathname}${window.location.search}${window.location.hash}`;

export default defineClientConfig({
  layouts: { Blog: BlogLayout },
  enhance({ app, router }) {
    app.component("SiteBrand", SiteBrand);
    app.component("AuthorLink", AuthorLink);
    app.component("SiteAnnouncement", SiteAnnouncement);
    app.component("UnlockContent", UnlockContent);
    app.component("CGuideProjects", CGuideProjects);
    app.component("CGuideBookCard", CGuideBookCard);
    app.component("CGuideBanner", CGuideBanner);

    router.onError((error, to) => {
      if (typeof window === "undefined") return;

      const message = error instanceof Error ? error.message : String(error);
      if (!CHUNK_LOAD_ERROR_PATTERN.test(message)) return;

      const target = to?.fullPath || getCurrentLocation();
      const reloadKey = `javaguide:chunk-reload:${target}`;

      if (window.sessionStorage.getItem(reloadKey) === "1") return;

      window.sessionStorage.setItem(reloadKey, "1");
      window.location.assign(target);
    });

    router.afterEach((to) => {
      if (typeof window === "undefined") return;
      window.sessionStorage.removeItem(`javaguide:chunk-reload:${to.fullPath}`);
    });
  },
  rootComponents: [
    () => h(DeferredLayoutToggle),
    () => h(GlobalUnlock),
    () => h(ClickImagePreview),
  ],
});
