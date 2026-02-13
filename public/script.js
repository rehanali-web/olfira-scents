(function () {
  "use strict";

  var ORDER_PHONE = "923183091985";
  var PRODUCT_CARD_SELECTOR = ".product-card, .home-range-card, .trending-slide";
  var STORAGE_KEYS = {
    ordered: "olfiraOrderPlaced",
    reviews: "olfiraReviews",
    items: "olfiraQuickOrderItems",
    catalog: "olfiraQuickOrderCatalog"
  };

  function getById(id) {
    return document.getElementById(id);
  }

  function getAll(selector, root) {
    var parent = root || document;
    return parent.querySelectorAll(selector);
  }

  function getText(el) {
    if (!el) return "";
    return (el.textContent || "").trim();
  }

  function getInput(id, keepSpaces) {
    var el = getById(id);
    var value = el ? (el.value || "") : "";
    return keepSpaces ? value : value.trim();
  }

  function toNumber(value) {
    var clean = String(value || "").replace(/[^\d]/g, "");
    if (!clean) return 0;
    return parseInt(clean, 10);
  }

  function loadStorage(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function saveStorage(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function getItems() {
    return loadStorage(STORAGE_KEYS.items, []);
  }

  function setItems(items) {
    saveStorage(STORAGE_KEYS.items, items);
  }

  function getCatalog() {
    return loadStorage(STORAGE_KEYS.catalog, []);
  }

  function setCatalog(catalog) {
    saveStorage(STORAGE_KEYS.catalog, catalog);
  }

  function openWhatsApp(phone, message) {
    var encoded = encodeURIComponent(message);
    window.location.href = "whatsapp://send?phone=" + phone + "&text=" + encoded;
    setTimeout(function () {
      if (document.visibilityState === "visible") {
        window.location.href = "https://wa.me/" + phone + "?text=" + encoded;
      }
    }, 900);
  }

  function saveFirebase(path, data, done) {
    if (!window.firebase || !firebase.database) {
      if (done) done(false);
      return;
    }

    var payload = {};
    var key;
    for (key in data) payload[key] = data[key];
    payload.createdAt = new Date().toISOString();

    firebase.database().ref(path).push(payload, function (error) {
      if (done) done(!error);
    });
  }

  function saveThenWhatsApp(path, data, phone, message) {
    var opened = false;

    function go() {
      if (opened) return;
      opened = true;
      openWhatsApp(phone, message);
    }

    saveFirebase(path, data, function () {
      go();
    });

    setTimeout(function () {
      go();
    }, 1200);
  }

  function readCard(card) {
    var title = getText(card.querySelector("h3"));
    var img = card.querySelector("img");
    var alt = img ? (img.getAttribute("alt") || "").trim() : "";
    var price = getText(card.querySelector(".price, .home-range-price"));

    if (!title) title = alt || "Selected Product";
    if (!price) price = "Price on request";

    return {
      name: title,
      price: price,
      image: img ? (img.getAttribute("src") || "").trim() : ""
    };
  }

  function addItem(item) {
    var items = getItems();
    var i;
    var found = false;

    for (i = 0; i < items.length; i++) {
      if (items[i].name === item.name) {
        items[i].qty += 1;
        found = true;
        break;
      }
    }

    if (!found) {
      items.push({
        name: item.name,
        price: item.price,
        qty: 1,
        image: item.image || ""
      });
    }

    setItems(items);
  }

  function initMobileNav() {
    var navs = getAll(".secondary-nav");
    var i;

    for (i = 0; i < navs.length; i++) {
      (function (nav) {
        var ul = nav.querySelector("ul");
        if (!ul) return;
        if (nav.querySelector(".mobile-nav-toggle")) return;

        var toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "mobile-nav-toggle";
        toggle.setAttribute("aria-label", "Toggle navigation");
        toggle.setAttribute("aria-expanded", "false");
        toggle.innerHTML = "<span></span><span></span><span></span>";
        nav.insertBefore(toggle, ul);

        function setOpen(isOpen) {
          nav.classList.toggle("mobile-open", isOpen);
          toggle.setAttribute("aria-expanded", isOpen ? "true" : "false");
        }

        toggle.addEventListener("click", function () {
          setOpen(!nav.classList.contains("mobile-open"));
        });

        document.addEventListener("click", function (e) {
          if (!nav.classList.contains("mobile-open")) return;
          if (nav.contains(e.target)) return;
          setOpen(false);
        });

        var links = getAll("a", ul);
        var j;
        for (j = 0; j < links.length; j++) {
          links[j].addEventListener("click", function () {
            if (!window.matchMedia("(max-width: 900px)").matches) return;
            setOpen(false);
          });
        }
      })(navs[i]);
    }
  }

  function initTrendingTicker() {
    var section = document.querySelector(".trending-section");
    if (!section) return;

    var track = section.querySelector(".trending-track");
    if (!track || !track.children.length) return;
    if (track.getAttribute("data-ticker-ready") === "true") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    var originalMarkup = track.innerHTML;
    track.innerHTML += originalMarkup;
    track.setAttribute("data-ticker-ready", "true");

    var speed = 62;
    var offset = 0;
    var cycleWidth = 0;
    var rafId = 0;
    var prevTs = 0;
    var paused = false;

    function updateCycleWidth() {
      cycleWidth = track.scrollWidth / 2;
    }

    function animate(ts) {
      if (paused) {
        prevTs = ts;
        rafId = window.requestAnimationFrame(animate);
        return;
      }

      if (!prevTs) prevTs = ts;
      var dt = (ts - prevTs) / 1000;
      prevTs = ts;
      offset += speed * dt;

      if (cycleWidth > 0 && offset >= cycleWidth) {
        offset = offset % cycleWidth;
      }

      track.style.transform = "translateX(-" + offset + "px)";
      rafId = window.requestAnimationFrame(animate);
    }

    section.addEventListener("mouseenter", function () {
      paused = true;
    });
    section.addEventListener("mouseleave", function () {
      paused = false;
    });

    window.addEventListener("resize", updateCycleWidth);
    updateCycleWidth();
    rafId = window.requestAnimationFrame(animate);
  }


  function initCheckout() {
    var checkoutBtn = document.querySelector(".checkout-btn");
    if (!checkoutBtn) return;

    checkoutBtn.addEventListener("click", function () {
      localStorage.setItem(STORAGE_KEYS.ordered, "true");
      window.location.href = "next.html";
    });
  }

  function initAIRecommend() {
    var form = getById("aiRecommendForm");
    var output = getById("aiSuggestionOutput");
    if (!form || !output) return;

    var data = {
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

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var mood = getInput("aiMood", true);
      var strength = getInput("aiStrength", true);
      var budget = getInput("aiBudget", true);
      var result = "No suggestion";

      if (data[mood] && data[mood][strength] && data[mood][strength][budget]) {
        result = data[mood][strength][budget];
      }

      output.textContent = "AI Suggestion: " + result + ". You can explore this in Product page.";
    });
  }

  function initReviews() {
    var form = getById("reviewForm");
    var list = getById("reviewsList");
    var access = getById("reviewAccessMessage");
    if (!form) return;

    function getReviews() {
      return loadStorage(STORAGE_KEYS.reviews, []);
    }

    function setReviews(items) {
      saveStorage(STORAGE_KEYS.reviews, items);
    }

    function render() {
      if (!list) return;
      var items = getReviews();
      var html = "";
      var i;

      if (!items.length) {
        list.innerHTML = '<p class="review-empty">No reviews yet. Be the first to share your experience.</p>';
        return;
      }

      for (i = 0; i < items.length; i++) {
        html += '<article class="review-card">';
        html += '<div class="review-card-head"><h4>' + items[i].name + '</h4><p class="review-rating">Rating: ' + items[i].rating + "/5</p></div>";
        html += '<p class="review-product">' + items[i].product + "</p>";
        html += '<p class="review-text">' + items[i].text + "</p>";
        html += "</article>";
      }

      list.innerHTML = html;
    }

    if (localStorage.getItem(STORAGE_KEYS.ordered) !== "true") {
      form.style.display = "none";
      if (access) access.textContent = "Please place an order first from Cart, then you can submit a review and rating.";
    } else {
      if (access) access.textContent = "Order verified. You can submit your review.";
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var review = {
        name: getInput("reviewName"),
        product: getInput("reviewProduct", true),
        rating: getInput("reviewRating", true),
        text: getInput("reviewText")
      };

      if (!review.name || !review.product || !review.rating || !review.text) return;

      var reviews = getReviews();
      reviews.unshift(review);
      setReviews(reviews);
      saveFirebase("reviews", review);
      form.reset();
      render();
    });

    render();
  }

  function initQuickOrderCards() {
    var cards = getAll(PRODUCT_CARD_SELECTOR);
    if (!cards.length) return;

    var catalog = getCatalog();
    var i;
    var j;
    var info;
    var exists;

    for (i = 0; i < cards.length; i++) {
      cards[i].classList.add("order-card-clickable");
      cards[i].setAttribute("title", "Click to open order page");
      info = readCard(cards[i]);

      exists = false;
      for (j = 0; j < catalog.length; j++) {
        if (catalog[j].name === info.name) {
          exists = true;
          break;
        }
      }

      if (!exists) catalog.push(info);
    }

    setCatalog(catalog);

    document.addEventListener("click", function (e) {
      var ignore = e.target.closest("a, button, input, select, textarea, label, .range-add-btn, .filter-chip");
      if (ignore) return;

      var card = e.target.closest(PRODUCT_CARD_SELECTOR);
      if (!card) return;

      addItem(readCard(card));
      window.location.href = "order.html";
    });
  }

  function initOrderBuilder() {
    if (!getById("orderBuilderPage")) return;

    var selectedList = getById("orderSelectedList");
    var selectedCount = getById("orderSelectedCount");
    var selectedTotal = getById("orderSelectedTotal");
    var catalogList = getById("orderCatalogList");
    var notice = getById("orderConfirmNotice");

    function showNotice(message, isError) {
      if (!notice) return;

      notice.classList.remove("hidden");
      notice.classList.remove("border-[#8f2d2d]", "bg-[#fff1f1]", "text-[#8f2d2d]");
      notice.classList.remove("border-[#3f6d2a]", "bg-[#f2f9ef]", "text-[#2f5a20]");

      if (isError) {
        notice.classList.add("border-[#8f2d2d]", "bg-[#fff1f1]", "text-[#8f2d2d]");
      } else {
        notice.classList.add("border-[#3f6d2a]", "bg-[#f2f9ef]", "text-[#2f5a20]");
      }

      notice.textContent = message;
    }

    function renderSelected() {
      var items = getItems();
      var html = "";
      var totalQty = 0;
      var totalPrice = 0;
      var i;

      if (selectedList) {
        if (!items.length) {
          selectedList.innerHTML = '<p class="text-sm text-[#4a3b22]">No product selected yet. Click any product to add.</p>';
        } else {
          for (i = 0; i < items.length; i++) {
            totalQty += items[i].qty;
            totalPrice += toNumber(items[i].price) * items[i].qty;

            html += '<div class="flex items-center justify-between gap-3 rounded-lg border border-[#decfae] bg-[#fffef9] p-3">';
            html += '<div class="min-w-0">';
            html += '<p class="font-semibold text-[#1f170e] truncate">' + items[i].name + "</p>";
            html += '<p class="text-sm text-[#5a4d35]">' + items[i].price + " x " + items[i].qty + "</p>";
            html += "</div>";
            html += '<div class="flex items-center gap-1">';
            html += '<button type="button" class="h-8 w-8 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-item-action="dec" data-order-item-index="' + i + '">-</button>';
            html += '<button type="button" class="h-8 px-2 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-item-action="remove" data-order-item-index="' + i + '">Remove</button>';
            html += '<button type="button" class="h-8 w-8 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-item-action="inc" data-order-item-index="' + i + '">+</button>';
            html += "</div>";
            html += "</div>";
          }
          selectedList.innerHTML = html;
        }
      }

      if (!items.length) {
        totalQty = 0;
        totalPrice = 0;
      }

      if (selectedCount) selectedCount.textContent = String(totalQty || countQty(items));
      if (selectedTotal) selectedTotal.textContent = "PKR " + (totalPrice || countPrice(items)).toLocaleString();
    }

    function countQty(items) {
      var qty = 0;
      var i;
      for (i = 0; i < items.length; i++) qty += items[i].qty;
      return qty;
    }

    function countPrice(items) {
      var total = 0;
      var i;
      for (i = 0; i < items.length; i++) total += toNumber(items[i].price) * items[i].qty;
      return total;
    }

    function renderCatalog() {
      if (!catalogList) return;

      var catalog = getCatalog();
      var html = "";
      var i;

      if (!catalog.length) {
        catalogList.innerHTML = '<p class="text-sm text-[#4a3b22]">No catalog items found yet.</p>';
        return;
      }

      for (i = 0; i < catalog.length; i++) {
        html += '<div class="flex items-center justify-between gap-3 rounded-lg border border-[#decfae] bg-[#fffef9] p-3">';
        html += '<div class="min-w-0">';
        html += '<p class="font-semibold text-[#1f170e] truncate">' + catalog[i].name + "</p>";
        html += '<p class="text-sm text-[#5a4d35]">' + catalog[i].price + "</p>";
        html += "</div>";
        html += '<button type="button" class="h-8 px-3 rounded-md border border-[#d7c49b] text-[#2e2415]" data-order-catalog-add="' + i + '">Add</button>';
        html += "</div>";
      }

      catalogList.innerHTML = html;
    }

    document.addEventListener("click", function (e) {
      var actionBtn = e.target.closest("[data-order-item-action]");
      if (actionBtn) {
        var items = getItems();
        var index = parseInt(actionBtn.getAttribute("data-order-item-index") || "-1", 10);
        var action = actionBtn.getAttribute("data-order-item-action");

        if (index < 0 || index >= items.length) return;

        if (action === "inc") {
          items[index].qty += 1;
        } else if (action === "dec") {
          items[index].qty -= 1;
          if (items[index].qty <= 0) items.splice(index, 1);
        } else if (action === "remove") {
          items.splice(index, 1);
        }

        setItems(items);
        renderSelected();
        return;
      }

      var addBtn = e.target.closest("[data-order-catalog-add]");
      if (!addBtn) return;

      var catalogIndex = parseInt(addBtn.getAttribute("data-order-catalog-add") || "-1", 10);
      var catalog = getCatalog();
      if (catalogIndex < 0 || catalogIndex >= catalog.length) return;

      addItem(catalog[catalogIndex]);
      renderSelected();
    });

    var customBtn = getById("orderAddCustomBtn");
    if (customBtn) {
      customBtn.addEventListener("click", function () {
        var name = getInput("orderCustomName");
        var rawPrice = getInput("orderCustomPrice");
        if (!name || !rawPrice) return;

        var formattedPrice = "PKR " + toNumber(rawPrice).toLocaleString();
        addItem({ name: name, price: formattedPrice, image: "" });

        var catalog = getCatalog();
        var i;
        var exists = false;
        for (i = 0; i < catalog.length; i++) {
          if (catalog[i].name === name) {
            exists = true;
            break;
          }
        }

        if (!exists) {
          catalog.push({ name: name, price: formattedPrice, image: "" });
          setCatalog(catalog);
          renderCatalog();
        }

        var customName = getById("orderCustomName");
        var customPrice = getById("orderCustomPrice");
        if (customName) customName.value = "";
        if (customPrice) customPrice.value = "";

        renderSelected();
      });
    }

    var clearBtn = getById("orderClearBtn");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        setItems([]);
        renderSelected();
      });
    }

    var orderBtn = getById("orderNowBtn");
    if (orderBtn) {
      orderBtn.addEventListener("click", function () {
        var items = getItems();
        if (!items.length) {
          showNotice("Please add at least one product before confirming.", true);
          return;
        }

        var name = getInput("orderFinalName");
        var phone = getInput("orderFinalPhone");
        var address = getInput("orderFinalAddress");
        var note = getInput("orderFinalMessage");

        if (!name || !phone || !address) {
          showNotice("Please fill Name, Phone and Address.", true);
          return;
        }

        var lines = "";
        var i;
        for (i = 0; i < items.length; i++) {
          lines += (i + 1) + ". " + items[i].name + " | " + items[i].price + " | Qty: " + items[i].qty;
          if (i < items.length - 1) lines += "\n";
        }

        var message = "New Confirmed Multi-Product Order\n";
        message += "Name: " + name + "\n";
        message += "Phone: " + phone + "\n";
        message += "Address: " + address + "\n";
        message += "Message: " + (note || "No extra message") + "\n";
        message += "Items:\n" + lines;

        var payload = {
          name: name,
          phone: phone,
          address: address,
          note: note || "",
          items: items
        };

        saveThenWhatsApp("orders", payload, ORDER_PHONE, message);
        localStorage.setItem(STORAGE_KEYS.ordered, "true");
        showNotice("Order confirmed.", false);
      });
    }

    renderSelected();
    renderCatalog();
  }

  function initContactForm() {
    var form = getById("contactForm");
    if (!form) return;

    form.addEventListener("submit", function (e) {
      e.preventDefault();

      var data = {
        name: getInput("name"),
        phone: getInput("phone"),
        email: getInput("email"),
        address: getInput("address"),
        subject: getInput("subject"),
        orderDetails: getInput("orderDetails"),
        note: getInput("message")
      };

      if (!data.name || !data.email || !data.address || !data.orderDetails || !data.note) return;

      var message = "New Order Support Request\n";
      message += "Name: " + data.name + "\n";
      message += "Phone: " + (data.phone || "Not provided") + "\n";
      message += "Gmail/Email: " + data.email + "\n";
      message += "Address: " + data.address + "\n";
      message += "Subject: " + data.subject + "\n";
      message += "Order Details: " + data.orderDetails + "\n";
      message += "Note: " + data.note;

      saveThenWhatsApp("contactRequests", data, ORDER_PHONE, message);
    });
  }

  function initProductPriceFilter() {
    var filter = getById("productPriceFilter");
    var groups = getAll(".product-catalog-group");
    if (!filter || !groups.length) return;

    function checkRange(price, rangeValue) {
      if (rangeValue === "all") return true;
      var parts = rangeValue.split("-");
      if (parts.length !== 2) return true;

      var min = parseInt(parts[0], 10);
      var max = parseInt(parts[1], 10);
      return price >= min && price <= max;
    }

    function applyFilter() {
      var selected = filter.value || "all";
      var i;
      var j;

      for (i = 0; i < groups.length; i++) {
        var cards = getAll(".product-card", groups[i]);
        var visible = 0;

        for (j = 0; j < cards.length; j++) {
          var price = toNumber(getText(cards[j].querySelector(".price")));
          var show = checkRange(price, selected);
          cards[j].style.display = show ? "" : "none";
          if (show) visible++;
        }

        groups[i].style.display = visible > 0 ? "" : "none";
      }
    }

    filter.addEventListener("change", applyFilter);
    applyFilter();
  }

  initMobileNav();
  initTrendingTicker();
  initCheckout();
  initAIRecommend();
  initReviews();
  initQuickOrderCards();
  initOrderBuilder();
  initContactForm();
  initProductPriceFilter();
})();
