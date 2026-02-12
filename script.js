(function () {
  "use strict";

  var ORDER_PHONE = "923183091985";
  var ORDER_CARD_SELECTOR = ".product-card, .home-range-card, .trending-slide";
  var STORAGE_KEYS = {
    orderPlaced: "olfiraOrderPlaced",
    reviews: "olfiraReviews",
    quickOrderItems: "olfiraQuickOrderItems",
    quickOrderCatalog: "olfiraQuickOrderCatalog"
  };

  function byId(id) {
    return document.getElementById(id);
  }

  function inputValue(id, shouldTrim) {
    var element = byId(id);
    if (!element) {
      return "";
    }
    var value = element.value || "";
    return shouldTrim === false ? value : value.trim();
  }

  function qsa(selector, root) {
    return Array.prototype.slice.call((root || document).querySelectorAll(selector));
  }

  function readStorage(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (error) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function parsePrice(priceText) {
    var digits = String(priceText || "").replace(/[^0-9]/g, "");
    return digits ? parseInt(digits, 10) : 0;
  }

  function openWhatsApp(phone, text) {
    var encoded = encodeURIComponent(text);
    var appUrl = "whatsapp://send?phone=" + phone + "&text=" + encoded;
    var webUrl = "https://wa.me/" + phone + "?text=" + encoded;

    window.location.href = appUrl;

    setTimeout(function () {
      if (document.visibilityState === "visible") {
        window.location.href = webUrl;
      }
    }, 900);
  }

  function saveToDatabase(path, payload) {
    try {
      if (!window.firebase || !firebase.database) {
        console.warn("Firebase SDK not available. Skipping DB write for:", path);
        return Promise.resolve(false);
      }

      var data = Object.assign(
        {
          createdAt: new Date().toISOString()
        },
        payload || {}
      );

      return firebase.database().ref(path).push(data).then(function () {
        return true;
      }).catch(function (error) {
        console.error("Firebase write failed for path:", path, error);
        return false;
      });
    } catch (error) {
      console.error("saveToDatabase runtime error for path:", path, error);
      return Promise.resolve(false);
    }
  }

  function saveThenOpenWhatsApp(path, payload, phone, text) {
    var timeoutMs = 1200;
    var timeoutPromise = new Promise(function (resolve) {
      setTimeout(function () {
        resolve(false);
      }, timeoutMs);
    });

    Promise.race([saveToDatabase(path, payload), timeoutPromise]).finally(function () {
      openWhatsApp(phone, text);
    });
  }

  function initLoader() {
    var loader = byId("siteLoader");

    if (!loader) {
      loader = document.createElement("div");
      loader.id = "siteLoader";
      loader.className = "site-loader";
      loader.innerHTML = '<div class="site-loader-spinner" aria-label="Loading"></div>';
      document.body.appendChild(loader);
    }

    requestAnimationFrame(function () {
      loader.classList.add("site-loader-visible");
    });

    function hideLoader() {
      if (!loader) {
        return;
      }
      loader.classList.add("site-loader-hidden");
      setTimeout(function () {
        if (loader && loader.parentNode) {
          loader.parentNode.removeChild(loader);
        }
      }, 420);
    }

    window.addEventListener("load", hideLoader);
    setTimeout(hideLoader, 900);
  }

  function initTrendingTicker() {
    var section = document.querySelector(".trending-section");
    if (!section) {
      return;
    }

    var track = section.querySelector(".trending-track");
    if (!track || !track.children.length) {
      
      return;
    }

    var originalMarkup = track.innerHTML;
    track.innerHTML += originalMarkup;

    var speed = 60;
    var offset = 0;
    var cycleWidth = 0;
    var rafId = 0;
    var previousTs = 0;

    function updateCycleWidth() {
      cycleWidth = track.scrollWidth / 2;
    }

    function animate(ts) {
      if (!previousTs) {
        previousTs = ts;
      }

      var deltaSeconds = (ts - previousTs) / 1000;
      previousTs = ts;
      offset += speed * deltaSeconds;

      if (cycleWidth > 0) {
        if (offset >= cycleWidth) {
          offset = offset % cycleWidth;
        }
        track.style.transform = "translateX(-" + offset + "px)";
      }

      rafId = window.requestAnimationFrame(animate);
    }

    function restart() {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
      }
      updateCycleWidth();
      previousTs = 0;
      rafId = window.requestAnimationFrame(animate);
    }

    window.addEventListener("resize", updateCycleWidth);
    restart();
  }

  function initMobileNav() {
    qsa(".secondary-nav").forEach(function (nav) {
      var navList = nav.querySelector("ul");
      if (!navList || nav.querySelector(".mobile-nav-toggle")) {
        return;
      }

      var toggle = document.createElement("button");
      toggle.className = "mobile-nav-toggle";
      toggle.type = "button";
      toggle.setAttribute("aria-label", "Toggle navigation");
      toggle.setAttribute("aria-expanded", "false");
      toggle.innerHTML = "<span></span><span></span><span></span>";
      nav.insertBefore(toggle, navList);

      toggle.addEventListener("click", function () {
        var open = !nav.classList.contains("mobile-open");
        nav.classList.toggle("mobile-open", open);
        toggle.setAttribute("aria-expanded", open ? "true" : "false");
      });

      qsa("a", navList).forEach(function (link) {
        link.addEventListener("click", function () {
          if (window.matchMedia("(max-width: 900px)").matches) {
            nav.classList.remove("mobile-open");
            toggle.setAttribute("aria-expanded", "false");
          }
        });
      });
    });
  }

  function initCheckoutRedirect() {
    var checkoutBtn = document.querySelector(".checkout-btn");
    if (!checkoutBtn) {
      return;
    }

    checkoutBtn.addEventListener("click", function () {
      localStorage.setItem(STORAGE_KEYS.orderPlaced, "true");
      window.location.href = "next.html";
    });
  }

  function initReviews() {
    var form = byId("reviewForm");
    var list = byId("reviewsList");
    var accessMessage = byId("reviewAccessMessage");

    if (!form) {
      return;
    }

    function getReviews() {
      return readStorage(STORAGE_KEYS.reviews, []);
    }

    function setReviews(items) {
      writeStorage(STORAGE_KEYS.reviews, items);
    }

    function renderReviews() {
      if (!list) {
        return;
      }

      var items = getReviews();
      list.innerHTML = "";

      if (!items.length) {
        var empty = document.createElement("p");
        empty.className = "review-empty";
        empty.textContent = "No reviews yet. Be the first to share your experience.";
        list.appendChild(empty);
        return;
      }

      items.forEach(function (item) {
        var card = document.createElement("article");
        card.className = "review-card";

        var head = document.createElement("div");
        head.className = "review-card-head";

        var name = document.createElement("h4");
        name.textContent = item.name;

        var rating = document.createElement("p");
        rating.className = "review-rating";
        rating.textContent = "Rating: " + item.rating + "/5";

        var product = document.createElement("p");
        product.className = "review-product";
        product.textContent = item.product;

        var text = document.createElement("p");
        text.className = "review-text";
        text.textContent = item.text;

        head.appendChild(name);
        head.appendChild(rating);
        card.appendChild(head);
        card.appendChild(product);
        card.appendChild(text);
        list.appendChild(card);
      });
    }

    var hasOrder = localStorage.getItem(STORAGE_KEYS.orderPlaced) === "true";
    if (!hasOrder) {
      form.style.display = "none";
      if (accessMessage) {
        accessMessage.textContent = "Please place an order first from Cart, then you can submit a review and rating.";
      }
    } else if (accessMessage) {
      accessMessage.textContent = "Order verified. You can submit your review.";
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var newReview = {
        name: inputValue("reviewName"),
        product: inputValue("reviewProduct", false),
        rating: inputValue("reviewRating", false),
        text: inputValue("reviewText")
      };

      if (!newReview.name || !newReview.product || !newReview.rating || !newReview.text) {
        return;
      }

      var items = getReviews();
      items.unshift(newReview);
      setReviews(items);
      saveToDatabase("reviews", newReview);
      form.reset();
      renderReviews();
    });

    renderReviews();
  }

  function initProductFilters() {
    var filterBox = byId("productFilterBox");
    var grid = byId("productLiveGrid");
    var resultText = byId("productResultText");

    if (!filterBox || !grid) {
      return;
    }

    var category = "all";
    var priceRange = "all";
    var cards = qsa(".live-product-card", grid);
    var categoryButtons = qsa("[data-filter-category]", filterBox);
    var priceButtons = qsa("[data-filter-price]", filterBox);

    function inPriceRange(price, rangeText) {
      if (rangeText === "all") {
        return true;
      }
      var parts = rangeText.split("-");
      if (parts.length !== 2) {
        return true;
      }
      var min = parseInt(parts[0], 10);
      var max = parseInt(parts[1], 10);
      return price >= min && price <= max;
    }

    function updateResultText(visible) {
      if (!resultText) {
        return;
      }
      var categoryLabel = category === "all" ? "all categories" : category;
      var priceLabel = priceRange === "all" ? "all prices" : priceRange;
      resultText.textContent = visible + " perfume(s) found for " + categoryLabel + " in " + priceLabel + ".";
    }

    function applyFilters() {
      var visible = 0;

      cards.forEach(function (card) {
        var cardCategory = card.getAttribute("data-category");
        var cardPrice = parseInt(card.getAttribute("data-price") || "0", 10);

        var okCategory = category === "all" || category === cardCategory;
        var okPrice = inPriceRange(cardPrice, priceRange);

        if (okCategory && okPrice) {
          card.style.display = "";
          visible += 1;
        } else {
          card.style.display = "none";
        }
      });

      updateResultText(visible);
    }

    categoryButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        category = btn.getAttribute("data-filter-category") || "all";
        categoryButtons.forEach(function (b) {
          b.classList.remove("active-chip");
        });
        btn.classList.add("active-chip");
        applyFilters();
      });
    });

    priceButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        priceRange = btn.getAttribute("data-filter-price") || "all";
        priceButtons.forEach(function (b) {
          b.classList.remove("active-chip");
        });
        btn.classList.add("active-chip");
        applyFilters();
      });
    });

    applyFilters();
  }

  function initAiRecommendation() {
    var form = byId("aiRecommendForm");
    var output = byId("aiSuggestionOutput");

    if (!form || !output) {
      return;
    }

    var catalog = {
      fresh: {
        light: { low: "Urban Musk (PKR 1,290)", mid: "Ocean Steel (PKR 1,750)", high: "Moonlight Pearl (PKR 2,790)" },
        medium: { low: "Blush Bloom (PKR 1,490)", mid: "Royal Amber Intense (PKR 2,450)", high: "Sultan Oud (PKR 2,990)" },
        strong: { low: "Oud Classic (PKR 1,500)", mid: "Desert Oud (PKR 2,200)", high: "Smash My Head (PKR 2,790)" }
      },
      romantic: {
        light: { low: "Blush Bloom (PKR 1,490)", mid: "Velvet Rose (PKR 1,890)", high: "Merry Me Bundle (PKR 4,490)" },
        medium: { low: "Living Floral (PKR 1,490)", mid: "Floral Duo (PKR 1,990)", high: "Luxury Discovery Set (PKR 22,000)" },
        strong: { low: "Lady Eve (PKR 1,550)", mid: "Gold Edition (PKR 1,890)", high: "Ambient Scented Candle Set (PKR 23,100)" }
      },
      bold: {
        light: { low: "Classic Starter Box (PKR 1,190)", mid: "Executive 5 Pack (PKR 1,790)", high: "Sultan Oud (PKR 2,990)" },
        medium: { low: "The Legend (PKR 1,390)", mid: "Catch 22 (PKR 1,990)", high: "Smash My Head (PKR 2,790)" },
        strong: { low: "Oud Classic (PKR 1,500)", mid: "Desert Oud (PKR 2,200)", high: "Merry Me Bundle (PKR 4,490)" }
      }
    };

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var mood = inputValue("aiMood", false);
      var strength = inputValue("aiStrength", false);
      var budget = inputValue("aiBudget", false);

      var recommendation = catalog[mood] && catalog[mood][strength] ? catalog[mood][strength][budget] : "No suggestion";
      output.textContent = "AI Suggestion: " + recommendation + ". You can explore this in Product page.";
    });
  }

  function initRangeScrollButtons() {
    var buttons = qsa(".range-scroll-btn");
    if (!buttons.length) {
      return;
    }

    function getSeedCards(container) {
      if (container._seedCards && container._seedCards.length) {
        return container._seedCards;
      }

      var cards = qsa(".home-range-card, .product-card", container);
      container._seedCards = cards.map(function (card) {
        return card.cloneNode(true);
      });
      container._seedIndex = 0;
      return container._seedCards;
    }

    function appendMoreCards(container) {
      var seedCards = getSeedCards(container);
      if (!seedCards.length) {
        return;
      }

      var viewportCount = window.matchMedia("(max-width: 900px)").matches ? 2 : 5;
      var addCount = Math.min(viewportCount, seedCards.length);

      for (var i = 0; i < addCount; i += 1) {
        var index = (container._seedIndex + i) % seedCards.length;
        var clone = seedCards[index].cloneNode(true);
        clone.setAttribute("data-generated-card", "true");
        container.appendChild(clone);
      }

      container._seedIndex = (container._seedIndex + addCount) % seedCards.length;
    }

    buttons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var targetId = btn.getAttribute("data-scroll-target");
        var direction = btn.getAttribute("data-scroll-dir");
        if (!targetId || !direction) {
          return;
        }

        var container = byId(targetId);
        if (!container) {
          return;
        }

        if (direction === "right") {
          var nearEnd = container.scrollLeft + container.clientWidth >= container.scrollWidth - 12;
          if (nearEnd) {
            appendMoreCards(container);
          }
        }

        var shift = Math.max(container.clientWidth * 0.9, 260);
        container.scrollBy({
          left: direction === "left" ? -shift : shift,
          behavior: "smooth"
        });
      });
    });
  }

  function getCardInfo(card) {
    var heading = card.querySelector("h3");
    var image = card.querySelector("img");
    var priceNode = card.querySelector(".price, .home-range-price");

    var name = heading ? heading.textContent.trim() : "";
    if (!name && image) {
      name = (image.getAttribute("alt") || "").trim();
    }
    if (!name) {
      name = "Selected Product";
    }

    return {
      name: name,
      price: priceNode ? priceNode.textContent.trim() : "Price on request",
      image: image ? (image.getAttribute("src") || "").trim() : ""
    };
  }

  function getQuickOrderItems() {
    return readStorage(STORAGE_KEYS.quickOrderItems, []);
  }

  function setQuickOrderItems(items) {
    writeStorage(STORAGE_KEYS.quickOrderItems, items);
  }

  function getQuickOrderCatalog() {
    return readStorage(STORAGE_KEYS.quickOrderCatalog, []);
  }

  function setQuickOrderCatalog(items) {
    writeStorage(STORAGE_KEYS.quickOrderCatalog, items);
  }

  function initQuickOrderFromCards() {
    var cards = qsa(ORDER_CARD_SELECTOR);
    if (!cards.length) {
      return;
    }

    var existingCatalog = getQuickOrderCatalog();
    var map = {};

    existingCatalog.forEach(function (item) {
      map[item.name] = item;
    });

    cards.forEach(function (card) {
      card.classList.add("order-card-clickable");
      card.setAttribute("title", "Click to open order page");

      var info = getCardInfo(card);
      if (!map[info.name]) {
        map[info.name] = {
          name: info.name,
          price: info.price,
          image: info.image
        };
      }
    });

    var catalog = Object.keys(map).map(function (key) {
      return map[key];
    });
    setQuickOrderCatalog(catalog);

    document.addEventListener("click", function (event) {
      var blockClick = event.target.closest(
        "a, button, input, select, textarea, label, .range-scroll-btn, .range-add-btn, .filter-chip, .mobile-nav-toggle"
      );
      if (blockClick) {
        return;
      }

      var card = event.target.closest(ORDER_CARD_SELECTOR);
      if (!card) {
        return;
      }

      var info = getCardInfo(card);
      var items = getQuickOrderItems();
      var existing = items.find(function (item) {
        return item.name === info.name;
      });

      if (existing) {
        existing.qty += 1;
      } else {
        items.push({
          name: info.name,
          price: info.price,
          qty: 1,
          image: info.image
        });
      }

      setQuickOrderItems(items);
      window.location.href = "order.html";
    });
  }

  function initOrderBuilderPage() {
    if (!byId("orderBuilderPage")) {
      return;
    }

    var selectedList = byId("orderSelectedList");
    var selectedCount = byId("orderSelectedCount");
    var selectedTotal = byId("orderSelectedTotal");
    var catalogList = byId("orderCatalogList");
    var addCustomBtn = byId("orderAddCustomBtn");
    var customName = byId("orderCustomName");
    var customPrice = byId("orderCustomPrice");
    var clearBtn = byId("orderClearBtn");
    var orderNowBtn = byId("orderNowBtn");
    var notice = byId("orderConfirmNotice");

    function showNotice(text, isError) {
      if (!notice) {
        return;
      }

      notice.classList.remove(
        "hidden",
        "border-[#8f2d2d]",
        "bg-[#fff1f1]",
        "text-[#8f2d2d]",
        "border-[#3f6d2a]",
        "bg-[#f2f9ef]",
        "text-[#2f5a20]"
      );

      if (isError) {
        notice.classList.add("border-[#8f2d2d]", "bg-[#fff1f1]", "text-[#8f2d2d]");
      } else {
        notice.classList.add("border-[#3f6d2a]", "bg-[#f2f9ef]", "text-[#2f5a20]");
      }

      notice.textContent = text;
    }

    function renderSelectedItems() {
      var items = getQuickOrderItems();
      var totalQty = 0;
      var totalAmount = 0;

      if (selectedList) {
        selectedList.innerHTML = "";
      }

      if (!items.length && selectedList) {
        selectedList.innerHTML = '<p class="text-sm text-[#4a3b22]">No product selected yet. Click any product to add.</p>';
      }

      items.forEach(function (item, index) {
        totalQty += item.qty;
        totalAmount += parsePrice(item.price) * item.qty;

        if (!selectedList) {
          return;
        }

        var row = document.createElement("div");
        row.className = "flex items-center justify-between gap-3 rounded-lg border border-[#decfae] bg-[#fffef9] p-3";
        row.innerHTML = [
          '<div class="min-w-0">',
          '  <p class="font-semibold text-[#1f170e] truncate">' + item.name + "</p>",
          '  <p class="text-sm text-[#5a4d35]">' + item.price + " x " + item.qty + "</p>",
          "</div>",
          '<div class="flex items-center gap-1">',
          '  <button type="button" class="h-8 w-8 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-item-action="dec" data-order-item-index="' + index + '">-</button>',
          '  <button type="button" class="h-8 px-2 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-item-action="remove" data-order-item-index="' + index + '">Remove</button>',
          '  <button type="button" class="h-8 w-8 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-item-action="inc" data-order-item-index="' + index + '">+</button>',
          "</div>"
        ].join("");
        selectedList.appendChild(row);
      });

      if (selectedCount) {
        selectedCount.textContent = String(totalQty);
      }

      if (selectedTotal) {
        selectedTotal.textContent = "PKR " + totalAmount.toLocaleString();
      }
    }

    function renderCatalog() {
      if (!catalogList) {
        return;
      }

      var catalog = getQuickOrderCatalog();
      catalogList.innerHTML = "";

      if (!catalog.length) {
        catalogList.innerHTML = '<p class="text-sm text-[#4a3b22]">No catalog items found yet.</p>';
        return;
      }

      catalog.forEach(function (item, index) {
        var row = document.createElement("div");
        row.className = "flex items-center justify-between gap-3 rounded-lg border border-[#decfae] bg-[#fffef9] p-3";
        row.innerHTML = [
          '<div class="min-w-0">',
          '  <p class="font-semibold text-[#1f170e] truncate">' + item.name + "</p>",
          '  <p class="text-sm text-[#5a4d35]">' + item.price + "</p>",
          "</div>",
          '<button type="button" class="h-8 px-3 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-catalog-add="' + index + '">Add</button>'
        ].join("");
        catalogList.appendChild(row);
      });
    }

    document.addEventListener("click", function (event) {
      var actionBtn = event.target.closest("[data-order-item-action]");
      if (actionBtn) {
        var action = actionBtn.getAttribute("data-order-item-action");
        var index = parseInt(actionBtn.getAttribute("data-order-item-index") || "-1", 10);
        var items = getQuickOrderItems();

        if (index < 0 || index >= items.length) {
          return;
        }

        if (action === "inc") {
          items[index].qty += 1;
        } else if (action === "dec") {
          items[index].qty -= 1;
          if (items[index].qty <= 0) {
            items.splice(index, 1);
          }
        } else if (action === "remove") {
          items.splice(index, 1);
        }

        setQuickOrderItems(items);
        renderSelectedItems();
        return;
      }

      var addBtn = event.target.closest("[data-order-catalog-add]");
      if (!addBtn) {
        return;
      }

      var addIndex = parseInt(addBtn.getAttribute("data-order-catalog-add") || "-1", 10);
      var catalog = getQuickOrderCatalog();
      if (addIndex < 0 || addIndex >= catalog.length) {
        return;
      }

      var selected = getQuickOrderItems();
      var picked = catalog[addIndex];
      var existing = selected.find(function (item) {
        return item.name === picked.name;
      });

      if (existing) {
        existing.qty += 1;
      } else {
        selected.push({
          name: picked.name,
          price: picked.price,
          qty: 1,
          image: picked.image || ""
        });
      }

      setQuickOrderItems(selected);
      renderSelectedItems();
    });

    if (addCustomBtn) {
      addCustomBtn.addEventListener("click", function () {
        var name = customName ? customName.value.trim() : "";
        var price = customPrice ? customPrice.value.trim() : "";

        if (!name || !price) {
          return;
        }

        var itemPrice = "PKR " + parsePrice(price).toLocaleString();
        var selected = getQuickOrderItems();
        var existing = selected.find(function (item) {
          return item.name === name;
        });

        if (existing) {
          existing.qty += 1;
        } else {
          selected.push({ name: name, price: itemPrice, qty: 1, image: "" });
        }
        setQuickOrderItems(selected);

        var catalog = getQuickOrderCatalog();
        if (!catalog.find(function (item) { return item.name === name; })) {
          catalog.push({ name: name, price: itemPrice, image: "" });
          setQuickOrderCatalog(catalog);
          renderCatalog();
        }

        if (customName) {
          customName.value = "";
        }
        if (customPrice) {
          customPrice.value = "";
        }

        renderSelectedItems();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        setQuickOrderItems([]);
        renderSelectedItems();
      });
    }

    if (orderNowBtn) {
      orderNowBtn.addEventListener("click", function () {
        var items = getQuickOrderItems();
        if (!items.length) {
          showNotice("Please add at least one product before confirming.", true);
          return;
        }

        var customerName = inputValue("orderFinalName");
        var customerPhone = inputValue("orderFinalPhone");
        var customerAddress = inputValue("orderFinalAddress");
        var customerMessage = inputValue("orderFinalMessage");

        if (!customerName || !customerPhone || !customerAddress) {
          showNotice("Please fill Name, Phone and Address.", true);
          return;
        }

        var lines = items.map(function (item, idx) {
          return (idx + 1) + ". " + item.name + " | " + item.price + " | Qty: " + item.qty;
        }).join("\n");

        var message = [
          "New Confirmed Multi-Product Order",
          "Name: " + customerName,
          "Phone: " + customerPhone,
          "Address: " + customerAddress,
          "Message: " + (customerMessage || "No extra message"),
          "Items:",
          lines
        ].join("\n");

        var orderPayload = {
          name: customerName,
          phone: customerPhone,
          address: customerAddress,
          note: customerMessage || "",
          items: items
        };

        saveThenOpenWhatsApp("orders", orderPayload, ORDER_PHONE, message);
        localStorage.setItem(STORAGE_KEYS.orderPlaced, "true");
        showNotice("Order confirmed.", false);
      });
    }

    renderSelectedItems();
    renderCatalog();
  }

  function initContactForm() {
    var form = byId("contactForm");
    if (!form) {
      return;
    }

    form.addEventListener("submit", function (event) {
      event.preventDefault();

      var name = inputValue("name");
      var phone = inputValue("phone");
      var email = inputValue("email");
      var address = inputValue("address");
      var subject = inputValue("subject");
      var orderDetails = inputValue("orderDetails");
      var note = inputValue("message");

      if (!name || !email || !address || !orderDetails || !note) {
        return;
      }

      var text = [
        "New Order Support Request",
        "Name: " + name,
        "Phone: " + (phone || "Not provided"),
        "Gmail/Email: " + email,
        "Address: " + address,
        "Subject: " + subject,
        "Order Details: " + orderDetails,
        "Note: " + note
      ].join("\n");

      var contactPayload = {
        name: name,
        phone: phone || "",
        email: email,
        address: address,
        subject: subject,
        orderDetails: orderDetails,
        note: note
      };

      saveThenOpenWhatsApp("contactRequests", contactPayload, ORDER_PHONE, text);
    });
  }

  initLoader();
  initTrendingTicker();
  initMobileNav();
  initCheckoutRedirect();
  initReviews();
  initProductFilters();
  initAiRecommendation();
  initRangeScrollButtons();
  initQuickOrderFromCards();
  initOrderBuilderPage();
  initContactForm();
})();
