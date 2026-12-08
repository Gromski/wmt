// Floating sketch toolbar: theme switcher, viewport preview, optional sleeve-style picker, annotation mode.
// Usage: WMTToolbar.mount({ sleeveStyle: true, onSleeveStyle: (style) => {} })
(function () {
  function mount(opts = {}) {
    const bar = document.createElement("div");
    bar.id = "sketch-tools";
    bar.style.cssText =
      "position:fixed;bottom:12px;right:12px;z-index:9999;font:12px system-ui;background:rgba(0,0,0,.78);color:#fff;padding:8px 10px;border-radius:8px;opacity:.45;transition:opacity .2s;display:flex;gap:8px;align-items:center;flex-wrap:wrap;max-width:92vw";
    bar.onmouseenter = () => (bar.style.opacity = "1");
    bar.onmouseleave = () => (bar.style.opacity = ".45");
    const sel = 'style="background:#222;color:#fff;border:1px solid #555;border-radius:4px;padding:2px 4px;font:12px system-ui"';
    const btn = 'style="background:#222;color:#fff;border:1px solid #555;border-radius:4px;padding:2px 6px;font:12px system-ui;cursor:pointer"';
    bar.innerHTML = `
      <label>Theme <select id="tb-theme" ${sel}><option value="default">Shop (day)</option><option value="night">Shop (night)</option></select></label>
      ${
        opts.sleeveStyle
          ? `<label>Sleeves <select id="tb-sleeve" ${sel}>${Object.entries(window.WMTSleeves.STYLES)
              .map(([k, v]) => `<option value="${k}">${v.name}</option>`)
              .join("")}</select></label>`
          : ""
      }
      <span>View</span>
      <button ${btn} data-w="375">Phone</button><button ${btn} data-w="768">Tablet</button><button ${btn} data-w="">Desktop</button>
      <button ${btn} id="tb-annot">Annotate</button>`;
    document.body.appendChild(bar);

    const link = document.querySelector('link[href*="themes/"][href$=".css"]');
    bar.querySelector("#tb-theme").onchange = (e) => {
      link.href = `../themes/${e.target.value}.css`;
      document.dispatchEvent(new CustomEvent("wmt-theme", { detail: e.target.value }));
    };
    const sleeveSel = bar.querySelector("#tb-sleeve");
    if (sleeveSel) {
      if (opts.initialSleeve) sleeveSel.value = opts.initialSleeve;
      sleeveSel.onchange = (e) => opts.onSleeveStyle && opts.onSleeveStyle(e.target.value);
    }
    bar.querySelectorAll("[data-w]").forEach((b) => {
      b.onclick = () => {
        const wrap = document.getElementById("viewport");
        if (!wrap) return;
        wrap.style.maxWidth = b.dataset.w ? `${b.dataset.w}px` : "";
        wrap.style.margin = b.dataset.w ? "0 auto" : "";
        wrap.style.boxShadow = b.dataset.w ? "0 0 0 1px rgba(0,0,0,.2)" : "";
        window.dispatchEvent(new Event("resize"));
      };
    });

    // Annotation mode: hover shows font/colour/spacing of the element under the cursor.
    let annot = false;
    const tip = document.createElement("div");
    tip.style.cssText =
      "position:fixed;z-index:10000;pointer-events:none;background:#000;color:#fff;font:11px/1.4 ui-monospace,monospace;padding:6px 8px;border-radius:4px;display:none;max-width:320px";
    document.body.appendChild(tip);
    bar.querySelector("#tb-annot").onclick = (e) => {
      annot = !annot;
      e.target.style.background = annot ? "#d9412b" : "#222";
      tip.style.display = "none";
    };
    document.addEventListener("mousemove", (e) => {
      if (!annot || bar.contains(e.target)) return;
      const cs = getComputedStyle(e.target);
      tip.innerHTML = `&lt;${e.target.tagName.toLowerCase()}&gt;<br>font: ${cs.fontFamily.split(",")[0]} ${cs.fontWeight} ${cs.fontSize}<br>color: ${cs.color}<br>bg: ${cs.backgroundColor}<br>padding: ${cs.padding}`;
      tip.style.left = `${e.clientX + 14}px`;
      tip.style.top = `${e.clientY + 14}px`;
      tip.style.display = "block";
    });
  }
  window.WMTToolbar = { mount };
})();
