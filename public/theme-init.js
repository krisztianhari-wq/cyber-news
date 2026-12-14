/* sadrobot – téma beállítása az első festés előtt (localStorage "sadrobot-theme" = light|dark; egyébként a rendszerbeállítás). */
(function () {
  try {
    var v = localStorage.getItem("sadrobot-theme");
    if (v === "light" || v === "dark") document.documentElement.dataset.theme = v;
  } catch (e) {}
})();
