/* ==========================================================
   Stackwise: interactivity (plain JavaScript, no libraries)

   Every feature checks that its elements exist, so one file
   serves all four pages. The site still works without JavaScript;
   this file only adds to it.

   1. Helpers (storage, announcer)   2. Menu   3. Theme
   4. Animated counters              5. Course search, filter, sort
   6. Enroll dialog + My courses     7. Roadmap tabs + progress
   8. FAQ expand/collapse            9. Forms (shared validation)
   10. Back to top, footer year
   ========================================================== */
"use strict";

(function () {
  /* ---------- 1. Helpers ---------- */
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // localStorage can be blocked, so every call is wrapped.
  const store = {
    get(key, fallback) {
      try {
        const raw = localStorage.getItem(key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (error) {
        return fallback;
      }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (error) { /* keep working without saving */ }
    },
  };

  const plural = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

  // One shared polite live region. Clearing first makes repeated messages speak again.
  const announcer = $("#announcer");
  function announce(message) {
    if (!announcer) return;
    announcer.textContent = "";
    setTimeout(() => { announcer.textContent = message; }, 50);
  }

  /* ---------- 2. Menu ---------- */
  function initMenu() {
    const button = $("#nav-button");
    const nav = $("#site-nav");
    if (!button || !nav) return;

    const setOpen = (open) => {
      nav.classList.toggle("is-open", open);
      button.setAttribute("aria-expanded", String(open)); // label stays "Menu"; this carries the state
    };

    button.addEventListener("click", () => setOpen(button.getAttribute("aria-expanded") !== "true"));
    nav.addEventListener("click", (event) => { if (event.target.closest("a")) setOpen(false); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && button.getAttribute("aria-expanded") === "true") {
        setOpen(false);
        button.focus();
      }
    });
    window.matchMedia("(min-width: 48em)").addEventListener("change", (event) => { if (event.matches) setOpen(false); });
  }

  /* ---------- 3. Theme ---------- */
  function initTheme() {
    const button = $("#theme-toggle");
    if (!button) return;
    const root = document.documentElement;
    const render = () => button.setAttribute("aria-pressed", String(root.getAttribute("data-theme") === "dark"));

    button.addEventListener("click", () => {
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      store.set("stackwise-theme", next);
      render();
    });
    render();
  }

  /* ---------- 4. Animated counters ---------- */
  function initCounters() {
    const counters = $$("[data-count]");
    if (!counters.length || reduceMotion || !("IntersectionObserver" in window)) return; // final numbers already in the HTML

    const run = (el) => {
      const target = Number(el.dataset.count);
      const start = performance.now();
      const duration = 900;
      const tick = (now) => {
        const progress = Math.min((now - start) / duration, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - progress, 3)));
        if (progress < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    };

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) { run(entry.target); observer.unobserve(entry.target); }
      });
    }, { threshold: 0.6 });
    counters.forEach((el) => observer.observe(el));
  }

  /* ---------- 5. Course search, filter and sort ---------- */
  function initCourseFilters() {
    const grid = $("#course-grid");
    const form = $("#filters");
    if (!grid || !form) return;

    const items = Array.from(grid.children).map(  // direct children only: the cards also contain nested <li> elements
      (li, index) => ({ li, card: $(".card", li), index }));
    const search = $("#q");
    const level = $("#level");
    const sort = $("#sort");
    const chips = $$("[data-track]", form);
    const status = $("#results-status");
    const empty = $("#empty");
    let track = "all";

    function update() {
      const query = search.value.trim().toLowerCase();
      const lvl = level.value;

      let visible = 0;
      items.forEach(({ li, card }) => {
        const d = card.dataset;
        const text = `${d.title} ${card.textContent}`.toLowerCase();
        const match = (!query || text.includes(query)) && (track === "all" || d.track === track) && (lvl === "all" || d.level === lvl);
        li.hidden = !match;
        if (match) visible += 1;
      });

      // Re-order the list items (the DOM order is what screen readers and keyboard users follow)
      const order = sort.value;
      const sorted = items.slice().sort((a, b) => {
        if (order === "title") return a.card.dataset.title.localeCompare(b.card.dataset.title);
        if (order === "hours-asc") return a.card.dataset.hours - b.card.dataset.hours;
        if (order === "hours-desc") return b.card.dataset.hours - a.card.dataset.hours;
        return a.index - b.index;
      });
      sorted.forEach(({ li }) => grid.appendChild(li));

      status.textContent = `Showing ${visible} of ${items.length} courses`;
      empty.hidden = visible !== 0;
    }

    form.addEventListener("submit", (event) => event.preventDefault());
    search.addEventListener("input", update);
    level.addEventListener("change", update);
    sort.addEventListener("change", update);
    form.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-track]");
      if (!chip) return;
      track = chip.dataset.track;
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c === chip)));
      update();
    });
    $("#reset-filters").addEventListener("click", () => {
      search.value = ""; level.value = "all"; sort.value = "default"; track = "all";
      chips.forEach((c) => c.setAttribute("aria-pressed", String(c.dataset.track === "all")));
      update();
      search.focus();
    });

    // Opening courses.html#c-some-course should show that course
    const hash = location.hash.slice(1);
    if (hash) {
      const target = document.getElementById(hash);
      if (target) setTimeout(() => target.closest(".card")?.scrollIntoView({ block: "center" }), 100);
    }
  }

  /* ---------- 6. Enroll dialog and My courses ---------- */
  function initEnroll() {
    const dialog = $("#enroll-dialog");
    const grid = $("#course-grid");
    if (!dialog || !grid || typeof dialog.showModal !== "function") return;

    const KEY = "stackwise-courses";
    let enrolled = store.get(KEY, []);
    const form = $("#enroll-form");
    const nameOfCourse = $("#enroll-course");
    const list = $("#mine-list");
    const emptyText = $("#mine-empty");
    let current = null;
    let opener = null;

    const titleOf = (id) => $(`.card[data-id="${id}"]`)?.dataset.title || id;

    function renderMine() {
      list.replaceChildren(...enrolled.map((id) => {
        const li = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = titleOf(id);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "link-btn";
        remove.dataset.remove = id;
        remove.textContent = `Remove ${titleOf(id)}`;
        li.append(label, remove);
        return li;
      }));
      emptyText.hidden = enrolled.length > 0;
      // Mark enrolled buttons
      $$(".enroll", grid).forEach((button) => {
        const done = enrolled.includes(button.dataset.course);
        button.disabled = done;
        button.firstChild.textContent = done ? "Enrolled" : "Enroll";
      });
    }

    grid.addEventListener("click", (event) => {
      const button = event.target.closest(".enroll");
      if (!button || button.disabled) return;
      current = button.dataset.course;
      opener = button;
      nameOfCourse.textContent = titleOf(current);
      resetFormState(form);
      dialog.showModal();
      $("#enroll-name").focus();
    });

    $("#enroll-cancel").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (event) => { if (event.target === dialog) dialog.close(); }); // click on the backdrop
    dialog.addEventListener("close", () => { if (opener) opener.focus(); });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!validateForm(form)) return;
      if (!enrolled.includes(current)) enrolled.push(current);
      store.set(KEY, enrolled);
      renderMine();
      form.reset();
      dialog.close();
      announce(`Enrolled in ${titleOf(current)}.`);
    });

    list.addEventListener("click", (event) => {
      const button = event.target.closest("[data-remove]");
      if (!button) return;
      const id = button.dataset.remove;
      enrolled = enrolled.filter((x) => x !== id);
      store.set(KEY, enrolled);
      renderMine();
      announce(`Removed ${titleOf(id)}.`);
      (list.querySelector("[data-remove]") || $(".enroll:not([disabled])", grid))?.focus();
    });

    renderMine();
  }

  /* ---------- 7. Roadmap tabs and progress ---------- */
  function initRoadmap() {
    const tabs = $$('[role="tab"]');
    const panels = $$('[role="tabpanel"]');
    if (!tabs.length) return;

    const KEY = "stackwise-progress";
    const progress = store.get(KEY, {}); // { frontend: [0, 2], ... }

    function select(tab, focus) {
      tabs.forEach((t) => {
        const on = t === tab;
        t.setAttribute("aria-selected", String(on));
        t.tabIndex = on ? 0 : -1;
      });
      panels.forEach((p) => { p.hidden = p.id !== tab.getAttribute("aria-controls"); });
      if (focus) tab.focus();
    }

    // Arrow keys, Home and End move between tabs (the ARIA tabs pattern)
    $('[role="tablist"]').addEventListener("keydown", (event) => {
      const index = tabs.indexOf(document.activeElement);
      if (index < 0) return;
      let next = null;
      if (event.key === "ArrowRight") next = tabs[(index + 1) % tabs.length];
      if (event.key === "ArrowLeft") next = tabs[(index - 1 + tabs.length) % tabs.length];
      if (event.key === "Home") next = tabs[0];
      if (event.key === "End") next = tabs[tabs.length - 1];
      if (next) { event.preventDefault(); select(next, true); }
    });
    tabs.forEach((tab) => tab.addEventListener("click", () => select(tab, false)));

    function renderPanel(panel) {
      const key = panel.dataset.track;
      const done = progress[key] || [];
      const boxes = $$('input[type="checkbox"]', panel);
      boxes.forEach((box) => { box.checked = done.includes(Number(box.dataset.step)); });
      const total = Number(panel.dataset.total);
      $("progress", panel).value = done.length;
      $("[data-count-text]", panel).textContent = `${done.length} of ${total} steps done`;
    }

    panels.forEach((panel) => {
      renderPanel(panel);
      panel.addEventListener("change", (event) => {
        if (event.target.type !== "checkbox") return;
        const key = panel.dataset.track;
        progress[key] = $$('input[type="checkbox"]', panel).filter((b) => b.checked).map((b) => Number(b.dataset.step));
        store.set(KEY, progress);
        renderPanel(panel);
        announce($("[data-count-text]", panel).textContent);
      });
      $("[data-reset]", panel).addEventListener("click", () => {
        progress[panel.dataset.track] = [];
        store.set(KEY, progress);
        renderPanel(panel);
        announce("Progress reset.");
      });
    });

    // Start on the first tab (JavaScript on: show one panel at a time)
    const wanted = tabs.find((t) => t.dataset.track === location.hash.slice(1)) || tabs[0];
    select(wanted, false);
  }

  /* ---------- 8. FAQ expand / collapse ---------- */
  function initFaq() {
    const button = $("#faq-toggle");
    if (!button) return;
    const all = $$(".faq details");
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-pressed") !== "true";
      all.forEach((d) => { d.open = open; });
      button.setAttribute("aria-pressed", String(open));
      button.textContent = open ? "Collapse all answers" : "Expand all answers";
    });
    // Keep the button text honest when people open or close items by hand
    all.forEach((d) => d.addEventListener("toggle", () => {
      const every = all.every((x) => x.open);
      button.setAttribute("aria-pressed", String(every));
      button.textContent = every ? "Collapse all answers" : "Expand all answers";
    }));
    // Linking to #faq opens nothing by default; linking to a question would be a future improvement
  }

  /* ---------- 9. Forms: one validator for every form ---------- */
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  function messageFor(control) {
    const label = $(`label[for="${control.id}"]`)?.textContent.trim().toLowerCase() || "this field";
    const v = control.validity;
    if (v.valueMissing) return control.tagName === "SELECT" ? `Choose a ${label}.` : `Enter your ${label}.`;
    if (control.type === "email" && (v.typeMismatch || !EMAIL.test(control.value.trim()))) return "Enter an email address like name@example.com.";
    if (v.tooShort) return `Write at least ${control.minLength} characters.`;
    return "";
  }

  function showError(control, message) {
    const error = document.getElementById(`${control.id}-error`);
    if (error) error.textContent = message;
    control.setAttribute("aria-invalid", message ? "true" : "false");
  }

  function resetFormState(form) {
    $$("input, select, textarea", form).forEach((c) => showError(c, ""));
  }

  // Returns true when every field is valid; otherwise shows messages and focuses the first problem
  function validateForm(form) {
    let first = null;
    $$("input, select, textarea", form).forEach((control) => {
      const message = messageFor(control);
      showError(control, message);
      if (message && !first) first = control;
    });
    if (first) first.focus();
    return !first;
  }

  function initForms() {
    // Re-check a field as soon as the person fixes it
    document.addEventListener("input", (event) => {
      const c = event.target;
      if (c.matches && c.matches("input, select, textarea") && c.getAttribute("aria-invalid") === "true") showError(c, messageFor(c));
    });

    const simple = [
      ["#newsletter", "#news-success", (f) => `Thanks, ${$("#news-email").value.trim()} is subscribed. This is a demo, so nothing was sent.`],
      ["#contact-form", "#contact-success", () => "Thanks for your message. This is a demo, so nothing was sent."],
    ];
    simple.forEach(([formSel, successSel, text]) => {
      const form = $(formSel);
      const success = $(successSel);
      if (!form) return;
      form.addEventListener("submit", (event) => {
        event.preventDefault();
        success.textContent = "";
        if (!validateForm(form)) return;
        success.textContent = text(form);
        form.reset();
        const count = $("#msg-count");
        if (count) count.textContent = "0";
      });
    });

    // Live character counter
    const message = $("#contact-message");
    const count = $("#msg-count");
    if (message && count) message.addEventListener("input", () => { count.textContent = message.value.length; });
  }

  /* ---------- 10. Back to top and footer year ---------- */
  function initBackToTop() {
    const button = $("#to-top");
    const anchor = $(".hero, .page-head");
    if (!button || !anchor || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(([entry]) => { button.hidden = entry.isIntersecting; }).observe(anchor);
    button.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
      $(".brand")?.focus({ preventScroll: true });
    });
  }

  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  initMenu();
  initTheme();
  initCounters();
  initCourseFilters();
  initEnroll();
  initRoadmap();
  initFaq();
  initForms();
  initBackToTop();
})();
