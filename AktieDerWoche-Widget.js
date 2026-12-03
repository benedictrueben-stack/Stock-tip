// Aktie der Woche – iPhone-Widget für die App "Scriptable"
// Zeigt die Wochenempfehlung mit Live-Kurs, Tagesänderung, Mini-Chart und Kursziel.
// Tippen auf das Widget öffnet die ausführliche Analyse mit Prognosen.

// Die Wochenempfehlung kommt automatisch aus pick.json auf GitHub.
// Hier musst du nie wieder etwas ändern.
const PICK_URL = "https://raw.githubusercontent.com/benedictrueben-Stack/Stock-tip/main/pick.json";
const FALLBACK = {
  symbol: "TTWO", name: "Take-Two", woche: "KW 49",
  these: "GTA VI-Rekordstart, Kursziele steigen",
  kursziel: 288, stand: 229.20, sma200: 219,
  url: "https://claude.ai/artifact/CHfPRer9AGsUXNsHRXCa1j"
};

async function ladePick() {
  const fm = FileManager.local();
  const pfad = fm.joinPath(fm.documentsDirectory(), "aktie-der-woche-pick.json");
  try {
    const r = new Request(PICK_URL + "?t=" + Date.now());
    const p = await r.loadJSON();
    if (!p.symbol) throw new Error("leer");
    fm.writeString(pfad, JSON.stringify(p));
    return p;
  } catch (e) {
    if (fm.fileExists(pfad)) return JSON.parse(fm.readString(pfad));
    return FALLBACK;
  }
}
const PICK = await ladePick();

const C = {
  bg: Color.dynamic(new Color("#ffffff"), new Color("#0e1116")),
  ink: Color.dynamic(new Color("#111111"), new Color("#eef0f3")),
  mut: Color.dynamic(new Color("#5a5f66"), new Color("#9aa3ad")),
  up: new Color("#00a05a"), down: new Color("#e6261f"),
  blue: new Color("#0a5cff"), amb: new Color("#ffb400")
};

async function ladeKurs(sym) {
  try {
    const r = new Request(`https://query1.finance.yahoo.com/v8/finance/chart/${sym}?range=1mo&interval=1d`);
    r.headers = { "User-Agent": "Mozilla/5.0" };
    const j = await r.loadJSON();
    const res = j.chart.result[0];
    const closes = res.indicators.quote[0].close.filter(v => v != null);
    const preis = res.meta.regularMarketPrice;
    const vortag = res.meta.chartPreviousClose && closes.length > 1 ? closes[closes.length - 2] : res.meta.chartPreviousClose;
    return { preis, vortag, closes, live: true };
  } catch (e) {
    return { preis: PICK.stand, vortag: PICK.stand, closes: [], live: false };
  }
}

function sparkline(werte, w, h, farbe) {
  const d = new DrawContext();
  d.size = new Size(w, h); d.opaque = false; d.respectScreenScale = true;
  if (werte.length < 2) return d.getImage();
  const min = Math.min(...werte), max = Math.max(...werte), sp = max - min || 1;
  const p = new Path();
  werte.forEach((v, i) => {
    const pt = new Point(i / (werte.length - 1) * (w - 4) + 2, h - 3 - (v - min) / sp * (h - 6));
    i ? p.addLine(pt) : p.move(pt);
  });
  d.addPath(p); d.setStrokeColor(farbe); d.setLineWidth(3); d.strokePath();
  return d.getImage();
}

function txt(stack, s, size, color, bold) {
  const t = stack.addText(s);
  t.font = bold ? Font.heavySystemFont(size) : Font.systemFont(size);
  t.textColor = color; t.lineLimit = 1; t.minimumScaleFactor = 0.6;
  return t;
}

const k = await ladeKurs(PICK.symbol);
const chg = k.vortag ? (k.preis - k.vortag) / k.vortag * 100 : 0;
const farbe = chg >= 0 ? C.up : C.down;
const potenzial = (PICK.kursziel / k.preis - 1) * 100;
const trendOk = k.preis >= PICK.sma200;
const gross = config.widgetFamily !== "small";

const w = new ListWidget();
w.backgroundColor = C.bg;
w.url = PICK.url;
w.setPadding(14, 14, 14, 14);
w.refreshAfterDate = new Date(Date.now() + 30 * 60 * 1000);

const kopf = w.addStack(); kopf.centerAlignContent();
txt(kopf, "AKTIE DER WOCHE", 10, C.blue, true);
kopf.addSpacer();
txt(kopf, PICK.woche, 10, C.mut, false);
w.addSpacer(4);

txt(w, PICK.name, gross ? 20 : 18, C.ink, true);
const zeile = w.addStack(); zeile.centerAlignContent();
txt(zeile, `${k.preis.toFixed(2)} $`, gross ? 22 : 18, C.ink, true);
zeile.addSpacer(6);
txt(zeile, `${chg >= 0 ? "+" : ""}${chg.toFixed(1)} %`, 13, farbe, true);

if (k.closes.length > 1) {
  w.addSpacer(4);
  const img = w.addImage(sparkline(k.closes, gross ? 300 : 130, 34, farbe));
  img.imageSize = new Size(gross ? 300 : 130, 34);
}
w.addSpacer();

const fuss = w.addStack(); fuss.layoutVertically();
txt(fuss, `Ziel ${PICK.kursziel} $ · ${potenzial >= 0 ? "+" : ""}${potenzial.toFixed(0)} %`, 11, C.ink, true);
if (gross) txt(fuss, PICK.these, 11, C.mut, false);
txt(fuss, trendOk ? "Trend ok: über 200-Tage-Linie" : "Achtung: unter 200-Tage-Linie", 10, trendOk ? C.up : C.amb, false);
if (!k.live) txt(fuss, "offline – Kurs vom Erstellungstag", 9, C.mut, false);

if (config.runsInWidget) Script.setWidget(w);
else await w.presentMedium();
Script.complete();
