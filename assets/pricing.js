(function () {
  "use strict";
  // Display only. Must match Stripe price price_1UdvD3LLmx5C29mwSsMc44ob (graduated, USD, yearly).
  // Checkout worker (EV_app/online/checkout-worker) opens Stripe with the chosen device count.
  var CHECKOUT = "https://sevg-checkout.dylan-ginsber.workers.dev/checkout";
  var TIERS = [[10, 25], [25, 23], [50, 21], [100, 19], [Infinity, 17]], MIN = 2, MAX = 1000;
  var el = function (id) { return document.getElementById(id); };
  const input = el("devices");
  const params = new URLSearchParams(location.search);
  // Analytics is optional. A delayed or failed loader must never block the order.
  function track(name, data) {
    try { window.posthog?.capture?.(name, data); } catch (_) {}
  }
  function initialEvent(name, data) {
    if (window.posthog?.capture) track(name, data);
    else document.addEventListener("site-analytics-ready", () => track(name, data), { once: true });
  }
  if (params.get("paid") === "1") {
    el("pricing").hidden = true;
    el("returned").hidden = false;
    initialEvent("department_checkout_returned");
    return;
  }
  const fmt = n => "$" + n.toLocaleString("en-US", { maximumFractionDigits: 2 });
  var lo = 1;
  el("rates").innerHTML = TIERS.map(function (t, i) {
    var r = '<tr data-i="' + i + '"><td>' + (i === 0 ? MIN : lo) + (t[0] === Infinity ? "+" : "–" + t[0]) + "</td><td>$" + t[1] + "</td></tr>";
    lo = t[0] + 1; return r;
  }).join("");

  function price(n) {
    var rows = [], from = 1, total = 0;
    for (var i = 0; i < TIERS.length && from <= n; i++) {
      var to = Math.min(TIERS[i][0], n), units = to - from + 1;
      rows.push({ i: i, lo: from, hi: to, units: units, rate: TIERS[i][1] });
      total += units * TIERS[i][1]; from = TIERS[i][0] + 1;
    }
    return { total: total, rows: rows };
  }
  function quantity() {
    const value = input.value.trim();
    return /^\d+$/.test(value) && Number.isSafeInteger(+value) ? +value : NaN;
  }

  function render() {
    const n = quantity();
    const invalid = !(n >= MIN);
    el("error").textContent = invalid ? "Enter a whole number of 2 or more." : "";
    input.setAttribute("aria-invalid", String(invalid));
    el("minus").disabled = invalid || n === MIN;
    el("priced").hidden = invalid || n > MAX;
    el("quote").hidden = invalid || n <= MAX;
    if (el("priced").hidden) {
      el("checkout").removeAttribute("href");
      el("invoice").removeAttribute("href");
      return;
    }
    const { rows, total } = price(n);
    el("breakdown").innerHTML = rows.map(r =>
      '<div>' + r.units + ' × ' + fmt(r.rate) + '<span>' + fmt(r.units * r.rate) + '</span></div>'
    ).join("");
    el("amt").textContent = fmt(total);
    el("avg").textContent = n + " devices · " + fmt(total / n) + " each on average";
    el("checkout").href = CHECKOUT + "?qty=" + n;
    const body = "Department: \r\nDevices: " + n + "\r\nAnnual estimate: " + fmt(total) +
      " USD before tax\r\nPO number (if any): \r\nBilling contact: ";
    el("invoice").href = "mailto:support@smartevguides.com?subject=Department%20license%20invoice%20request&body=" + encodeURIComponent(body);
  }

  const summary = () => {
    const n = quantity();
    if (!(n >= MIN) || n > MAX) return { status: n > MAX ? "quote" : "invalid" };
    const band = TIERS.findIndex(([limit]) => n <= limit);
    return { device_band: ["2-10", "11-25", "26-50", "51-100", "101-1000"][band] };
  };
  let timer;
  function update() {
    render();
    clearTimeout(timer);
    timer = setTimeout(() => track("department_quantity_changed", summary()), 700);
  }

  input.disabled = false;
  if (params.has("devices")) {
    input.value = params.get("devices");
    if (!Number.isSafeInteger(quantity())) input.value = "";
  }
  input.addEventListener("input", update);
  input.addEventListener("focus", () => input.select());
  for (const [id, delta] of [["minus", -1], ["plus", 1]]) {
    el(id).onclick = () => {
      input.value = Math.max(MIN, (quantity() || 0) + delta);
      update();
    };
  }
  el("checkout").onclick = () => track("department_checkout_click", summary());
  el("invoice").onclick = () => track("department_invoice_click", summary());
  el("print").onclick = () => {
    track("department_estimate_print_clicked", summary());
    window.print();
  };
  render();
  initialEvent("department_estimate_viewed", { ...summary(), prefilled: params.has("devices") });
})();
