/* Spectrum Home Ed: Share buttons. Any element with data-share opens the phone's share sheet,
   or a small menu (copy link, email, WhatsApp, Facebook) where the browser has no share sheet. */
(function () {
  var TEXT = "Spectrum Home Ed: home education for autistic, nonverbal and high-support learners. Lessons built around what your child loves, help with your state's registration, a free phrase board and a free support worker directory.";
  var css = ".shmenu{position:absolute;z-index:50;background:var(--surface,#fff);color:var(--ink,#123);border:1px solid var(--line,#d6e0df);border-radius:14px;box-shadow:0 10px 30px rgba(0,0,0,.18);padding:6px;min-width:210px;font:600 15px/1.3 system-ui,sans-serif}" +
    ".shmenu a,.shmenu button{display:flex;gap:10px;align-items:center;width:100%;padding:10px 12px;border:0;background:none;color:inherit;font:inherit;text-align:left;text-decoration:none;border-radius:10px;cursor:pointer}" +
    ".shmenu a:hover,.shmenu button:hover,.shmenu a:focus,.shmenu button:focus{background:rgba(31,122,140,.12);outline:none}";
  var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);

  function linkFor(el) {
    var u = el.getAttribute("data-share-url");
    if (u) return new URL(u, location.href).href;
    return location.origin + location.pathname;
  }
  function copy(text, done) {
    var ok = function () { done(true); }, fail = function () {
      var t = document.createElement("textarea"); t.value = text; t.style.position = "fixed"; t.style.opacity = "0";
      document.body.appendChild(t); t.select(); var r = false; try { r = document.execCommand("copy"); } catch (e) {}
      t.remove(); done(r);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, fail); else fail();
  }
  var open = null;
  function close() { if (open) { open.remove(); open = null; } }
  document.addEventListener("click", function (e) { if (open && !open.contains(e.target) && !e.target.closest("[data-share]")) close(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });

  function menu(btn, url) {
    close();
    var m = document.createElement("div"); m.className = "shmenu"; m.setAttribute("role", "menu");
    var enc = encodeURIComponent, msg = TEXT + " " + url;
    m.innerHTML =
      '<button type="button" role="menuitem" data-copy>🔗 <span>Copy link</span></button>' +
      '<a role="menuitem" href="mailto:?subject=' + enc("Thought you'd find this useful") + '&body=' + enc(msg) + '">✉️ Email</a>' +
      '<a role="menuitem" target="_blank" rel="noopener" href="https://wa.me/?text=' + enc(msg) + '">💬 WhatsApp</a>' +
      '<a role="menuitem" target="_blank" rel="noopener" href="https://www.facebook.com/sharer/sharer.php?u=' + enc(url) + '">📘 Facebook</a>';
    document.body.appendChild(m);
    var r = btn.getBoundingClientRect(), w = m.offsetWidth;
    var left = Math.min(Math.max(8, r.left + window.scrollX), window.scrollX + document.documentElement.clientWidth - w - 8);
    m.style.left = left + "px"; m.style.top = (r.bottom + window.scrollY + 6) + "px";
    m.querySelector("[data-copy]").addEventListener("click", function () {
      var s = this.querySelector("span");
      copy(url, function (ok) { s.textContent = ok ? "Link copied ✓" : "Copy: " + url; setTimeout(close, ok ? 1200 : 6000); });
    });
    m.querySelectorAll("a").forEach(function (a) { a.addEventListener("click", function () { setTimeout(close, 100); }); });
    open = m; m.querySelector("button").focus();
  }

  document.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-share]"); if (!btn) return;
    e.preventDefault();
    var url = linkFor(btn);
    if (navigator.share) {
      navigator.share({ title: "Spectrum Home Ed", text: TEXT, url: url }).catch(function () {});
    } else {
      open ? close() : menu(btn, url);
    }
  });
})();
