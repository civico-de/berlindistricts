(function () {
  'use strict';

  function pageUrl(href) {
    const url = new URL(href, document.baseURI);
    url.searchParams.delete('reset');
    url.searchParams.sort();
    // Afform's own page crumb ends in a bare fragment marker.
    if (!url.hash) {
      url.hash = '';
    }
    return url.href;
  }

  function renderBreadcrumb() {
    const trail = document.querySelector('#crm-container > nav.breadcrumb > ol');
    if (!trail || trail.querySelector('[aria-current="page"]')) {
      return;
    }
    const lastLink = trail.lastElementChild?.querySelector('a');
    const heading = document.querySelector('#crm-container > .crm-page-title-wrapper > h1');
    const selfLink = lastLink && pageUrl(lastLink.href) === pageUrl(location.href);
    if (!selfLink && !heading) {
      return;
    }
    const fallback = selfLink ? lastLink.textContent.trim() : '';
    const current = document.createElement('span');
    current.setAttribute('aria-current', 'page');
    const item = selfLink ? lastLink.parentElement : document.createElement('li');
    if (selfLink) {
      lastLink.replaceWith(current);
    }

    function updateTitle() {
      const title = heading?.textContent.trim() || fallback;
      if (title) {
        current.textContent = title;
        if (!item.parentElement) {
          item.append(current);
          trail.append(item);
        }
      }
    }
    updateTitle();
    // Afform updates the Standalone H1 after its Angular route resolves.
    if (heading) {
      new MutationObserver(updateTitle).observe(heading, {
        childList: true,
        characterData: true,
        subtree: true,
      });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderBreadcrumb, { once: true });
  } else {
    renderBreadcrumb();
  }
})();
