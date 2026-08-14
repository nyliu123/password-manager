import { getAccounts, getMaxPerPage, getResultCardGap, getResultCardHeight } from "../state.js";
import { ensureKey, loadAccounts, loadSettings } from "../storage.js";
import { getAllLabels } from "../labels.js";
import { normalizeLower, sortAccounts } from "../validation.js";
import { setSiteIcon } from "../ui.js";

export function initSearchPage() {
  const searchInput = document.querySelector("#searchInput");
  const searchBtn = document.querySelector("#searchBtn");
  const resultsSection = document.querySelector("#resultsSection");
  const resultsList = document.querySelector("#resultsList");
  const resultCount = document.querySelector("#resultCount");
  const emptyState = document.querySelector("#emptyState");
  const labelFilterChips = document.querySelector("#labelFilterChips");
  const filterSection = document.querySelector("#labelFilterSection");
  const filterToggle = document.querySelector("#filterToggle");
  const pagination = document.querySelector("#pagination");
  const searchStateKey = "passwordManager.searchState";
  let resultsPerPage;
  let selectedLabels = [];
  let currentPage = 1;
  let filterCloseTimer = null;

  function updateSearchSettings() {
    resultsPerPage = getMaxPerPage();
    resultsList.style.setProperty("--max-per-page", resultsPerPage);
    resultsList.style.setProperty("--result-card-height", getResultCardHeight());
    resultsList.style.setProperty("--result-card-gap", getResultCardGap());
  }

  function updateFilterToggle() {
    const isOpen = !filterSection.classList.contains("collapsed");
    filterToggle.classList.toggle("active", isOpen);
    filterToggle.setAttribute("aria-expanded", String(isOpen));
  }

  function closeLabelFilter() {
    cancelScheduledFilterClose();
    filterSection.classList.add("collapsed");
    updateFilterToggle();
    saveSearchState();
  }

  function cancelScheduledFilterClose() {
    if (filterCloseTimer === null) return;
    clearTimeout(filterCloseTimer);
    filterCloseTimer = null;
  }

  function scheduleFilterClose() {
    cancelScheduledFilterClose();
    filterCloseTimer = setTimeout(() => {
      filterCloseTimer = null;
      if (filterToggle.matches(":hover") || filterSection.matches(":hover")) return;
      closeLabelFilter();
    }, 0);
  }

  function saveSearchState() {
    sessionStorage.setItem(searchStateKey, JSON.stringify({
      keyword: searchInput.value,
      selectedLabels,
      filtersOpen: !filterSection.classList.contains("collapsed"),
      currentPage
    }));
  }

  function restoreSearchState() {
    const rawState = sessionStorage.getItem(searchStateKey);
    if (!rawState) return false;

    try {
      const state = JSON.parse(rawState);
      searchInput.value = state.keyword || "";
      selectedLabels = Array.isArray(state.selectedLabels) ? state.selectedLabels : [];
      currentPage = Number.isInteger(state.currentPage) && state.currentPage > 0 ? state.currentPage : 1;
      filterSection.classList.toggle("collapsed", !state.filtersOpen);
      updateFilterToggle();
      return true;
    } catch {
      sessionStorage.removeItem(searchStateKey);
      return false;
    }
  }

  function setLabelFilterOpen(isOpen) {
    filterSection.classList.toggle("collapsed", !isOpen);
    updateFilterToggle();
    saveSearchState();
  }

  filterToggle.addEventListener("click", () => {
    setLabelFilterOpen(filterSection.classList.contains("collapsed"));
  });

  filterToggle.addEventListener("mouseenter", () => {
    cancelScheduledFilterClose();
    if (filterSection.classList.contains("collapsed")) setLabelFilterOpen(true);
  });
  filterToggle.addEventListener("mouseleave", scheduleFilterClose);

  filterSection.addEventListener("mouseenter", cancelScheduledFilterClose);
  filterSection.addEventListener("mouseleave", scheduleFilterClose);

  document.addEventListener("click", e => {
    if (filterSection.classList.contains("collapsed")) return;
    if (filterSection.contains(e.target) || filterToggle.contains(e.target)) return;
    closeLabelFilter();
  });

  function renderLabelFilter() {
    labelFilterChips.innerHTML = "";

    const labels = getAllLabels();
    if (!labels.length) {
      const empty = document.createElement("p");
      empty.className = "filter-empty";
      empty.textContent = "No labels yet. Add labels when creating or editing an account.";
      labelFilterChips.appendChild(empty);
      return;
    }

    const groups = {};
    labels.forEach(label => {
      const letter = label[0].toUpperCase();
      if (!groups[letter]) groups[letter] = [];
      groups[letter].push(label);
    });

    Object.keys(groups).sort().forEach(letter => {
      const heading = document.createElement("div");
      heading.className = "filter-group-heading";
      heading.textContent = letter;
      labelFilterChips.append(heading);

      groups[letter].forEach(label => {
        const chip = document.createElement("span");
        chip.className = "filter-chip";
        chip.textContent = label;
        if (selectedLabels.includes(label)) chip.classList.add("active");
        chip.addEventListener("click", () => {
          if (selectedLabels.includes(label)) {
            selectedLabels = selectedLabels.filter(l => l !== label);
            chip.classList.remove("active");
          } else {
            selectedLabels.push(label);
            chip.classList.add("active");
          }
          saveSearchState();
          doSearch();
        });
        labelFilterChips.append(chip);
      });
    });
  }

  function createArrowIcon(direction) {
    const icon = document.createElement("span");
    icon.className = `asset-icon ${direction === "previous" ? "chevron-left-icon" : "chevron-right-icon"}`;
    icon.setAttribute("aria-hidden", "true");
    return icon;
  }

  function renderPagination(totalMatches) {
    pagination.innerHTML = "";

    const totalPages = Math.ceil(totalMatches / resultsPerPage);
    if (totalPages <= 1) return;

    const prevBtn = document.createElement("button");
    prevBtn.className = "pagination-btn pagination-arrow";
    prevBtn.type = "button";
    prevBtn.append(createArrowIcon("previous"));
    prevBtn.disabled = currentPage === 1;
    prevBtn.setAttribute("aria-label", "Go to previous page");
    prevBtn.addEventListener("click", () => {
      currentPage -= 1;
      doSearch(false);
    });
    pagination.append(prevBtn);

    for (let page = 1; page <= totalPages; page += 1) {
      const pageBtn = document.createElement("button");
      pageBtn.className = "pagination-btn";
      pageBtn.type = "button";
      pageBtn.textContent = page;
      pageBtn.disabled = page === currentPage;
      pageBtn.classList.toggle("active", page === currentPage);
      pageBtn.setAttribute("aria-label", `Go to page ${page}`);
      if (page === currentPage) pageBtn.setAttribute("aria-current", "page");
      pageBtn.addEventListener("click", () => {
        currentPage = page;
        doSearch(false);
      });
      pagination.append(pageBtn);
    }

    const nextBtn = document.createElement("button");
    nextBtn.className = "pagination-btn pagination-arrow";
    nextBtn.type = "button";
    nextBtn.append(createArrowIcon("next"));
    nextBtn.disabled = currentPage === totalPages;
    nextBtn.setAttribute("aria-label", "Go to next page");
    nextBtn.addEventListener("click", () => {
      currentPage += 1;
      doSearch(false);
    });
    pagination.append(nextBtn);
  }

  function doSearch(resetPage = true) {
    if (resetPage) currentPage = 1;
    saveSearchState();

    const keyword = normalizeLower(searchInput.value);
    let matches = sortAccounts(getAccounts());

    if (selectedLabels.length) {
      matches = matches.filter(account => {
        const accountLabels = (account.labels || []).map(label => normalizeLower(label));
        return selectedLabels.every(label => accountLabels.includes(normalizeLower(label)));
      });
    }

    if (keyword) {
      matches = matches.filter(account => {
        const fields = [account.name, account.url, account.username, account.email, account.password, account.note, ...(account.labels || [])].join(" ").toLowerCase();
        return fields.includes(keyword);
      });
    }

    resultsSection.classList.remove("hidden");
    emptyState.classList.add("hidden");
    resultsList.innerHTML = "";

    if (!matches.length) {
      resultCount.textContent = "0 accounts found";
      pagination.innerHTML = "";
      const empty = document.createElement("div");
      empty.className = "empty-state";
      empty.textContent = "No matching accounts found.";
      resultsList.append(empty);
      return;
    }

    const totalPages = Math.ceil(matches.length / resultsPerPage);
    currentPage = Math.min(currentPage, totalPages);
    saveSearchState();

    resultCount.textContent = `${matches.length} account${matches.length === 1 ? "" : "s"} found`;
    matches.slice((currentPage - 1) * resultsPerPage, currentPage * resultsPerPage).forEach(account => {
      const card = document.createElement("article");
      card.className = "result-card";
      card.addEventListener("click", () => {
        window.location.href = `details.html?id=${encodeURIComponent(account.id)}`;
      });

      const icon = document.createElement("img");
      icon.className = "site-icon";
      setSiteIcon(icon, account);

      const info = document.createElement("div");
      const title = document.createElement("h3");
      title.textContent = account.name;
      const url = document.createElement("div");
      url.className = "result-url";
      url.textContent = account.url || "No URL";

      const labelsRow = document.createElement("div");
      labelsRow.className = "label-row";
      (account.labels || []).forEach(label => {
        const chip = document.createElement("span");
        chip.className = "label-chip";
        chip.textContent = label;
        labelsRow.append(chip);
      });

      info.append(title, url, labelsRow);

      const arrow = document.createElement("span");
      arrow.className = "result-arrow";
      arrow.textContent = "→";

      card.append(icon, info, arrow);
      resultsList.append(card);
    });

    renderPagination(matches.length);
  }

  searchBtn.addEventListener("click", doSearch);
  searchInput.addEventListener("keydown", e => {
    if (e.key === "Enter") doSearch();
  });
  searchInput.addEventListener("input", () => {
    saveSearchState();
    if (!searchInput.value && !selectedLabels.length) doSearch();
  });

  ensureKey().then(() => loadSettings()).then(() => loadAccounts()).then(() => {
    updateSearchSettings();
    restoreSearchState();
    renderLabelFilter();
    updateFilterToggle();
    doSearch(false);
  });
}
