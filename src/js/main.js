import { setupEyeToggles } from "./ui.js";
import { initIndexPage } from "./pages/index.js";
import { initSearchPage } from "./pages/search.js";
import { initNewPage } from "./pages/new.js";
import { initDetailsPage } from "./pages/details.js";

setupEyeToggles();

const page = document.body.dataset.page;

if (page === "index") initIndexPage();
if (page === "search") initSearchPage();
if (page === "new") initNewPage();
if (page === "details") initDetailsPage();
