/** Línea de progreso del jardín: una medida a lo largo de las sesiones. */
const W = 720;
const H = 240;
const PAD = { left: 48, right: 14, top: 14, bottom: 30 };

export function renderTrend({ values, dates, domain, zone, unit, label }) {
  // Si los valores se salen del dominio sugerido, el dominio se abre.
  const lo = Math.min(domain[0], ...values);
  const hi = Math.max(domain[1], ...values);
  const x = (i) => PAD.left + (values.length < 2 ? 0.5 : i / (values.length - 1)) * (W - PAD.left - PAD.right);
  const y = (v) => H - PAD.bottom - ((v - lo) / (hi - lo)) * (H - PAD.top - PAD.bottom);
  const ticks = [lo, (lo + hi) / 2, hi];
  const day = (d) => new Date(d).toLocaleDateString("es-MX", { day: "numeric", month: "short" });
  const summary = `${label} en ${values.length} ${values.length === 1 ? "sesión" : "sesiones"}: la primera ${Math.round(values[0])} ${unit}, la última ${Math.round(values.at(-1))} ${unit}.`;
  return `
    <svg class="trend" viewBox="0 0 ${W} ${H}" role="img" aria-label="${summary}">
      ${zone ? `<rect class="trend-zone" x="${PAD.left}" width="${W - PAD.left - PAD.right}" y="${y(zone[1])}" height="${y(zone[0]) - y(zone[1])}" /><text class="trend-zone-label" x="${W - PAD.right - 8}" y="${y(zone[1]) + 18}" text-anchor="end">Tu meta</text>` : ""}
      ${ticks.map((t) => `<line class="map-grid" x1="${PAD.left}" x2="${W - PAD.right}" y1="${y(t)}" y2="${y(t)}" /><text class="map-tick" x="${PAD.left - 8}" y="${y(t) + 4}" text-anchor="end">${Math.round(t)}</text>`).join("")}
      <polyline class="trend-line" points="${values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}" />
      ${values.map((v, i) => `<circle class="trend-dot" cx="${x(i)}" cy="${y(v)}" r="5"><title>${day(dates[i])}: ${Math.round(v)} ${unit}</title></circle>`).join("")}
      <text class="map-tick" x="${PAD.left}" y="${H - 8}">${day(dates[0])}</text>
      ${dates.length > 1 ? `<text class="map-tick" x="${W - PAD.right}" y="${H - 8}" text-anchor="end">${day(dates.at(-1))}</text>` : ""}
    </svg>`;
}
