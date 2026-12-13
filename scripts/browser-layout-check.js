const fs = require("fs");
const http = require("http");
const path = require("path");
const { chromium } = require("playwright");

const root = process.cwd();
const screenshotDir = path.join(root, "layout-screenshots");
fs.mkdirSync(screenshotDir, { recursive: true });

const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

const server = http.createServer((req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname); }
  catch (_) { res.writeHead(400); res.end(); return; }
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const file = path.resolve(root, relative);
  if (!file.startsWith(root + path.sep) && file !== path.join(root, "index.html")) {
    res.writeHead(403); res.end(); return;
  }
  fs.readFile(file, (error, data) => {
    if (error) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
});

const devices = [
  { name: "iphone-14-portrait", width: 390, height: 844, kind: "phone", orientation: "portrait", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-pro-portrait", width: 393, height: 852, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se-portrait", width: 375, height: 667, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-compact-portrait", width: 360, height: 800, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "android-large-portrait", width: 412, height: 915, kind: "phone", orientation: "portrait", ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "ipad-portrait", width: 820, height: 1180, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-compact", width: 568, height: 320, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-14-landscape", width: 844, height: 390, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "iphone-se", width: 667, height: 375, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-compact", width: 640, height: 360, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "android-large", width: 915, height: 412, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; Pixel 9 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36" },
  { name: "ipad-mini-1-portrait-ios9", width: 768, height: 1024, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 9_3 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13E233 Safari/601.1" },
  { name: "ipad-mini-1-landscape-ios9", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 9_3 like Mac OS X) AppleWebKit/601.1.46 (KHTML, like Gecko) Version/9.0 Mobile/13E233 Safari/601.1" },
  { name: "ipad-mini-2-portrait-ios12", width: 768, height: 1024, kind: "tablet", orientation: "portrait", ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini-2-landscape-ios12", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 12_5_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/12.1.2 Mobile/15E148 Safari/604.1" },
  { name: "ipad-mini", width: 1024, height: 768, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-air", width: 1180, height: 820, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "ipad-pro", width: 1366, height: 1024, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "android-tablet", width: 1280, height: 800, kind: "tablet", fitViewport: true, ua: "Mozilla/5.0 (Linux; Android 15; SM-X900) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "very-short-landscape", width: 568, height: 240, kind: "phone", fitViewport: true, ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1" },
  { name: "desktop-laptop", width: 1366, height: 768, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-full-hd", width: 1920, height: 1080, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "desktop-compact", width: 1280, height: 800, kind: "desktop", orientation: "landscape", fitViewport: true, ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15" },
  { name: "android-tv-compact-540p", width: 960, height: 540, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-720p", width: 1280, height: 720, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-full-hd", width: 1920, height: 1080, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" },
  { name: "android-tv-4k", width: 3840, height: 2160, kind: "tv", orientation: "landscape", fitViewport: true, query: "?tv=1", ua: "Mozilla/5.0 (Linux; Android 14; Google TV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36" }
];

function overlap(a, b) {
  return Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
}

(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port + "/";
  const browser = await chromium.launch({ headless: true });
  const failures = [];
  let screenshots = 0;

  try {
    for (const device of devices) {
      for (const marketView of ["rates", "fuel"]) {
        const context = await browser.newContext({
          viewport: { width: device.width, height: device.height },
          deviceScaleFactor: 1,
          isMobile: device.kind === "phone" || device.kind === "tablet",
          hasTouch: device.kind === "phone" || device.kind === "tablet",
          userAgent: device.ua,
          serviceWorkers: "block"
        });
        const page = await context.newPage();
        const pageErrors = [];
        page.on("pageerror", error => pageErrors.push(error.message));
        await page.addInitScript(view => {
          let saved = {};
          try { saved = JSON.parse(localStorage.getItem("meteoBentoSettings") || "{}"); } catch (_) {}
          localStorage.setItem("meteoBentoSettings", JSON.stringify({ ...saved, marketView: view }));
        }, marketView);
        await page.route("**/*", route => {
          const url = route.request().url();
          if (url.startsWith(base)) return route.continue();
          return route.abort();
        });

        await page.goto(base + (device.query || ""), { waitUntil: "domcontentloaded", timeout: 20000 });
        await page.waitForTimeout(900);

        if (device.name === "iphone-14-portrait" && marketView === "rates") {
          const gear = await page.$("#globalSettingsBtn");
          if (!gear) failures.push("theme-palette/gear: settings button is missing");
          else {
            await page.hover("#globalSettingsBtn");
            const paletteChecks = await page.evaluate(async () => {
              const root = document.documentElement;
              const button = document.getElementById("globalSettingsBtn");
              const fuelCard = document.getElementById("fuelCard");
              const fuelTitle = document.getElementById("fuelTitle");
              // Keep the layout stable after page.hover(); the hidden card still exposes computed theme styles.
              const originalTheme = root.getAttribute("data-theme");
              const originalPalette = root.getAttribute("data-palette");
              const palettes = {
                dark: ["cyan","violet","emerald","rose","amber","ocean","mono"],
                light: ["cyan","violet","emerald","rose","amber","ocean","mono","lavender","mint","coral","sand"]
              };
              const results = [];
              // Palette assertions compare final computed colors, not intermediate transition frames.
              const stableStyles = document.createElement("style");
              stableStyles.textContent = "*,*::before,*::after{transition:none!important;animation:none!important}";
              document.head.appendChild(stableStyles);
              // Cancel already-running CSS transitions and disable them directly on probed nodes.
              for (const element of [button, button.querySelector(".settings-icon"), fuelCard, fuelTitle]) {
                if (!element) continue;
                element.style.setProperty("transition", "none", "important");
                element.getAnimations?.().forEach(animation => animation.cancel());
              }
              void root.offsetHeight;
              for (const [theme, names] of Object.entries(palettes)) {
                for (const palette of names) {
                  root.dataset.theme = theme;
                  root.dataset.palette = palette;
                  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
                  const accentProbe = document.createElement("span");
                  accentProbe.style.color = "var(--accent)";
                  button.appendChild(accentProbe);
                  const accent = getComputedStyle(accentProbe).color;
                  accentProbe.remove();
                  const style = getComputedStyle(button);
                  const icon = button.querySelector(".settings-icon");
                  const iconColor = icon ? getComputedStyle(icon).color : style.color;
                  const backgroundProbe = document.createElement("span");
                  backgroundProbe.style.backgroundColor = "var(--card-bg)";
                  fuelCard?.appendChild(backgroundProbe);
                  const expectedFuelBackground = backgroundProbe.isConnected ? getComputedStyle(backgroundProbe).backgroundColor : "";
                  backgroundProbe.remove();
                  const fuelBackground = fuelCard ? getComputedStyle(fuelCard).backgroundColor : "";
                  const fuelTitleColor = fuelTitle ? getComputedStyle(fuelTitle).color : "";
                  if (style.outlineStyle === "none" || parseFloat(style.outlineWidth) < 1.5 ||
                      style.outlineColor !== accent || style.borderTopColor !== accent ||
                      style.color !== accent || iconColor !== accent) {
                    results.push({theme,palette,kind:"settings-gear",accent,outline:style.outlineColor,outlineStyle:style.outlineStyle,
                      outlineWidth:style.outlineWidth,border:style.borderTopColor,color:style.color,iconColor});
                  }
                  if (fuelCard && (fuelBackground !== expectedFuelBackground || fuelTitleColor !== accent)) {
                    results.push({theme,palette,kind:"fuel-theme",expectedFuelBackground,fuelBackground,fuelTitleColor,accent});
                  }
                }
              }
              if (originalTheme === null) delete root.dataset.theme; else root.setAttribute("data-theme", originalTheme);
              if (originalPalette === null) delete root.dataset.palette; else root.setAttribute("data-palette", originalPalette);
              stableStyles.remove();
              return results;
            });
            if (paletteChecks.length) failures.push("theme-palette: settings gear or fuel card ignores the active palette " + JSON.stringify(paletteChecks));
          }
        }

        const baselinePageHeight = await page.evaluate(() => document.documentElement.scrollHeight);
        await page.evaluate(() => {
          const long = "Очень длинное название города и подробное описание погодных условий для проверки переноса текста на узком экране";
          const set = (selector, value) => {
            const element = document.querySelector(selector);
            if (element) element.textContent = value;
          };
          set(".weather-city", "Камʼянець-Подільський та прилеглі населені пункти");
          set(".weather-condition", long);
          set("#weatherUpdated", "Оновлено щойно, тест довгого тексту для горизонтального режиму");
          set(".holiday-item-name", "День памʼяті та перемоги над нацизмом, довга назва календарної події для перевірки");
          set(".fuel-network-name>span:last-child", "Мережа автозаправних комплексів із дуже довгою назвою");
          set(".fuel-network-meta", "Актуальність даних та додаткова інформація про ціну й джерело оновлення");
        });

        const metrics = await page.evaluate((baselinePageHeight) => {
          const rect = element => {
            const r = element.getBoundingClientRect();
            return { left:r.left, right:r.right, top:r.top, bottom:r.bottom, width:r.width, height:r.height };
          };
          const visible = element => {
            const s = getComputedStyle(element);
            return s.display !== "none" && s.visibility !== "hidden" && !element.classList.contains("market-hidden");
          };
          const dashboard = document.querySelector(".dashboard");
          const cards = [...dashboard.children].filter(visible);
          const cardRects = cards.map(element => ({ id:element.id || element.className, rect:rect(element), overflowY:getComputedStyle(element).overflowY, scrollHeight:element.scrollHeight, clientHeight:element.clientHeight }));
          const overlaps = [];
          for (let i=0;i<cardRects.length;i++) for (let j=i+1;j<cardRects.length;j++) {
            if (Math.min(cardRects[i].rect.right,cardRects[j].rect.right)-Math.max(cardRects[i].rect.left,cardRects[j].rect.left)>1 &&
                Math.min(cardRects[i].rect.bottom,cardRects[j].rect.bottom)-Math.max(cardRects[i].rect.top,cardRects[j].rect.top)>1) {
              overlaps.push([cardRects[i].id,cardRects[j].id]);
            }
          }
          const sections = [
            [".card-weather",[".weather-primary",".weather-sun-panel"]],
            [".card-calendar",[".calendar-head",".week-grid",".holiday-next"]],
            [".card-clock",[".clock-heading",".time-block",".clock-progress-wrap",".date-line"]],
            [".card-finance",[".section-label",".rates-grid"]],
            [".card-fuel",[".fuel-head",".fuel-favorite-list",".fuel-network-list",".fuel-updated"]]
          ];
          const sectionOverlaps = [];
          for (const [cardSelector, childSelectors] of sections) {
            const card=document.querySelector(cardSelector);
            if(!card||!visible(card))continue;
            const children=childSelectors.map(selector=>card.querySelector(selector)).filter(el=>el&&visible(el)).map(el=>({selector:el.className||el.id,rect:rect(el)}));
            for(let i=0;i<children.length;i++)for(let j=i+1;j<children.length;j++){
              const a=children[i].rect,b=children[j].rect;
              if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 && Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2) sectionOverlaps.push([cardSelector,children[i].selector,children[j].selector]);
            }
          }
          return {
            width:innerWidth,height:innerHeight,baselinePageHeight,
            htmlWidth:document.documentElement.scrollWidth,bodyWidth:document.body.scrollWidth,
            htmlClasses:document.documentElement.className,
            cards:cardRects,overlaps,sectionOverlaps,
            textTargets:[".weather-city",".weather-condition","#weatherUpdated",".weather-updated",".holiday-item-name",".fuel-network-name",".fuel-network-meta"]
              .map(selector=>({selector,element:document.querySelector(selector)}))
              .filter(item=>item.element&&item.element.getBoundingClientRect().width>0)
              .map(item=>({selector:item.selector,scrollWidth:item.element.scrollWidth,clientWidth:item.element.clientWidth,overflowX:getComputedStyle(item.element).overflowX})),
            dashboard:rect(dashboard),
            pageHeight:document.documentElement.scrollHeight
          };
        }, baselinePageHeight);

        const expectedClass = device.kind === "phone" ? "device-mobile" : device.kind === "desktop" ? "device-desktop" : device.kind === "tv" ? "device-tv" : "device-tablet";
        if (!metrics.htmlClasses.includes(expectedClass)) failures.push(device.name+"/"+marketView+": wrong device class "+metrics.htmlClasses);
        const expectedOrientation = device.orientation || "landscape";
        if (device.kind === "tv") {
          if (!metrics.htmlClasses.includes("tv-mode")) failures.push(device.name+"/"+marketView+": TV mode class is missing");
          const tvCheck = await page.evaluate(() => {
            const selectors = [".card-clock", ".card-weather", ".card-calendar", "#financeCard", "#fuelCard", ".ticker-card"];
            const missing = selectors.filter(selector => {
              const el = document.querySelector(selector);
              if (!el) return true;
              const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
              return rect.width <= 0 || rect.height <= 0 || style.display === "none" || style.visibility === "hidden";
            });
            window.dispatchEvent(new Event("dailyhub-tv-focus-request"));
            const focused = document.activeElement;
            return {
              missing,
              initialFocus: !!focused && focused !== document.body &&
                !!focused.closest(".dashboard") && focused.getBoundingClientRect().width > 0
            };
          });
          if (tvCheck.missing.length) failures.push(device.name+"/"+marketView+": TV cards hidden or missing "+tvCheck.missing.join(", "));
          if (!tvCheck.initialFocus) failures.push(device.name+"/"+marketView+": remote-control initial focus was not assigned");
        }
        if (!metrics.htmlClasses.includes("orientation-"+expectedOrientation)) failures.push(device.name+"/"+marketView+": "+expectedOrientation+" class missing");
        if (metrics.htmlWidth > device.width + 1 || metrics.bodyWidth > device.width + 1) failures.push(device.name+"/"+marketView+": horizontal overflow "+metrics.htmlWidth+"/"+metrics.bodyWidth+" > "+device.width);
        if (device.fitViewport && expectedOrientation === "landscape" && device.height > 340 && metrics.baselinePageHeight > device.height + 2) failures.push(device.name+"/"+marketView+": default dashboard exceeds one-screen height "+metrics.baselinePageHeight+" > "+device.height);
        if (expectedOrientation === "landscape" && device.kind !== "desktop" && device.height <= 340) {
          const shortLandscapeScroll = await page.evaluate(() => {
            const root = document.documentElement, body = document.body;
            const before = window.scrollY;
            const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
            window.scrollTo(0, maxScroll);
            return {
              maxScroll,
              scrollMoved: window.scrollY > before,
              htmlOverflowY: getComputedStyle(root).overflowY,
              bodyOverflowY: getComputedStyle(body).overflowY
            };
          });
          if (shortLandscapeScroll.maxScroll > 2 && !shortLandscapeScroll.scrollMoved) {
            failures.push(device.name+"/"+marketView+": very short landscape page cannot scroll despite overflow "+JSON.stringify(shortLandscapeScroll));
          }
          if (["hidden","clip"].includes(shortLandscapeScroll.htmlOverflowY) || ["hidden","clip"].includes(shortLandscapeScroll.bodyOverflowY)) {
            failures.push(device.name+"/"+marketView+": very short landscape scrolling is blocked "+JSON.stringify(shortLandscapeScroll));
          }
        }

        if (expectedOrientation === "portrait" && device.kind !== "desktop") {
          const scrollCheck = await page.evaluate(() => {
            const root = document.documentElement;
            const body = document.body;
            const before = window.scrollY;
            const maxScroll = Math.max(0, root.scrollHeight - window.innerHeight);
            window.scrollTo(0, maxScroll);
            const after = window.scrollY;
            return {
              pageHeight: root.scrollHeight,
              viewportHeight: window.innerHeight,
              htmlOverflowY: getComputedStyle(root).overflowY,
              bodyOverflowY: getComputedStyle(body).overflowY,
              htmlTouchAction: getComputedStyle(root).touchAction,
              bodyTouchAction: getComputedStyle(body).touchAction,
              maxScroll,
              scrollMoved: after > before
            };
          });
          // A portrait dashboard may legitimately fit on one screen. Require scrolling
          // only when content extends below the viewport; otherwise verify scroll is not blocked.
          if (scrollCheck.maxScroll > 2 && !scrollCheck.scrollMoved) {
            failures.push(device.name+"/"+marketView+": portrait page cannot scroll despite overflow "+JSON.stringify(scrollCheck));
          }
          if (scrollCheck.maxScroll > 2) {
            await page.evaluate(() => window.scrollTo(0,0));
            await page.waitForTimeout(60);
            const touchSession = await context.newCDPSession(page);
            const x = Math.round(device.width/2);
            const startY = Math.round(device.height*.78);
            const endY = Math.round(device.height*.28);
            const beforeTouch = await page.evaluate(() => window.scrollY);
            await touchSession.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{id:1,x,y:startY}]});
            for (let step=1;step<=3;step++) {
              const y = Math.round(startY+(endY-startY)*step/3);
              await touchSession.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{id:1,x,y}]});
              await page.waitForTimeout(35);
            }
            await touchSession.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
            await page.waitForTimeout(250);
            const afterTouch = await page.evaluate(() => window.scrollY);
            await touchSession.detach();
            if (afterTouch <= beforeTouch+1) {
              failures.push(device.name+"/"+marketView+": vertical touch swipe did not scroll the portrait page "+JSON.stringify({beforeTouch,afterTouch,startY,endY}));
            }
          }
          if (scrollCheck.htmlOverflowY === "hidden" || scrollCheck.htmlOverflowY === "clip") {
            failures.push(device.name+"/"+marketView+": portrait root blocks vertical scrolling "+JSON.stringify(scrollCheck));
          }
        }

        if (expectedOrientation === "portrait") {
          const portraitStack = await page.evaluate(() => {
            const dashboard = document.querySelector(".dashboard");
            const bounds = [...dashboard.querySelectorAll(":scope > .card")]
              .filter(card => getComputedStyle(card).display !== "none" && card.getClientRects().length)
              .map(card => ({id:card.id || card.className, left:card.getBoundingClientRect().left,
                right:card.getBoundingClientRect().right, top:card.getBoundingClientRect().top,
                bottom:card.getBoundingClientRect().bottom}));
            return {dashboardWidth:dashboard.getBoundingClientRect().width, bounds};
          });
          for (let i=0;i<portraitStack.bounds.length;i++) {
            const card=portraitStack.bounds[i];
            if (Math.abs(card.left-portraitStack.bounds[0].left)>2 ||
                Math.abs(card.right-portraitStack.bounds[0].right)>2) {
              failures.push(device.name+"/"+marketView+": portrait cards are not full-width single-column sections "+JSON.stringify(portraitStack));
              break;
            }
            if (i>0 && card.top < portraitStack.bounds[i-1].bottom-1) {
              failures.push(device.name+"/"+marketView+": portrait cards are not stacked vertically "+JSON.stringify(portraitStack));
              break;
            }
          }
        }

        if (metrics.overlaps.length) failures.push(device.name+"/"+marketView+": dashboard cards overlap "+JSON.stringify(metrics.overlaps));
        if (metrics.sectionOverlaps.length) failures.push(device.name+"/"+marketView+": card sections overlap "+JSON.stringify(metrics.sectionOverlaps));
        for (const target of metrics.textTargets) {
          const textStyle = await page.evaluate(selector => getComputedStyle(document.querySelector(selector)).textOverflow, target.selector);
          if (target.scrollWidth > target.clientWidth + 1 && target.overflowX !== "auto" && target.overflowX !== "scroll" && !(target.overflowX === "hidden" && textStyle === "ellipsis")) {
            failures.push(device.name+"/"+marketView+": clipped long text in "+target.selector+" "+JSON.stringify(target));
          }
        }
        const weatherUpdatedBounds = await page.evaluate(() => {
          const label=document.querySelector(".weather-updated");
          const row=document.querySelector(".weather-condition-row");
          const primary=document.querySelector(".weather-primary");
          const sun=document.querySelector(".weather-sun-panel");
          if(!label||!row||!primary||!sun)return null;
          const a=label.getBoundingClientRect(),r=row.getBoundingClientRect(),p=primary.getBoundingClientRect(),b=sun.getBoundingClientRect();
          return {label:{left:a.left,right:a.right,top:a.top,bottom:a.bottom},row:{left:r.left,right:r.right,width:r.width},primary:{left:p.left,right:p.right,width:p.width},sun:{left:b.left,right:b.right}};
        });
        const weatherUpdateLabelVisible = weatherUpdatedBounds &&
          weatherUpdatedBounds.label.right > weatherUpdatedBounds.label.left;
        if(expectedOrientation === "landscape" && weatherUpdateLabelVisible && (weatherUpdatedBounds.row.width < weatherUpdatedBounds.primary.width*0.85 ||
          weatherUpdatedBounds.label.left < weatherUpdatedBounds.primary.left-1 ||
          weatherUpdatedBounds.label.right > weatherUpdatedBounds.primary.right+1 ||
          (weatherUpdatedBounds.label.left < weatherUpdatedBounds.sun.right-1 && weatherUpdatedBounds.label.right > weatherUpdatedBounds.sun.left+1))) {
          failures.push(device.name+"/"+marketView+": weather update label escapes primary column "+JSON.stringify(weatherUpdatedBounds));
        }
        if (device.kind === "tv") {
          const weatherTextBounds = await page.evaluate(() => {
            const primary = document.querySelector(".weather-primary");
            if (!primary) return null;
            const p = primary.getBoundingClientRect();
            const read = (selector) => {
              const el = document.querySelector(selector);
              if (!el) return null;
              const r = el.getBoundingClientRect(), style = getComputedStyle(el);
              if (style.display === "none" || style.visibility === "hidden" || r.width <= 0) return null;
              return {left:r.left,right:r.right};
            };
            return {primary:{left:p.left,right:p.right},city:read(".weather-city"),condition:read(".weather-condition")};
          });
          if (weatherTextBounds) {
            for (const field of ["city","condition"]) {
              const bounds = weatherTextBounds[field], primary = weatherTextBounds.primary;
              if (bounds && (bounds.left < primary.left - 1 || bounds.right > primary.right + 1)) {
                failures.push(device.name+"/"+marketView+": weather "+field+" escapes primary column "+JSON.stringify(weatherTextBounds));
              }
            }
          }
        }
        const moonBounds = await page.evaluate(() => {
          const row=document.querySelector("#weatherMoonPhase");
          const name=document.querySelector("#moonPhaseName");
          const illumination=document.querySelector("#moonPhaseIllumination");
          if(!row||!name||!illumination)return null;
          const r=row.getBoundingClientRect(),n=name.getBoundingClientRect(),i=illumination.getBoundingClientRect();
          const nameStyle=getComputedStyle(name);
          return {row:{left:r.left,right:r.right,top:r.top,bottom:r.bottom},name:{left:n.left,right:n.right,top:n.top,bottom:n.bottom,height:n.height,lineHeight:parseFloat(nameStyle.lineHeight)||0,scrollWidth:name.scrollWidth,clientWidth:name.clientWidth,scrollHeight:name.scrollHeight,clientHeight:name.clientHeight,overflowX:nameStyle.overflowX,overflowY:nameStyle.overflowY,textOverflow:nameStyle.textOverflow,whiteSpace:nameStyle.whiteSpace},illumination:{left:i.left,right:i.right,top:i.top,bottom:i.bottom},nameText:name.textContent,illuminationText:illumination.textContent};
        });
        if(moonBounds) {
          const horizontalOverlap=Math.min(moonBounds.name.right,moonBounds.illumination.right)-Math.max(moonBounds.name.left,moonBounds.illumination.left);
          const verticalOverlap=Math.min(moonBounds.name.bottom,moonBounds.illumination.bottom)-Math.max(moonBounds.name.top,moonBounds.illumination.top);
          if(horizontalOverlap>1 && verticalOverlap>1) failures.push(device.name+"/"+marketView+": moon phase label overlaps illumination "+JSON.stringify(moonBounds));
          if(moonBounds.name.left<moonBounds.row.left-1 || moonBounds.illumination.right>moonBounds.row.right+1) failures.push(device.name+"/"+marketView+": moon phase content escapes row "+JSON.stringify(moonBounds));
          if((moonBounds.name.scrollWidth>moonBounds.name.clientWidth+1 && !["auto","scroll"].includes(moonBounds.name.overflowX)) ||
             (moonBounds.name.scrollHeight>moonBounds.name.clientHeight+1 && !["auto","scroll"].includes(moonBounds.name.overflowY))) {
            failures.push(device.name+"/"+marketView+": moon phase label is clipped instead of fully displayed "+JSON.stringify(moonBounds));
          }
          if(device.kind==="phone" && moonBounds.name.height > Math.max(14,moonBounds.name.lineHeight*1.8)) failures.push(device.name+"/"+marketView+": moon phase name wraps into too many lines "+JSON.stringify(moonBounds));
        }
        for (const card of metrics.cards) {
          if (card.rect.left < -1 || card.rect.right > device.width + 1) failures.push(device.name+"/"+marketView+": card outside horizontal viewport "+card.id);
          if (card.id !== "ticker-card" && (card.overflowY === "hidden" || card.overflowY === "clip") && card.scrollHeight > card.clientHeight + 1) failures.push(device.name+"/"+marketView+": actual vertical content clipping on "+card.id+" "+card.scrollHeight+"/"+card.clientHeight);
        }

        const file = path.join(screenshotDir, device.name+"-"+marketView+".png");
        await page.screenshot({ path:file, fullPage:true });
        screenshots++;

        // Settings must remain reachable on short landscape screens.
        await page.evaluate(() => document.getElementById("globalSettingsBtn").click());
        await page.waitForTimeout(100);
        const modal = await page.evaluate(() => {
          const sheet=document.querySelector("#globalSettings .settings-sheet");
          const r=sheet.getBoundingClientRect(),s=getComputedStyle(sheet);
          return {top:r.top,bottom:r.bottom,height:r.height,overflowY:s.overflowY,viewport:innerHeight};
        });
        if (modal.top < -1 || modal.bottom > device.height + 1 || modal.overflowY !== "auto") {
          failures.push(device.name+"/"+marketView+": settings sheet not scroll-safe "+JSON.stringify(modal));
        }
        if (pageErrors.length) failures.push(device.name+"/"+marketView+": JavaScript errors "+pageErrors.join(" | "));
        await context.close();
        console.log("PASS",device.name,marketView,JSON.stringify({width:metrics.width,height:metrics.height,baselinePageHeight:metrics.baselinePageHeight,testPageHeight:metrics.pageHeight,cards:metrics.cards.length}));
      }
    }
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }

  console.log("Responsive screenshots:",screenshots);
  if (failures.length) {
    console.error("LANDSCAPE LAYOUT FAILURES:\n"+failures.join("\n"));
    process.exitCode=1;
  } else {
    console.log("All responsive device and market-layout checks passed.");
  }
})().catch(error => {
  console.error(error);
  process.exitCode=1;
  server.close();
});
