const ITEMS_PER_PAGE = 5;
let currentPage = 1;
let currentFeed = null;
let allItems = [];
let feedTitle = "";
let isDarkMode = false;

// Feed cache to store loaded feeds
const feedCache = new Map();

// Handlebars helper for date formatting
Handlebars.registerHelper("formatDate", (dateString) => {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
});

const template = Handlebars.compile(
  document.getElementById("feed-item-template").innerHTML
);

const feedContainer = document.querySelector(".row-cols-1");
const loadingAlert = document.querySelector(".alert-secondary");
const errorAlert = document.querySelector(".alert-danger");
const pagination = document.querySelector(".pagination");
const paginationSection = document.getElementById("pagination-section");
const currentFeedTitle = document.getElementById("current-feed-title");

function showLoading(isRefreshing = false) {
  if (isRefreshing) {
    refreshSpinner.classList.remove("visually-hidden");
  } else {
    loadingAlert.classList.remove("visually-hidden");
    errorAlert.classList.add("visually-hidden");
    feedContainer.innerHTML = "";
  }
}

function hideLoading(isRefreshing = false) {
  if (isRefreshing) {
    refreshSpinner.classList.add("visually-hidden");
  } else {
    loadingAlert.classList.add("visually-hidden");
  }
}

function showError(message, feedUrl) {
  hideLoading();
  errorAlert.classList.remove("visually-hidden");
  errorAlert.querySelector("h5").nextSibling.textContent = message;
  const openFeedLink = errorAlert.querySelector("a");
  openFeedLink.href = feedUrl;
  openFeedLink.textContent = `Open ${feedUrl} in a new tab`;
}

function hideError() {
  errorAlert.classList.add("visually-hidden");
}

function updateFeedTitle(title) {
  currentFeedTitle.textContent = title;
  currentFeedTitle.classList.remove("visually-hidden");
}

function isValidFeedUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

function updatePagination(totalPages) {
  const paginationList = document.querySelector(".pagination");
  // Keep only the Previous and Next buttons
  const prevButton = paginationList.firstElementChild;
  const nextButton = paginationList.lastElementChild;

  // Clear existing page numbers
  while (paginationList.children.length > 2) {
    paginationList.removeChild(paginationList.children[1]);
  }

  // Update Previous button state
  prevButton.classList.toggle("disabled", currentPage === 1);

  // Add page numbers
  for (let i = 1; i <= totalPages; i++) {
    const li = document.createElement("li");
    li.className = `page-item${currentPage === i ? " active" : ""}`;

    const a = document.createElement("a");
    a.className = "page-link";
    a.href = "#";
    a.textContent = i;

    a.addEventListener("click", (e) => {
      e.preventDefault();
      currentPage = i;
      renderFeedItems(allItems);
    });

    li.appendChild(a);
    paginationList.insertBefore(li, nextButton);
  }

  // Update Next button state
  nextButton.classList.toggle("disabled", currentPage === totalPages);
}

async function renderFeedItems(items) {
  feedContainer.classList.add("fade-out");

  await new Promise((resolve) => setTimeout(resolve, 300));

  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = startIndex + ITEMS_PER_PAGE;
  const itemsToShow = items.slice(startIndex, endIndex);

  const html = itemsToShow.map((item) => template(item)).join("");
  feedContainer.innerHTML = html;

  const totalPages = Math.ceil(items.length / ITEMS_PER_PAGE);
  updatePagination(totalPages);

  feedContainer.classList.remove("fade-out");
  paginationSection.classList.remove("visually-hidden");
}

// Function to fetch and parse RSS feed
async function fetchFeed(url, isRefreshing = false) {
  paginationSection.classList.add("visually-hidden");
  currentFeedTitle.classList.add("visually-hidden");
  hideError(); // Hide any existing error when fetching new feed

  if (!isValidFeedUrl(url)) {
    showError("Invalid feed URL", url);
    return;
  }

  // Check if feed is in cache and not refreshing
  if (feedCache.has(url) && !isRefreshing) {
    const cachedData = feedCache.get(url);
    feedTitle = cachedData.title;
    allItems = cachedData.items;
    currentPage = 1;
    updateFeedTitle(feedTitle);
    await renderFeedItems(allItems);
    return;
  }

  showLoading(isRefreshing);

  const xhr = new XMLHttpRequest();

  xhr.open("GET", url, true);
  xhr.setRequestHeader("Accept", "application/json");

  xhr.timeout = 10000;

  // Handle response
  xhr.onload = function () {
    if (xhr.status === 200) {
      try {
        const response = JSON.parse(xhr.responseText);

        // Process feed items with raw HTML content
        const processedItems = response.items.map((item) => {
          const tempDiv = document.createElement("div");
          tempDiv.innerHTML = item.description || "";

          const text = tempDiv.textContent || tempDiv.innerText;
          const maxLength = 300;
          const truncatedText =
            text.length > maxLength
              ? text.substring(0, maxLength) + "..."
              : text;

          return {
            title: item.title,
            description: truncatedText,
            link: item.link,
            pubDate: item.pubDate,
            thumbnail: item.thumbnail || null,
            guid: item.guid || item.link,
          };
        });

        // Cache the feed data
        feedCache.set(url, {
          title: response.feed.title,
          items: processedItems,
        });

        feedTitle = response.feed.title;
        allItems = processedItems;
        currentPage = 1;
        updateFeedTitle(feedTitle);
        hideLoading(isRefreshing);
        renderFeedItems(allItems);
      } catch (error) {
        showError("Error parsing feed data", url);
      }
    } else {
      showError(`Server returned ${xhr.status}`, url);
    }
  };

  xhr.onerror = function () {
    showError("Network error occurred", url);
  };

  xhr.ontimeout = function () {
    showError("Request timed out", url);
  };

  try {
    xhr.send();
  } catch (error) {
    showError(`Error sending request: ${error.message}`, url);
  }
}

// Update event listeners for feed buttons
document.querySelectorAll(".btn-group .btn").forEach((button) => {
  button.addEventListener("click", (e) => {
    e.preventDefault();
    const url = e.target.dataset.url;
    currentFeed = url;

    // Update button states
    document.querySelectorAll(".btn-group .btn").forEach((btn) => {
      btn.classList.remove("btn-primary");
      btn.classList.add("btn-outline-secondary");
    });
    e.target.classList.remove("btn-outline-secondary");
    e.target.classList.add("btn-primary");

    fetchFeed(url, false);
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const firstFeedButton = document.querySelector(".btn-group .btn");
  if (firstFeedButton) {
    firstFeedButton.classList.remove("btn-outline-secondary");
    firstFeedButton.classList.add("btn-primary");

    const url = firstFeedButton.dataset.url;
    currentFeed = url;
    fetchFeed(url);
  }

  // Add smooth scrolling
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener("click", function (e) {
      e.preventDefault();
      document.querySelector(this.getAttribute("href")).scrollIntoView({
        behavior: "smooth",
      });
    });
  });
});

document.querySelector(".pagination").addEventListener("click", (e) => {
  e.preventDefault();
  const target = e.target.closest(".page-link");
  if (!target) return;

  const totalPages = Math.ceil(allItems.length / ITEMS_PER_PAGE);

  if (target.getAttribute("aria-label") === "Previous" && currentPage > 1) {
    currentPage--;
    renderFeedItems(allItems);
  } else if (
    target.getAttribute("aria-label") === "Next" &&
    currentPage < totalPages
  ) {
    currentPage++;
    renderFeedItems(allItems);
  }
});
