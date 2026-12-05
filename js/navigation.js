/**
 * Flips core's asynchronously built #civicrm-menu into SmartMenus' native
 * vertical mode (sm-vertical, the mobile-drawer CSS) and adds the sidebar
 * widgets. Layout is CSS-only, keyed on the html classes berlindistricts.php sets pre-paint.
 */
(function ($) {
  "use strict";

  const BREAKPOINT = "(min-width: 768px)";
  const STORAGE_KEY = "berlinnav.collapsed";

  // showOnClick: moving the pointer down the column must not open flyouts in
  // passing. Set before core initializes SmartMenus; apply() patches the live instance too.
  if (window.CRM && CRM.menubar && CRM.menubar.settings) {
    CRM.menubar.settings.showOnClick = true;
  }

  /**
   * With showOnClick, SmartMenus switches first-level menus after 1ms on hover,
   * so a diagonal move into an open flyout rips it away. Dwell delay instead;
   * itemLeave clears the timer.
   */
  const SWITCH_DELAY = 180;
  function patchSmartMenus() {
    if (!$.SmartMenus || $.SmartMenus.prototype.berlinnavPatched) {
      return;
    }
    $.SmartMenus.prototype.berlinnavPatched = true;
    const origItemEnter = $.SmartMenus.prototype.itemEnter;
    $.SmartMenus.prototype.itemEnter = function (e) {
      const $a = $(e.currentTarget);
      if (
        this.opts.showOnClick &&
        !this.isTouchMode() &&
        this.handleItemEvents($a) &&
        $a.closest("ul").dataSM("level") === 1
      ) {
        if (this.showTimeout) {
          clearTimeout(this.showTimeout);
          this.showTimeout = 0;
        }
        const self = this;
        this.showTimeout = setTimeout(function () {
          self.itemActivate($a);
        }, SWITCH_DELAY);
        this.$root.triggerHandler("mouseenter.smapi", $a[0]);
        return;
      }
      origItemEnter.call(this, e);
    };
  }
  patchSmartMenus();

  function storedPreference(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function storePreference(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // The preference remains active for this page.
    }
  }

  let collapsed = storedPreference(STORAGE_KEY) === "1";

  function placeQuickSearch(inFlyout) {
    const menu = document.getElementById("civicrm-menu");
    const quick = document.getElementById("crm-qsearch");
    const parent = inFlyout ? menu?.querySelector(':scope > [data-name="Search"] > ul') : menu;
    if (quick && parent && quick.parentElement !== parent) {
      parent.prepend(quick);
      const trigger = quick.querySelector(":scope > a");
      if (inFlyout) {
        trigger.tabIndex = -1;
      } else {
        trigger.removeAttribute("tabindex");
        quick.removeAttribute("role");
      }
      refresh($(menu));
    }
  }

  function renderCollapsed(on) {
    document.documentElement.classList.toggle("berlinnav-collapsed", on);
    placeQuickSearch(on);
    const icon = document.querySelector("#berlinnav-toggle i");
    if (icon) {
      icon.className = "crm-i " + (on ? "fa-angle-double-right" : "fa-angle-double-left");
    }
    const link = document.querySelector("#berlinnav-toggle a");
    if (link) {
      link.title = on ? ts("Expand menu") : ts("Collapse menu");
      link.setAttribute("aria-expanded", String(!on));
      link.querySelector("span").textContent = link.title;
    }
  }

  function ts(text) {
    return window.CRM && CRM.ts ? CRM.ts("berlindistricts")(text) : text;
  }

  function prepareMenu(menu) {
    const quick = menu.querySelector("#crm-qsearch-input");
    if (quick && !quick.labels.length) {
      const label = document.createElement("label");
      label.htmlFor = quick.id;
      label.textContent = ts("Search contacts");
      quick.before(label);
    }

    // Core renders its menu finder inside Home and binds its search handler on the menu root.
    const home = menu.querySelector(':scope > [data-name="Home"]');
    const finder = home?.querySelector(':scope > ul > [data-name="MenubarDrillDown"]');
    const search = menu.querySelector(':scope > [data-name="Search"] > ul');
    if (!finder || !search) {
      return;
    }
    search.prepend(finder);
    // The text input is the keyboard stop for this item.
    finder.querySelector(":scope > a").tabIndex = -1;
    const homeItems = home.querySelector(":scope > ul").children;
    if (homeItems.length === 1 && homeItems[0].dataset.name === "CiviCRM Home") {
      CRM.menubar.updateItem({
        name: "Home",
        label: ts("Home"),
        url: CRM.url("civicrm/dashboard", {reset: 1}),
        child: null,
      });
    } else {
      CRM.menubar.refresh();
    }
  }

  function ensureColorSelect($menu) {
    const link = document.getElementById("berlinnav-dark");
    const account = $menu[0].querySelector(':scope > [data-name="berlinnavAccount"] > ul');
    if (!link || !account || account.querySelector("#berlinnav-colormode")) {
      return;
    }
    const row = document.createElement("li");
    row.id = "berlinnav-colormode";
    const label = document.createElement("label");
    label.htmlFor = "berlinnav-color-mode";
    label.textContent = ts("Color mode");
    const select = document.createElement("select");
    select.id = label.htmlFor;
    select.add(new Option(ts("System"), "auto"));
    select.add(new Option(ts("Light"), "light"));
    select.add(new Option(ts("Dark"), "dark"));
    select.value = link.dataset.colorMode;
    row.append(label, select);
    account.insertBefore(row, account.querySelector(':scope > [data-name="Log out"]'));

    // Let the select handle arrow keys; Escape and Tab remain menu navigation.
    select.addEventListener("keydown", function (event) {
      if (event.key !== "Escape" && event.key !== "Tab") {
        event.stopPropagation();
      }
    });
    let saves = Promise.resolve();
    let latest = 0;
    async function save(mode, request) {
      try {
        const [saved] = await CRM.api4("BerlindistrictsPreference", "setColorMode", { mode });
        link.media = saved.media;
        link.dataset.colorMode = saved.mode;
        if (request === latest) {
          select.value = saved.mode;
        }
      } catch {
        if (request === latest) {
          select.value = link.dataset.colorMode;
          CRM.alert(ts("Could not save your color mode."), ts("Color mode"), "error");
        }
      }
    }
    select.addEventListener("change", function () {
      const mode = select.value;
      const request = ++latest;
      saves = saves.then(() => save(mode, request));
    });
  }

  /** Icon-only mode needs hover/AT labels on the top-level items. */
  function ensureTitles($menu) {
    $menu
      .children("li")
      .children("a")
      .each(function () {
        const label = $(this).children("span").not(".sub-arrow").text().trim();
        if (label && !this.title) {
          this.title = label;
        }
      });
  }

  function ensureToggle($menu) {
    if (document.getElementById("berlinnav-toggle")) {
      return;
    }
    const li = document.createElement("li");
    li.id = "berlinnav-toggle";
    li.setAttribute("data-name", "berlinnavToggle");
    li.innerHTML =
      '<a href="#"><i class="crm-i fa-angle-double-left" role="img" aria-hidden="true"></i><span></span></a>';
    li.querySelector("span").textContent = ts("Collapse menu");
    $menu.append(li);
    $(li).on("click", "a", function (e) {
      e.preventDefault();
      collapsed = !collapsed;
      storePreference(STORAGE_KEY, collapsed ? "1" : "0");
      renderCollapsed(collapsed);
    });
  }

  /**
   * Moves system status (keeping its ok/warning/error class) and the CiviCRM
   * version from the page footer into the sidebar; CSS hides the footers.
   */
  function ensureStatus($menu) {
    if (document.getElementById("berlinnav-status")) {
      return;
    }
    const footer = document.getElementById("civicrm-footer");
    if (!footer) {
      return;
    }
    const statusLink = footer.querySelector(".status a");
    if (!statusLink) {
      return;
    }
    const versionMatch = (footer.textContent || "").match(/CiviCRM\s+([\d.]+)/);
    const label =
      statusLink.textContent.trim() +
      (versionMatch ? " · " + versionMatch[1] : "");
    const li = document.createElement("li");
    li.id = "berlinnav-status";
    li.setAttribute("data-name", "berlinnavStatus");
    statusLink.closest(".status").classList.forEach(function (cls) {
      if (cls !== "status") {
        li.classList.add(cls);
      }
    });
    li.innerHTML =
      '<a><i class="crm-i fa-heartbeat" role="img" aria-hidden="true"></i><span></span></a>';
    const link = li.querySelector("a");
    link.href = statusLink.href;
    link.title = label;
    li.querySelector("span").textContent = label;
    $menu.append(li);
  }

  /**
   * A second click on an open first-level item collapses it (SmartMenus treats
   * it as a no-op). Direct handlers run before SmartMenus' root-delegated ones.
   * Quicksearch is exempt (its anchor wraps the input).
   */
  function ensureClickToClose($menu) {
    $menu
      .children("li")
      .not("#crm-qsearch")
      .children("a")
      .each(function () {
        if (this.berlinnavClickClose) {
          return;
        }
        this.berlinnavClickClose = true;
        $(this).on("click", function (e) {
          if (!window.matchMedia(BREAKPOINT).matches) {
            return;
          }
          const $sub = $(this).parent().children("ul");
          if ($sub.length && $sub.is(":visible")) {
            e.preventDefault();
            e.stopPropagation();
            try {
              $menu.smartmenus("menuHideAll");
            } catch {
              // not initialized: nothing to close
            }
          }
        });
      });
  }

  function exposeGroupedLinks(event, submenu) {
    if (submenu.getAttribute("role") === "group") {
      $(submenu).children("li:not([role])").attr("role", "none");
    }
  }

  function refresh($menu) {
    try {
      $menu.smartmenus("refresh");
    } catch {
      // SmartMenus not initialized yet; it picks the class up at init.
    }
  }

  function updateHeight(menu) {
    menu
      .closest("#civicrm-menu-nav")
      ?.classList.toggle(
        "berlinnav-tall",
        window.matchMedia(BREAKPOINT).matches &&
          menu.getBoundingClientRect().height > window.innerHeight,
      );
  }
  const menuSize = new ResizeObserver(([entry]) => updateHeight(entry.target));

  function apply() {
    const $menu = $("#civicrm-menu");
    if (!$menu.length) {
      return false;
    }
    prepareMenu($menu[0]);
    const desktop = window.matchMedia(BREAKPOINT).matches;
    patchSmartMenus();
    const sm = $menu.data("smartmenus");
    if (sm) {
      sm.opts.showOnClick = true;
    }
    const active = $menu.hasClass("sm-vertical");
    if (desktop && !active) {
      $menu.addClass("sm-vertical");
      refresh($menu);
    } else if (!desktop && active) {
      $menu.removeClass("sm-vertical");
      refresh($menu);
    }
    document.documentElement.classList.toggle("berlinnav-vertical", desktop);
    ensureColorSelect($menu);
    // Search results can replace the items in a SmartMenus group between openings.
    $menu.off("beforeshow.smapi", exposeGroupedLinks).on("beforeshow.smapi", exposeGroupedLinks);
    if (desktop) {
      ensureToggle($menu);
      ensureStatus($menu);
      ensureTitles($menu);
      ensureClickToClose($menu);
      renderCollapsed(collapsed);
    } else {
      renderCollapsed(false);
    }
    menuSize.observe($menu[0]);
    updateHeight($menu[0]);
    return true;
  }

  $(document).on("crmLoad", "#civicrm-menu", function () {
    prepareMenu(this);
  });

  $(function () {
    // Core calls close() on each quicksearch keystroke and after receiving suggestions.
    const closeMenu = CRM.menubar.close;
    CRM.menubar.close = function () {
      if (document.activeElement?.matches('[data-name="Search"] #crm-qsearch-input')) {
        const $options = $("#crm-qsearch > ul[aria-expanded=true]");
        if ($options.length) {
          $("#civicrm-menu").smartmenus("menuHide", $options);
        }
        return;
      }
      return closeMenu.apply(this, arguments);
    };

    if (!apply()) {
      // Core builds the menubar asynchronously.
      const observer = new MutationObserver(function () {
        if (apply()) {
          observer.disconnect();
        }
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
    // Run after core's own resize handler (bound earlier), so state wins.
    $(window).on("resize", function () {
      setTimeout(apply, 0);
    });
  });
})(CRM.$);
