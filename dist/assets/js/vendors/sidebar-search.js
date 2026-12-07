// Sidebar search
//
// Filters sidebar menu items as the user types. Dipakai oleh seluruh halaman
// eSPMI (espmi-admin, espmi-auditee, espmi-auditor, espmi-unit-penunjang).
//
// Markup contract:
//   <input data-sidebar-search />
// The input must be inside #miniSidebar or .offcanvasNav.
//
// Matching is case-insensitive and ignores diacritics. Menus with a matching
// descendant are kept visible and their dropdowns are expanded automatically.
// An empty query restores the sidebar to its original state.

'use strict';

(function () {
  const normalize = (value) =>
    (value || '')
      .toString()
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/\s+/g, ' ')
      .trim();

  const getSidebar = (input) => input.closest('#miniSidebar, .offcanvasNav');

  const getOwnLabel = (item) => {
    const direct = item.querySelector(':scope > a.nav-link, :scope > .nav-heading');
    return normalize(direct ? direct.textContent : '');
  };

  const ensureEmptyState = (input) => {
    const wrapper = input.closest('.sidebar-search');
    if (!wrapper) return null;

    let empty = wrapper.nextElementSibling;
    if (!empty || !empty.classList.contains('sidebar-search-empty')) {
      empty = document.createElement('div');
      empty.className = 'sidebar-search-empty small text-secondary d-none';
      empty.textContent = 'Menu tidak ditemukan.';
      wrapper.insertAdjacentElement('afterend', empty);
    }

    return empty;
  };

  const filterSidebar = (sidebar, query) => {
    const q = normalize(query);
    const isSearching = q !== '';
    const rootList = sidebar.querySelector('ul.navbar-nav');
    if (!rootList) return 0;

    // li.dropdown-submenu juga memakai class nav-item, jadi deduplikasi agar
    // setiap item hanya diproses sekali.
    const filterableItems = Array.from(
      new Set(rootList.querySelectorAll('li.nav-item, li.dropdown-submenu'))
    );
    const allItems = Array.from(rootList.querySelectorAll('li.nav-item'));
    const otherDirectItems = Array.from(rootList.children).filter(
      (child) => child.tagName === 'LI' && !child.classList.contains('nav-item')
    );

    // Build group ranges (nav-heading + following items until the next heading).
    const groups = [];
    let currentGroup = null;
    Array.from(rootList.children).forEach((child) => {
      if (child.tagName !== 'LI') return;

      if (child.querySelector(':scope > .nav-heading')) {
        currentGroup = { heading: child, items: [] };
        groups.push(currentGroup);
      } else if (currentGroup && child.classList.contains('nav-item')) {
        currentGroup.items.push(child);
      }
    });

    // Mark items whose own label matches the query.
    filterableItems.forEach((item) => {
      item.dataset.navSearchOwn = isSearching && getOwnLabel(item).includes(q) ? '1' : '0';
    });

    const ancestorOwnMatch = (item) => {
      let parent = item.parentElement ? item.parentElement.closest('li.nav-item, li.dropdown-submenu') : null;

      while (parent) {
        if (parent.dataset.navSearchOwn === '1') return true;
        parent = parent.parentElement
          ? parent.parentElement.closest('li.nav-item, li.dropdown-submenu')
          : null;
      }

      return false;
    };

    const hasMatchingChild = (item) =>
      Array.from(
        item.querySelectorAll(
          ':scope > .dropdown-menu li.nav-item, :scope > .dropdown-menu li.dropdown-submenu'
        )
      ).some((child) => child.dataset.navSearchOwn === '1');

    const expandItemMenu = (item) => {
      const menu = item.querySelector(':scope > .dropdown-menu');
      const toggle = item.querySelector(':scope > .dropdown-toggle');

      if (!menu || menu.classList.contains('show')) return;

      menu.classList.add('show');
      if (toggle) toggle.setAttribute('aria-expanded', 'true');
      item.dataset.navSearchExpanded = '1';
    };

    if (!isSearching) {
      filterableItems.forEach((item) => {
        item.classList.remove('d-none');
        delete item.dataset.navSearchOwn;

        if (item.dataset.navSearchExpanded === '1') {
          const menu = item.querySelector(':scope > .dropdown-menu');
          const toggle = item.querySelector(':scope > .dropdown-toggle');
          if (menu) menu.classList.remove('show');
          if (toggle) toggle.setAttribute('aria-expanded', 'false');
          delete item.dataset.navSearchExpanded;
        }
      });

      otherDirectItems.forEach((item) => item.classList.remove('d-none'));
      groups.forEach((group) => group.heading.classList.remove('d-none'));
      return allItems.filter((item) => !item.classList.contains('d-none')).length;
    }

    otherDirectItems.forEach((item) => item.classList.add('d-none'));

    filterableItems.forEach((item) => {
      const visible = item.dataset.navSearchOwn === '1' || ancestorOwnMatch(item) || hasMatchingChild(item);
      item.classList.toggle('d-none', !visible);

      if (visible) expandItemMenu(item);
    });

    groups.forEach((group) => {
      const headingMatch = getOwnLabel(group.heading).includes(q);

      // A matching group label shows every item in that group.
      if (headingMatch) {
        group.items.forEach((item) => {
          item.classList.remove('d-none');
          item.querySelectorAll('li.nav-item, li.dropdown-submenu').forEach((child) => child.classList.remove('d-none'));
          expandItemMenu(item);
        });
      }

      const groupVisible = headingMatch || group.items.some((item) => !item.classList.contains('d-none'));
      group.heading.classList.toggle('d-none', !groupVisible);
    });

    return allItems.filter((item) => !item.classList.contains('d-none')).length;
  };

  const runSearch = (input) => {
    const sidebar = getSidebar(input);
    if (!sidebar) return;

    const empty = ensureEmptyState(input);
    const visibleItems = filterSidebar(sidebar, input.value);

    if (empty) empty.classList.toggle('d-none', visibleItems > 0 || normalize(input.value) === '');
  };

  const init = () => {
    document.querySelectorAll('[data-sidebar-search]').forEach((input) => {
      if (input.dataset.sidebarSearchReady === '1') return;
      input.dataset.sidebarSearchReady = '1';

      input.addEventListener('input', () => runSearch(input));
      input.addEventListener('search', () => runSearch(input));

      const form = input.closest('form');
      if (form) {
        form.addEventListener('submit', (event) => {
          event.preventDefault();
          runSearch(input);
        });
      }
    });
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
