const fs = require("fs");
const vm = require("vm");
const postcss = require("postcss");
const assert = require("assert");
const html = fs.readFileSync("index.html", "utf8");
const buildMeta = html.match(/<meta\s+name=["\']meteo-build["\']\s+content=["\']([^"\']+)["\']/i);
assert(buildMeta && buildMeta[1], "Application build version metadata is missing");
const legacyFallbackStart = html.indexOf('<style id="legacy-no-grid-layout-fallback">');
const legacyFlexboxFallback = html.slice(legacyFallbackStart, html.indexOf("</style>", legacyFallbackStart));
assert(legacyFallbackStart >= 0 && legacyFlexboxFallback.includes("@supports not (display:grid)") && legacyFlexboxFallback.includes(".dashboard") && legacyFlexboxFallback.includes("display:flex!important") && legacyFlexboxFallback.includes(".dashboard > .ticker-card") && legacyFlexboxFallback.includes("orientation:portrait"), "Legacy iOS Safari must have a Flexbox dashboard fallback when CSS Grid is unavailable");
assert(/<select id="gsPalette">[\s\S]*?<option value="copper">Медь<\/option>[\s\S]*?<\/select>/.test(html), "Palette selector must expose all eleven distinct canonical color schemes");
assert(html.includes('id="dailyhub-distinct-palette-system-v1"') && ["cyan","violet","emerald","coral","sand","mono","burgundy","turquoise","orchid","olive","copper"].every(key => html.includes('data-palette="'+key+'"')), "Every canonical palette must define a distinct color system");
assert(html.includes('paletteAliases={ocean:"cyan",lavender:"violet",mint:"emerald",rose:"coral",amber:"sand"}'), "Legacy duplicate palette settings must migrate to canonical palettes");
assert(html.includes('classList.toggle("has-custom-background",!!(cfg.customBg||cfg.bgColor))') && html.includes('body:not(.has-custom-background)'), "Custom photo and custom solid backgrounds must remain available after palette styling");
assert(/<style id="dailyhub-legacy-ipad-landscape-balance">/.test(html), "Legacy iPad landscape layout profile is missing");
const legacyIpadLayout = html.slice(html.indexOf('<style id="dailyhub-legacy-ipad-landscape-balance">'));
assert(legacyIpadLayout.includes("min-width:900px") && legacyIpadLayout.includes("max-width:1099px") && legacyIpadLayout.includes("min-height:650px"), "Legacy iPad landscape profile must target 4:3 tablet viewports");
assert(legacyIpadLayout.includes(".card-clock .flip-digit") && legacyIpadLayout.includes(".card-weather .weather-sun-panel") && legacyIpadLayout.includes(".card-finance .rate-main"), "Legacy iPad layout must balance clock, weather, and currency content");

const pageVersionCheck = html.slice(html.indexOf("let pageVersionCheckPromise"), html.indexOf("navigator.serviceWorker.register"));
assert(pageVersionCheck.includes("if (document.hidden || pageVersionCheckPromise) return pageVersionCheckPromise;"), "App version checks must not overlap while one request is pending");
assert(pageVersionCheck.includes("window.setTimeout(() => controller.abort(), 8000)") && pageVersionCheck.includes("signal:controller.signal"), "App version check requests must have an eight-second abort timeout");
assert(pageVersionCheck.includes("finally {") && pageVersionCheck.includes("pageVersionCheckPromise = null;") && pageVersionCheck.includes("clearTimeout(timeout);"), "App version check lock and timeout must always be released");
assert(pageVersionCheck.includes("match = html.match(") && pageVersionCheck.includes("meteo-build"), "App version check must continue to parse the build metadata after adding request protection");
if (process.env.GITHUB_SHA) assert(buildMeta[1] === process.env.GITHUB_SHA.slice(0,12), "Application build version does not match the deployed commit");
const manifest = JSON.parse(fs.readFileSync("manifest.webmanifest", "utf8"));
const ids = [...html.matchAll(/\bid=["']([^"']+)["']/g)].map(match => match[1]);
const seen = new Set(), duplicates = [];
for (const id of ids) { if (seen.has(id)) duplicates.push(id); seen.add(id); }
assert.deepStrictEqual(duplicates, [], "HTML contains duplicate IDs");
for (const match of html.matchAll(/getElementById\(\s*["']([^"']+)["']\s*\)/g)) assert(seen.has(match[1]), "Missing HTML element: " + match[1]);
let scriptCount = 0;
for (const match of html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (/\bsrc\s*=/.test(match[1]) || !match[2].trim()) continue;
  new vm.Script(match[2], { filename: "inline-script-" + (++scriptCount) + ".js" });
}
assert(scriptCount >= 8, "Expected application scripts to be present");
let styleCount = 0;
for (const match of html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)) postcss.parse(match[1], { from: "inline-style-" + (++styleCount) + ".css" });
assert(styleCount >= 5, "Expected application styles to be present");
assert(/const WEATHER_MODES = \["clear", "night", "partly", "clouds", "fog", "rain", "snow", "storm", "none"\]/.test(html), "Weather mode list must include the dedicated fog atmosphere");
assert(/if \(code === 45 \|\| code === 48\) return "fog";/.test(html), "Fog weather codes must not be rendered as generic clouds");
assert(html.includes("function updateWeatherAtmosphere(current,daily)") && html.includes('temperature===null?"mild":') && html.includes('temperature<=0?"freezing":temperature<10?"cold":temperature<24?"mild":temperature<31?"warm":"hot"'), "Atmosphere must derive a temperature band from valid live weather data and handle missing values");
const parserStart = html.indexOf("function parseIsoTimeToMinutes(");
const parserEnd = html.indexOf("\n      }", parserStart) + 8;
assert(parserStart >= 0 && parserEnd > parserStart, "Solar time parser is missing");
const timeParserSource = html.slice(parserStart, parserEnd);
const parseSolarTime = vm.runInNewContext("(" + timeParserSource + ")");
assert.strictEqual(parseSolarTime("2026-12-12T07:05"), 425, "Solar time parser must read local ISO timestamps");
assert.strictEqual(parseSolarTime("07:05"), 425, "Solar time parser must accept time-only values");
assert.strictEqual(parseSolarTime("2026-12-12T07:05:30+02:00"), 425, "Solar time parser must retain local wall time with seconds and timezone");
assert.strictEqual(parseSolarTime("25:61"), null, "Solar time parser must reject out-of-range values");
assert.strictEqual(parseSolarTime(null), null, "Solar time parser must safely handle missing values");
assert(/Math\.abs\(nowMinutes-sunriseMinutes\)<=55\)dayPhase="dawn"/.test(html) && /Math\.abs\(nowMinutes-sunsetMinutes\)<=55\)dayPhase="dusk"/.test(html), "Atmosphere must distinguish sunrise and sunset transitions using the selected location's solar times");
assert(/body\.atmosphere-temp-freezing \.weather-atmosphere::before/.test(html) && /body\.atmosphere-temp-hot \.weather-atmosphere::before/.test(html), "Temperature atmosphere lighting styles are missing");
assert(/body\.atmosphere-time-dawn \.weather-atmosphere::after/.test(html) && /body\.atmosphere-time-night \.weather-atmosphere::after/.test(html), "Time-of-day atmosphere lighting styles are missing");
assert(/class="fog-bank fog-a"/.test(html) && /body\.weather-fog \.fog-bank/.test(html), "Dedicated layered fog visuals are missing");
assert(/prefers-reduced-motion:reduce[\s\S]*?\.fog-bank[\s\S]*?\.sun-glow[\s\S]*?\.moon-glow[\s\S]*?\.cloud[\s\S]*?\.lightning-flash[\s\S]*?weather-atmosphere::before[\s\S]*?weather-atmosphere::after/.test(html) && /weather-layer \.particle \{display:none!important;animation:none!important;\}/.test(html), "All animated weather effects and precipitation particles must respect reduced-motion preferences");
assert(/html\.device-tablet body \.fog-bank/.test(html) && /html\.device-tablet body \.weather-atmosphere::before/.test(html), "Legacy iPad profile must disable decorative fog and overlay animation work");
assert(/fog:"🌫️ Fog"/.test(html) && /fog:"🌫️ Туман"/.test(html) && /fog:"🌫️ Туман"/.test(html), "Fog mode must be localized in all supported interface languages");
assert(/user-scalable=no/.test(html), "The requested zoom restriction was changed");
assert(/landscape-all-devices-no-clipping/.test(html), "Landscape layout protection is missing");
assert(/id="dailyhub-landscape-moon-phase-readable"/.test(html), "Landscape moon phase layout fix is missing");
assert(html.includes("html.device-mobile #weatherCard .weather-moon-item,") && html.includes("grid-column:1/-1!important;"), "Landscape moon phase does not span the weather panel");
assert(html.includes("#moonPhaseName,") && html.includes("white-space:normal!important;"), "Landscape moon phase name is forced onto a clipped single line");
assert(/overflow-y:auto!important/.test(html), "Landscape page scrolling fallback is missing");
assert(/data\.stale===true/.test(html), "Air alert stale-data protection is missing");
assert(/return requestId===alertRequestId&&!sourceStale&&!el\.classList\.contains\("unknown"\)/.test(html), "Stale air-alert responses must not mark the overall data sync as current");
assert(/const regionPayload=Array\.isArray\(payload\)\?payload:\(payload&&Array\.isArray\(payload\.regions\)\?payload\.regions:payload&&Array\.isArray\(payload\.data\)\?payload\.data:\[\]\)/.test(html), "Air alert region loader must reject malformed region payloads without replacing the last valid list");
assert(/const knownRegion=Array\.isArray\(alertRegions\)\?alertRegions\.find/.test(html), "Air alert fallback must remain safe when the region directory response is malformed");
assert(/let alertRegionSelection=null/.test(html) && /if\(alertRegionSelection!==null\)return alertRegionSelection/.test(html), "Selected air-alert region must remain available in memory when browser storage is unavailable");
assert(/window\.setAlertRegion\s*=\s*slug\s*=>\s*\{[\s\S]*?alertRegionSelection=slug;[\s\S]*?fetchAirAlert\(\)/.test(html) && /if\(typeof window\.setAlertRegion==="function"\)window\.setAlertRegion\(slug\)/.test(html), "Changing the air-alert region must refresh from the in-memory selection even when localStorage writes fail");
assert(/const key=JSON\.stringify\(\[item\.date,item\.title,item\.icon,item\.repeatYearly,item\.countAge\]\)/.test(html), "Personal-date import deduplication must use an unambiguous composite key");
assert(/const FACT_DISPLAY_INTERVAL=5\*60\*1000/.test(html), "Fact display interval must be configured to five minutes");
assert(/const content=\[custom\|\|news,fact\]\.filter\(Boolean\)\.join\("   •   "\)/.test(html), "Custom ticker text must not suppress interesting facts");
assert(/const active=!!\(!document\.hidden&&cfg\.facts&&latestFactText&&out&&!out\.hidden\)/.test(html) && /const reduced=!!\(\(reducedMotionQuery&&reducedMotionQuery\.matches\)\|\|\(cfg\.customText\|\|""\)\.trim\(\)\)/.test(html), "Facts must continue rotating when custom static ticker text is enabled");
assert(/const advanceFactAfterPass=\(\)=>/.test(html) && /addEventListener\("animationiteration",\(\)=>\{[\s\S]*?advanceFactAfterPass\(\)/.test(html), "Each fact must advance after exactly one complete ticker pass");
assert(/const FACT_DISPLAY_INTERVAL=5\*60\*1000/.test(html) && /remainingDisplayInterval=Math\.max\(1000,FACT_DISPLAY_INTERVAL-elapsedSinceShown\)/.test(html) && /factRotationTimer=setTimeout\(\(\)=>\{[\s\S]*?if\(factQueue\.length\)showNextFact\(\)/.test(html) && /!factRotationTimer/.test(html), "A new fact must appear every five minutes, measured from the previous fact display");
assert(/const syncFactPassFallback=\(\)=>/.test(html) && /reducedMotionQuery\.matches/.test(html) && /advanceFactAfterPass\(\)/.test(html) && /syncFactPassFallback\(\)/.test(html), "Fact rotation must continue with a timed static pass when reduced motion disables ticker animation");
assert(/const feedsByLanguage=\{[\s\S]*?uk:\{[\s\S]*?suspilne:\{name:"Суспільне",url:"https:\/\/suspilne\.media\/rss\/all\.rss"/.test(html) && /ru:\{[\s\S]*?feeds\.bbci\.co\.uk\/russian\/rss\.xml[\s\S]*?rss-ru-all/.test(html) && /en:\{[\s\S]*?feeds\.bbci\.co\.uk\/news\/world\/rss\.xml[\s\S]*?kyivindependent\.com\/news-archive\/rss\//.test(html) && /rus\.azattyk\.org\/api\//.test(html) && !/verge:/.test(html) && !/option value="verge"/.test(html) && /feedLabels=\{[\s\S]*?ru:\["Все источники","BBC Русская служба"/.test(html) && /en:\["All sources","BBC World","DW News","The Guardian"/.test(html) && /let feeds=feedsByLanguage\[cfg\.lang\]/.test(html) && /const applyNewsTitles=\(items,feed\)=>/.test(html), "Ukrainian, Russian and English interfaces must use separate localized RSS source sets");
const newsLoadSection=html.slice(html.indexOf("async function loadNews()"),html.indexOf('window.addEventListener("meteo-language-change",()=>{feeds='));
assert(/async function fetchKyivRssFallback\(feedUrl,signal\)/.test(html) && /https:\/\/proxy\.cors\.dev\//.test(html) && /key==="kyiv"&&lang==="uk"&&!controller\.signal\.aborted/.test(newsLoadSection) && /getElementsByTagName\("item"\)/.test(html), "Kyiv City RSS must retain its browser-side XML fallback");
assert(/fetch\("\.\/kyiv-news\.json\?ts="/.test(newsLoadSection) && /Array\.isArray\(snapshot\.items\)/.test(newsLoadSection), "Kyiv City headlines must prefer the server-generated RSS snapshot");
assert(/const languageFilteredItems=items\.filter\(item=>\{[\s\S]*?lang==="en"[\s\S]*?latin\.length\/letters\.length>=0\.65[\s\S]*?cyrillic\.length\/letters\.length>=0\.45/.test(newsLoadSection), "RSS headlines must be filtered against the selected interface language");
assert(/if\(!Number\.isFinite\(published\)\|\|published>now\+60\*60\*1000\|\|now-published>48\*60\*60\*1000\)return/.test(newsLoadSection), "News without a valid publication date must not bypass the 48-hour freshness filter");
assert(!/options\[7\]\.text="The Verge"/.test(html), "Removed feed sources must not leave stale English localization assignments");
assert(/Promise\.all\(selected\.map/.test(newsLoadSection) && !/Promise\.allSettled/.test(newsLoadSection) && /now-published>48\*60\*60\*1000/.test(newsLoadSection) && /applyNewsTitles\(titles,feed\)/.test(newsLoadSection) && /applyNewsTitles\(cached\.titles/.test(newsLoadSection) && !/newsTitleIndex=0/.test(newsLoadSection), "Multi-source RSS refresh must merge feeds with legacy Safari-compatible promises, discard headlines older than 48 hours, and preserve the current headline position");
assert(/window\.addEventListener\("meteo-language-change",\(\)=>\{feeds=feedsByLanguage\[cfg\.lang\]/.test(html) && /newsTitles=\[\];newsTitleIndex=0;latestNewsText=""/.test(html), "Changing the interface language must switch RSS source URLs immediately and clear headlines from the previous language");
assert(/choose\("feed",v=>\["all","suspilne","pravda","ukrinform","rbc","kyiv","bbc"\]\.includes\(v\)\)/.test(html), "All supported RSS source selections must persist across reloads");
assert(/ru:\["Все источники","BBC Русская служба","DW Русский","Радио Свобода","Meduza","Настоящее Время","Новая газета Европа"\]/.test(html), "Russian source labels must match the configured Russian RSS publisher");
assert(/window\.addEventListener\("meteo-language-change",\(\)=>\{feeds=feedsByLanguage\[cfg\.lang\][\s\S]*?renderTicker\(\);loadNews\(\);\}\)/.test(html), "News fallback text and RSS source URLs must refresh when the application language changes");
assert(/newsCacheKey=\(lang,feed\)=>"dailyhubNewsCacheV4:"\+lang\+":"\+feed/.test(html) && /readNewsCache\(lang,feed\)/.test(html) && /readNewsCache\(cfg\.lang,cfg\.feed\)/.test(html) && /legacy\.lang===lang&&legacy\.feed===feed/.test(html), "News cache must be isolated by language and selected source, with safe migration from the previous cache");
assert(/window\.addEventListener\("meteo-language-change",\(\)=>\{[\s\S]*?factController\.abort\(\)[\s\S]*?factRequestId\+\+[\s\S]*?latestFactText=""/.test(html), "Language change must cancel in-flight fact requests and clear stale-language facts");
assert(/savedFetchAt<=now&&now-savedFetchAt<24\*60\*60\*1000/.test(html) && /savedShownAt<=now&&now-savedShownAt<24\*60\*60\*1000/.test(html), "Persisted fact timestamps are not checked for future or stale values");
const factFetchSection=html.slice(html.indexOf("async function fetchNewFact(force)"),html.indexOf("const showNextFact="));
assert(/lastFactFetchAt=\(added>0\|\|!!latestFactText\|\|factQueue\.length>0\)\?Date\.now\(\):0/.test(factFetchSection) && /catch\(error\)[\s\S]*if\(controller\.signal\.aborted\)throw error;[\s\S]*continue;/.test(factFetchSection), "Empty or failed fact batches must retry instead of hiding the ticker for 15 minutes");
assert(/Number\.isFinite\(Number\(x\.at\)\)&&Number\(x\.at\)>=cutoff&&Number\(x\.at\)<=Date\.now\(\)/.test(html), "Fact history must reject expired, invalid, and future timestamps");
assert(/cutoff=Date\.now\(\)-180\*24\*60\*60\*1000/.test(html.slice(html.indexOf("const readFactHistory="),html.indexOf("const factLowValue="))), "Fact history must expire entries older than 180 days");
assert(/JSON\.stringify\(history\)/.test(html) && !/JSON\.stringify\(history\.slice\(-1200\)\)/.test(html), "Fact history writes must retain every displayed fact that is still within the 180-day window");
assert(/if\(!cfg\.facts\)\{[\s\S]*if\(latestFactText\)\{latestFact=null;latestFactText="";lastFactShownAt=0;writeFactStore\(\);\}/.test(html) && /if\(cfg\.facts&&!latestFactText\)/.test(html), "Disabling and re-enabling facts must clear the current fact and resume from the remaining queue");
assert(/latestFact=null;latestFactText="";lastFactShownAt=0;/.test(html) && /cached current fact has already had its one display/.test(html), "A cached fact must be consumed on app startup instead of being replayed");
assert(/isInterestingSummary\(item\)/.test(html), "Wikipedia fact quality filter is missing");
assert(/factNotableSignal/.test(html) && /return factNotableSignal\.test\(text\)/.test(html), "Facts must pass a concrete relevance signal rather than any arbitrary number");
assert(/extract\.length<180/.test(html) && /candidates\.find\(x=>factNotableSignal\.test\(x\)/.test(html), "Facts must have sufficient context and display a sentence containing a concrete interesting detail");
assert(/footballer|politician|actor|singer/.test(html), "Low-value celebrity and political profile topics must be filtered");
assert(/сайтів знайомств/.test(html), "Localized Wikipedia fact quality filter is missing");
assert(/isInterestingFactText\(data\.current\.title,data\.current\.text\)/.test(html) && /!isInterestingFactText\(x\.title,x\.text\)/.test(html), "Cached current facts and queued facts must be revalidated by the new filter");
assert(/factFingerprint\(x\.text\)/.test(html) && /seenFingerprints\.has\(fingerprint\)/.test(html), "Fact queue must reject duplicate content even when Wikipedia article IDs differ");
assert(/historyFingerprints/.test(html) && /fingerprint,at:Date\.now\(\)/.test(html), "Displayed fact fingerprints must be persisted to history");
assert(/saveFactHistory\(fact\)/.test(html) && /saveFactHistory\(next\)/.test(html), "Displayed facts must be saved with their content fingerprints");
const fingerprintStart=html.indexOf(" const factFingerprint=");
const fingerprintEnd=html.indexOf(" const isInterestingFactText=",fingerprintStart);
const fingerprint=vm.runInNewContext("(()=>{"+html.slice(fingerprintStart,fingerprintEnd)+";return factFingerprint;})()");
assert(fingerprint("The Largest Canyon in Mars!")===fingerprint("the largest canyon, in MARS"), "Fact fingerprints must ignore case and punctuation");
assert(fingerprint("Факт про Київ")===fingerprint("ФАКТ, ПРО КИЇВ"), "Fact fingerprints must normalize Cyrillic text");
assert(fingerprint("same fact")===fingerprint("same   fact"), "Fact fingerprints must ignore whitespace differences");
const factFilterStart=html.indexOf(" const factLowValue=");
const factFilterEnd=html.indexOf(" const fetchWikipediaSummary=",factFilterStart);
const factFilter=vm.runInNewContext("(()=>{"+html.slice(factFilterStart,factFilterEnd)+";return {isInterestingSummary,sentenceFromExtract,isInterestingFactText};})()");
const validAstronomy={title:"Valles Marineris",description:"canyon system on Mars",extract:"Valles Marineris is the largest canyon system in the Solar System. "+("It extends across the Martian surface and contains many connected valleys. ").repeat(4)};
assert(factFilter.isInterestingSummary(validAstronomy), "A genuinely notable astronomy fact should pass");
assert(!factFilter.isInterestingSummary({title:"Ordinary Town",description:"settlement",extract:"The town was founded in 1842. "+("It is located in a region with several nearby settlements and has a long municipal history. ").repeat(3)}), "A routine founding year must not qualify as an interesting fact");
assert(!factFilter.isInterestingSummary({title:"John Example",description:"American politician",extract:"John Example was born in 1980 and later became a public official. "+("He served in several local roles and attended school in the region. ").repeat(3)}), "A numeric date must not let a politician biography pass");
assert(factFilter.isInterestingFactText("Незвичайне явище","Це найдавніше відоме поселення в регіоні, яке археологи досліджують уже багато років."), "Ukrainian notable markers must work with Unicode word boundaries");
assert(factFilter.isInterestingFactText("Редкое явление","Это древнейшая известная пещера в данном регионе, которую исследователи изучают уже много лет."), "Russian notable markers must work with Unicode word boundaries");
assert(!factFilter.isInterestingFactText("Обычный город","Город был основан в 1842 году и расположен у реки, рядом с несколькими небольшими поселениями."), "A cached plain date sentence must be rejected");

const nbuDateHelper=html.match(/function parseNbuDateText\(dateText\) \{[\s\S]*?\n      \}/);
assert(nbuDateHelper, "NBU date parser is missing");
const parseNbuDateText=vm.runInNewContext("("+nbuDateHelper[0].replace(/^function parseNbuDateText/, "function")+")");
assert(parseNbuDateText("09.12.2026") && Number.isFinite(parseNbuDateText("09.12.2026").getTime()), "NBU date parser rejects a valid date");
for (const invalidDate of ["31.02.2026","29.02.2025","00.12.2026","12.13.2026","1.12.2026","12.12.26",""]) assert.strictEqual(parseNbuDateText(invalidDate), null, "NBU date parser accepts invalid date: "+invalidDate);
assert(/const base=parseNbuDateText\(rateDateText\);[\s\S]*?if\(!base\)return \{\}/.test(html), "Previous NBU rates must reject invalid dates before cache lookup");
assert(/const rateDate = parseNbuDateText\(dateText\)/.test(html), "NBU rate note must use strict date validation");
assert(/const stale=\/DATA OUTDATED\|ДАННЫЕ УСТАРЕЛИ\|ДАНІ ЗАСТАРІЛІ\//.test(html) && /Data is outdated; showing the last known alert status/.test(html), "Air-alert compact labels must preserve the stale-data warning");
assert(!/parts\.slice\(0,\s*2\)\.join\("\."\)/.test(html), "Future-dated NBU rate notes must not reference an undefined parts variable");
assert(/fuel:currentFuel\(\)/.test(html), "Fuel station query does not include selected fuel");
assert(/return \{data:parsed,headers:response\.headers\}/.test(html) && /const servedFromCache=result\.headers\.get\("X-DailyHub-Cache"\)/.test(html) && /const cachedAt=Number\(result\.headers\.get\("X-DailyHub-Cached-At"\)\)/.test(html), "Fuel loader must retain response headers outside the request closure before reading cache metadata");
assert(/pricesRefreshQueued=false/.test(html) && /if\(loadingPrices\)\{pricesRefreshQueued=true;/.test(html), "A fuel refresh requested during an active load must be queued rather than silently dropped");
assert(/if\(pricesRefreshQueued\)\{pricesRefreshQueued=false;setTimeout\(\(\)=>loadPrices\(\),0\)\}/.test(html), "A queued fuel refresh must run after the active load finishes");
assert(/gsFuelType"\)\.addEventListener\("change",[\s\S]*?renderFavoriteStations\(\);loadStations\(true\)\}/.test(html), "Changing fuel type must reload nearby stations using the newly selected fuel");
assert(/rel="manifest"/.test(html), "PWA manifest link is missing");
assert(/secBar\.setAttribute\("aria-valuenow",String\(elapsedWholeSeconds\)\)/.test(html), "Clock progress does not expose its current value to assistive technology");
assert(/secBar\.setAttribute\("aria-valuetext"/.test(html), "Clock progress has no accessible value text");
assert(/window\.setInterval\(\(\)=>\{if\(!document\.hidden\)updateClockSecondBar\(\)\},1000\)/.test(html), "Clock progress accessibility value must refresh every second while the page is visible");
assert(/const language=document\.documentElement\.lang\|\|"uk",wrap=document\.querySelector\("\.clock-progress-wrap"\)/.test(html) && /language==="en"\?"Current minute progress":language==="ru"\?"Прогресс текущей минуты":"Прогрес поточної хвилини"/.test(html) && /secBar\.setAttribute\("aria-label",secondsLabel\)/.test(html), "Clock progress accessible labels must follow the selected interface language");
const clockBarSection=html.slice(html.indexOf("function updateClockSecondBar()"),html.indexOf("function syncClockSecondBarAnimation()"));
assert(!/animationDelay/.test(clockBarSection), "Clock progress must not retime its running animation on every one-second accessibility update");
assert(/const showNextNewsTitle=\(\)=>\{\s*if\((?:!cfg\.news\|\|)?document\.hidden\|\|document\.body\.classList\.contains\("clock-only-mode"\)\|\|!newsTitles\.length\)return;/.test(html), "News ticker must not rerender while the app is in the background or when news are disabled");
assert(/async function loadNews\(\)\{\s*if\(!cfg\.news\|\|document\.hidden/.test(html) && /const showNextNewsTitle=\(\)=>\{\s*if\(!cfg\.news\|\|document\.hidden/.test(html), "Disabled news must not poll RSS or rotate headlines");
assert(/async function fetchNewFact\(force\)\{\s*if\(!cfg\.facts\|\|document\.hidden/.test(html), "Disabled facts must not request Wikipedia summaries");
assert(/if\(cfg\.news\)loadNews\(\);[\s\S]*newsRequestId\+\+;if\(newsController\)\{newsController\.abort\(\)/.test(html), "Disabling news must abort an in-flight RSS request and re-enabling must refresh it");
assert(/if\(!cfg\.facts\)\{\s*factRequestId\+\+;[\s\S]*factController\.abort\(\)[\s\S]*clearTimeout\(factRotationTimer\)/.test(html), "Disabling facts must abort Wikipedia requests and clear fact rotation timers");
assert(/function updateDim\(\)\{\s*if\(document\.hidden\)return;/.test(html) && /document\.addEventListener\("visibilitychange",\(\)=>\{if\(!document\.hidden\)updateDim\(\)\}\)/.test(html), "Automatic dimming must pause in the background and resynchronize when visible");

const clockSyncSection=html.slice(html.indexOf("function syncClockSecondBarAnimation()"),html.indexOf("let analogFrame=null"));
assert(clockSyncSection.includes("window.requestAnimationFrame(renderClockSecondBarFrame)") && /function renderClockSecondBarFrame\(\)[\s\S]*?secBar\.style\.transform="scaleX\("\+\(elapsedSeconds\/60\)\+"\)"[\s\S]*?window\.requestAnimationFrame\(renderClockSecondBarFrame\)/.test(html), "Clock progress must use a continuous frame-synced animation instead of one-second jumps");
assert(/function isClockSecondBarVisible\(secBar\)[\s\S]*?getClientRects\(\)\.length>0/.test(html) && /isClockSecondBarVisible\(secBar\)/.test(clockSyncSection) && /dailyhub-clock-mode-change",syncClockSecondBarAnimation/.test(html), "Hidden seconds bars must stop their animation loop and restart when the clock-only mode changes");
assert(/window\.requestAnimationFrame\(runAnalogClockFrame\)/.test(html) && /window\.cancelAnimationFrame\(analogFrame\)/.test(html) && /meteo-clock-style-change/.test(html), "Analog clock hands must animate smoothly only while the analog face is active and visible");
assert(/window\.setInterval\(\(\)=>\{if\(!document\.hidden\)updateDashboardClock\(\)\},1000\)/.test(html) && !/updateDashboardClock\(\)\},250\)/.test(html), "Digital clock heartbeat must run once per second, not four times per second");
assert(/#globalSettingsBtn \.settings-icon \{[^}]*animation:none!important;/.test(html) && /#globalSettingsBtn:hover \.settings-icon,#globalSettingsBtn:focus-visible \.settings-icon \{animation:dailyHubGearSpin 1\.2s linear infinite!important;\}/.test(html) && /@media\(prefers-reduced-motion:reduce\)\{#globalSettingsBtn \.settings-icon\{animation:none!important;/.test(html), "Settings gear must remain still at rest and animate only during hover/focus when motion is allowed");
assert(/syncClockSecondBarAnimation\(\)/.test(html) && /document\.addEventListener\("visibilitychange"/.test(html), "Clock progress must resynchronize to wall time after returning from a background tab");
assert(/window\.addEventListener\("pagehide"/.test(html) && /window\.addEventListener\("pageshow"/.test(html) && /cancelAnimationFrame\(analogFrame\)/.test(html), "Clock animations must stop cleanly before page suspension and restart after page restoration");
const alarmLifecycle=html.slice(html.indexOf("function checkAlarm()"),html.indexOf('document.addEventListener("keydown"',html.indexOf("function checkAlarm()")));
assert(/setInterval\(checkAlarm,1000\)/.test(alarmLifecycle) && /document\.addEventListener\("visibilitychange",\(\)=>\{if\(!document\.hidden\)checkAlarm\(\)\}\)/.test(alarmLifecycle) && /window\.addEventListener\("pageshow",checkAlarm\)/.test(alarmLifecycle) && /window\.addEventListener\("focus",checkAlarm\)/.test(alarmLifecycle), "Alarm must retain its heartbeat and recheck after visibility, page restoration, and focus");
const alertPollingSection=html.slice(html.indexOf("setInterval(fetchAirAlert"),html.indexOf("})();",html.indexOf("setInterval(fetchAirAlert")));
assert(/setInterval\(fetchAirAlert,\s*60\s*\*\s*1000\)/.test(alertPollingSection), "Air-alert polling must remain independent of clock-only mode and background data refresh");
assert(/document\.addEventListener\("visibilitychange",\s*function\s*\(\)\s*\{\s*if\s*\(!document\.hidden\)\s*\{[\s\S]*?refreshAllData\(true\)/.test(html), "Dashboard data must refresh when the page becomes visible");
assert(/window\.addEventListener\("online",\s*\(\)\s*=>\s*refreshAllData\(true\)\)/.test(html), "Dashboard weather and rates must retry after network connectivity returns");
const fuelModule=html.slice(html.indexOf("/* Fuel prices, nearby stations and local favorites */"),html.indexOf("<!-- Restore stable dashboard layout -->"));
assert(/async function loadPrices\(\)\{\s*if\(settings\.marketView!=="fuel"\|\|document\.hidden\|\|document\.body\.classList\.contains\("clock-only-mode"\)\)return;/.test(fuelModule) && /async function loadStations\(force=false\)\{\s*if\(settings\.marketView!=="fuel"\|\|document\.hidden\|\|document\.body\.classList\.contains\("clock-only-mode"\)\)return;/.test(fuelModule), "Fuel requests must stay paused while the rates panel is selected, the page is hidden, or clock-only mode is active");
assert(/if\(settings\.marketView==="fuel"\)loadPrices\(\);/.test(fuelModule) && /if\(settings\.marketView==="fuel"\)loadStations\(\);/.test(fuelModule), "Fuel requests must not start during initialization unless fuel is selected");
assert(/if\(showFuel\)\{loadPrices\(\);loadStations\(\);\}[\s\S]*pricesRefreshQueued=false;[\s\S]*priceController\.abort\(\)[\s\S]*stationRequestId\+\+;stationController\.abort\(\)/.test(fuelModule), "Switching to fuel must load data and switching to rates must cancel active fuel requests");
assert(/settings\.marketView!=="fuel"\)return;/.test(fuelModule), "An aborted fuel request must not retry after switching back to exchange rates");
assert(/window\.addEventListener\("online",\(\)=>\{if\(settings\.marketView==="fuel"\)\{loadPrices\(\);loadStations\(true\)\}\}\)/.test(fuelModule), "Network restoration must only reload fuel data when the fuel panel is active");
assert(/document\.addEventListener\("visibilitychange",\(\)=>\{syncFactPassFallback\(\);if\(!document\.hidden\)\{loadNews\(\);if\(Date\.now\(\)-lastFactFetchAt>=FACT_FETCH_INTERVAL\)fetchNewFact\(false\)\}\}\)/.test(html) && /window\.addEventListener\("online",\(\)=>\{loadNews\(\);fetchNewFact\(false\)\}\)/.test(html), "News and fact feeds must recover after visibility and network restoration");

assert(/const reducedMotion=window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches/.test(html) && /if\(isAnalog&&reducedMotion\)updateAnalogHands\(new Date\(\)\)/.test(html), "Analog clock must honor reduced-motion preferences without freezing its displayed time");
assert(html.includes("@media(prefers-reduced-motion:reduce){.clock-bar-fill{animation:none!important;}}") && /secBar\.style\.transform="scaleX\("\+\(elapsedSeconds\/60\)\+"\)"/.test(html), "Reduced-motion clock progress must remain time-accurate without a forced full-width bar");

assert(/id="dailyhub-settings-theme-colors"/.test(html), "Settings gear does not use active theme styling");
assert(/html\[data-theme\] #globalSettingsBtn[\s\S]*?background:var\(--chip-bg\)!important;[\s\S]*?color:var\(--accent\)!important;/.test(html), "Settings gear colors are not bound to theme variables");
assert(/html\[data-theme\] #globalSettingsBtn \.settings-icon[\s\S]*?color:var\(--accent\)!important;/.test(html), "Settings gear icon does not follow the selected accent palette");
assert(html.includes("html[data-theme] #weatherCard #globalSettingsBtn.settings-pill") && html.includes("background:var(--chip-bg)!important;") && html.includes("color:var(--accent)!important;"), "Settings gear button does not follow theme colors");
assert(html.includes("html[data-theme] #weatherCard #globalSettingsBtn .settings-icon"), "Settings gear icon does not override legacy fixed accent color");
assert(html.includes("outline:2px solid var(--accent)!important;") && html.includes("outline-offset:3px!important;"), "Settings gear hover/focus ring does not follow the active accent color");
const gearHoverRules = [...html.matchAll(/#weatherCard #globalSettingsBtn:hover,[\s\S]{0,80}?#weatherCard #globalSettingsBtn:focus-visible\s*\{([^}]*)\}/g)].map(match => match[1]).filter(rule => /outline:/.test(rule));
assert(gearHoverRules.length >= 2 && gearHoverRules.every(rule => /outline:\s*2px solid var\(--accent\)!important/.test(rule) && /border-color:\s*var\(--accent\)!important/.test(rule) && !/rgba\(56,189,248|rgba\(14,165,233/.test(rule)), "High-specificity settings gear hover rules must use the active accent palette");
assert(html.includes("0 0 22px color-mix(in srgb,var(--accent) 28%,transparent)!important;"), "Settings gear hover glow is not theme-aware");
assert(manifest.name === "DailyHub by PhilGood", "PWA manifest name is incorrect");
assert(manifest.start_url === "./" && manifest.scope === "./", "PWA scope/start URL is incorrect");
assert(manifest.icons.some(icon => icon.src.split("?")[0] === "apple-touch-icon.png" && icon.sizes === "180x180" && icon.type === "image/png"), "PWA manifest is missing the 180px Apple touch icon");
assert(/rel="apple-touch-icon"[^>]*apple-touch-icon\.png/.test(html), "Apple touch icon link is missing");
const appleTouchIcon = fs.readFileSync("apple-touch-icon.png");
assert(appleTouchIcon.length > 100 && appleTouchIcon.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])), "Apple touch icon is not a valid PNG");
assert(appleTouchIcon.readUInt32BE(16) === 180 && appleTouchIcon.readUInt32BE(20) === 180, "Apple touch icon must be exactly 180x180 pixels");
const serviceWorker = fs.readFileSync("service-worker.js", "utf8");
assert(/dailyhub-philgood-shell-v20/.test(serviceWorker), "Service worker cache version was not updated");
assert(/key\.startsWith\("dailyhub-philgood-shell-"\)/.test(serviceWorker), "Service worker cleanup must be limited to the DailyHub cache namespace");
assert(/\["meteo-shell-v16", "meteo-shell-v17", "meteo-shell-v18"\]\.includes\(key\)/.test(serviceWorker), "Legacy cleanup must target only known DailyHub cache versions");
assert(!/key\.startsWith\("meteo-shell-"\)/.test(serviceWorker), "Service worker must not delete unrelated origin-wide caches");
assert(manifest.icons.some(icon => icon.src.split("?")[0] === "favicon-32.png" && icon.sizes === "32x32" && icon.type === "image/png"), "PWA manifest is missing the 32px PNG favicon");
const pagesWorkflow = fs.readFileSync(".github/workflows/pages.yml", "utf8");
assert(pagesWorkflow.split("\n").some(line => line.startsWith("          cp ") && line.includes("favicon-32.png") && line.includes("_site/")), "GitHub Pages artifact must include the 32px PNG favicon referenced by the app and manifest");
assert(/rel="icon"[^>]*type="image\/png"[^>]*favicon-32\.png/.test(html), "32px PNG favicon fallback link is missing");
const favicon32 = fs.readFileSync("favicon-32.png");
assert(favicon32.length > 100 && favicon32.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])), "32px favicon is not a valid PNG");
assert(favicon32.readUInt32BE(16) === 32 && favicon32.readUInt32BE(20) === 32, "PNG favicon must be exactly 32x32 pixels");
assert(/favicon-32\\.png/.test(serviceWorker), "32px PNG favicon is not included in service-worker asset caching");
assert(/return cached \|\| response/.test(serviceWorker), "App assets do not fall back to cache on HTTP errors");
assert((serviceWorker.match(/try \{ await cache\.put\((?:request|cacheKey), (?:response\.clone\(\)|storedResponse)\); \} catch \(cacheError\) \{\}/g)||[]).length===3, "Runtime cache writes must be best-effort so quota errors do not discard successful network responses");
assert(/apple-touch-icon\\.png/.test(serviceWorker), "Apple touch icon is not included in service-worker asset caching");
assert(/const appShell = await cache.match\(self.registration.scope\)/.test(serviceWorker), "Offline navigation shell fallback is missing");
assert((serviceWorker.match(/const appShell = await cache.match\(self\.registration\.scope\)/g)||[]).length >= 2, "Offline shell fallback must cover both network failures and HTTP error responses");
assert(/if \(response\) return response/.test(serviceWorker), "Navigation should preserve the server response only when no cached shell exists");
assert(/stationDataStale=true/.test(html), "Nearby stations do not preserve a stale cache on network failure");
assert(/Cached station list \(may be outdated\)/.test(html), "Nearby station stale-cache state is not disclosed");
assert(/WEATHER_CACHE_STATUS_KEY = "meteoWeatherUsingCache"/.test(html), "Weather cache status is not persisted across reloads");
assert(/const ALARM_KEY="meteoAlarm",ALARM_BACKUP_KEY="meteoAlarmBackup"/.test(html), "Alarm backup key is missing");
assert(/const primaryAlarm=readAlarmRecord\(ALARM_KEY\),backupAlarm=readAlarmRecord\(ALARM_BACKUP_KEY\)/.test(html) && /sound:primaryAlarm\.sound\|\|backupAlarm\?\.sound\|\|"classic"/.test(html), "Alarm must recover a valid backup sound when only the primary sound field is invalid");
assert(/const validAlarmSounds=\["classic","digital","gentle","sunrise","raindrop","cosmos","custom"\]/.test(html), "Alarm sound recovery must use the supported sound whitelist");
assert(/typeof value\.enabled==="boolean"/.test(html) && /\^\(\[01\]\\d\|2\[0-3\]\):\[0-5\]\\d\$/.test(html), "Alarm recovery does not validate its enabled state and 24-hour time");
assert(/validAlarmSounds\.includes\(value\.sound\)/.test(html), "Alarm recovery does not validate the saved sound against supported options");
assert(/const readLanguageRecord=key=>/.test(html) && /supported\.includes\(primary\?\.lang\)\?primary\.lang:supported\.includes\(backup\?\.lang\)\?backup\.lang:"uk"/.test(html), "Alarm language reader must ignore invalid primary language values and recover a supported backup language");
assert(/const getLang = \(\) => \{ const read=key=>/.test(html) && /supported\.includes\(primary\?\.lang\)\?primary\.lang:supported\.includes\(backup\?\.lang\)\?backup\.lang:"uk"/.test(html), "Weather animation language reader must validate the primary language and recover the backup language");
assert(/const language=\(\)=>\{const read=key=>/.test(html) && /supported\.includes\(primary\?\.lang\)\?primary\.lang:supported\.includes\(backup\?\.lang\)\?backup\.lang:"uk"/.test(html), "Weather details modal language reader must validate the primary language and recover the backup language");
assert(/localStorage\.setItem\(ALARM_KEY,serialized\)[\s\S]*?localStorage\.setItem\(ALARM_BACKUP_KEY,serialized\)/.test(html), "Alarm save does not update its separate backup");
assert(/catch\(e\)\{alarm=lastSavedAlarm\?\{\.\.\.lastSavedAlarm\}:null;render\(\);status\.textContent=msg\(/.test(html), "Alarm save failure does not restore the last saved state and report the error");
assert(/Alarm saved, but its backup could not be updated\./.test(html), "Alarm backup write failures are not reported");
assert(/if\(!window\.indexedDB\)\{reject\(new Error\("IndexedDB unavailable"\)\);return\}/.test(html) && /Could not open audio file/.test(html), "Custom alarm audio does not handle unavailable IndexedDB");
assert(/req\.onblocked=\(\)=>reject\(new Error\("IndexedDB upgrade blocked"\)\)/.test(html) && /db\.onversionchange=\(\)=>db\.close\(\)/.test(html), "Alarm audio database does not handle blocked upgrades or version changes");
assert(/tx\.onabort=\(\)=>reject\(tx\.error\|\|new Error\("Audio storage aborted"\)\)/.test(html), "Alarm audio storage does not handle transaction aborts");
assert(/!\["mp3","m4a","wav"\]\.includes\(extension\)/.test(html) && /file\.size===0\|\|file\.size>15\*1024\*1024/.test(html), "Custom alarm audio must reject unsupported, empty, or oversized files");
assert(/function stopSound\(\)\{if\(beepTimer\)\{clearInterval\(beepTimer\);beepTimer=null\}/.test(html), "Stopping the alarm does not clear its repeating sound timer");
assert(/if\(navigator\.vibrate\)navigator\.vibrate\(0\)/.test(html), "Stopping the alarm does not cancel vibration");
assert(/function checkAlarm\(\)\{if\(!alarm\?\.enabled\|\|ring\.classList\.contains\("open"\)\)return;const now=new Date\(\)/.test(html) && /setInterval\(checkAlarm,1000\)/.test(html), "Alarm polling must check enabled state and avoid duplicate ringing");
assert(/try\{renderWeatherUpdated\(localStorage\.getItem\(WEATHER_UPDATED_KEY\),localStorage\.getItem\(WEATHER_CACHE_STATUS_KEY\)==="1"\);\}catch\(e\)\{renderWeatherUpdated\(null\);\}/.test(html), "Weather update language-change handler does not tolerate blocked browser storage");
assert(/parsed\.format!=="meteo-personal-dates"\|\|parsed\.version!==1\|\|!Array\.isArray\(parsed\.dates\)/.test(html), "Personal-date import does not validate the backup format and version");
assert(/const legacyArray=Array\.isArray\(parsed\)/.test(html), "Personal-date import no longer recognizes legacy array backups");
assert(/The backup is valid, but the dates could not be saved\./.test(html) && /Резервная копия корректна, но сохранить даты не удалось\./.test(html), "Personal-date import does not distinguish storage failures from invalid backup files");
assert(/localStorage\.setItem\(PERSONAL_DATES_KEY,serialized\)/.test(html) && /localStorage\.setItem\(PERSONAL_DATES_BACKUP_KEY,JSON\.stringify\(\{version:1,savedAt:new Date\(\)\.toISOString\(\),dates:clean\}\)\)/.test(html), "Personal-date saves do not update the primary record and independent backup");
assert(/if\(parsed\.length===0\|\|normalized\.length>0\)return normalized/.test(html), "An intentionally empty personal-date list must remain empty instead of resurrecting deleted dates from backup");
assert(/let personalDatesBackupFailed=false/.test(html) && /catch\(e\)\{personalDatesBackupFailed=true;\}/.test(html), "Personal-date backup failures are not tracked separately from primary saves");
assert(/id="calendarStorageStatus" role="status" aria-live="polite" hidden/.test(html), "Personal-date backup warnings have no accessible calendar status region");
assert(/Dates were saved, but the backup could not be updated\./.test(html) && /Даты сохранены, но резервную копию обновить не удалось\./.test(html) && /Дати збережено, але резервну копію не вдалося оновити\./.test(html), "Personal-date backup failures are not reported in all supported languages");
assert(/reportPersonalDatesBackupStatus\(calendarStorageStatus\)/.test(html), "Personal-date add/delete actions do not expose backup failures in the calendar");
assert(/if\(personalDatesBackupFailed\)personalBackupStatus\.textContent\+=/.test(html), "Personal-date import does not report a successful import with a failed backup refresh");
assert(/const SETTINGS_KEY="meteoBentoSettings",SETTINGS_BACKUP_KEY="meteoBentoSettingsBackup"/.test(html), "Settings backup key is missing");
assert(/const readAllSettings=\(\)=>\{const backup=readSettingsRecord\(SETTINGS_BACKUP_KEY\)\|\|\{\},primary=readSettingsRecord\(SETTINGS_KEY\)\|\|\{\},merged=\{\.\.\.backup,\.\.\.primary\}/.test(html) && /const initialSettings=readAllSettings\(\)/.test(html), "Settings loader must merge backup fields beneath the primary record");
assert(/choose\("theme",v=>\["dark","light"\]\.includes\(v\)\)/.test(html) && /choose\("lang",v=>\["uk","ru","en"\]\.includes\(v\)\)/.test(html) && /choose\("palette",v=>\["cyan","violet","emerald"/.test(html), "Settings recovery must prefer valid primary enum fields and fall back to valid backup fields");
assert(/\["news","facts","church"\]\.forEach\(key=>choose\(key,v=>typeof v==="boolean"\)\)/.test(html) && /choose\("customText",v=>typeof v==="string"\)/.test(html), "Settings recovery must restore valid backup values for malformed boolean and text fields");
assert(/choose\("scale",v=>v!==null&&v!==""&&Number\.isFinite\(Number\(v\)\)\);choose\("speed",v=>v!==null&&v!==""&&Number\.isFinite\(Number\(v\)\)\)/.test(html), "Empty numeric settings must not suppress valid backup values");
assert(/choose\("customBg",v=>typeof v==="string"&&\(v===""\|\|new RegExp/.test(html), "Settings recovery must validate custom background data before choosing the primary value");
assert(/const latest=readAllSettings\(\)/.test(html), "Settings saves must merge the primary and backup records before writing");
assert(/localStorage\.setItem\(SETTINGS_KEY,serialized\)/.test(html) && /let backupSaved=true;try\{localStorage\.setItem\(SETTINGS_BACKUP_KEY,serialized\)\}catch\(e\)\{backupSaved=false\}/.test(html) && /Settings saved, but the backup could not be updated\./.test(html) && /Настройки сохранены, но резервную копию обновить не удалось\./.test(html) && /Налаштування збережено, але резервну копію не вдалося оновити\./.test(html), "Settings save must preserve the primary write and disclose a failed backup write in all languages");
assert(/const saveStatus=\(\)=>/.test(html) && /id="settingsSaveStatus"/.test(html) && /Changes may be lost after reload\./.test(html), "Settings persistence failures are not reported accessibly to the user");
assert(/const latest=readAllSettings\(\)/.test(html) && /const merged=\{\.\.\.latest,\.\.\.cfg\}/.test(html), "Settings save must preserve recovered backup fields when the primary record is partial or damaged");
assert(/WEATHER_LOCATION_KEY="meteoWeatherLocation",WEATHER_LOCATION_BACKUP_KEY="meteoWeatherLocationBackup"/.test(html) && /for\(const key of \[WEATHER_LOCATION_KEY,WEATHER_LOCATION_BACKUP_KEY\]\)/.test(html), "Selected weather city does not recover from its backup");
assert(/for\(const key of \[WEATHER_LOCATION_KEY,WEATHER_LOCATION_BACKUP_KEY\]\)/.test(html), "Selected weather city loader does not validate the primary record before trying the backup");
assert(/const weatherLoc=\(\)=>\{const valid=x=>/.test(html) && /meteoWeatherLocationBackup/.test(html.slice(html.indexOf("const weatherLoc=()=>"),html.indexOf("const haversine="))), "Fuel station search does not recover the selected city from its backup");
assert((html.match(/meteoBentoSettingsBackup/g)||[]).length>=5, "Language and church visibility readers do not consistently consult the settings backup");
assert(/const showChurch=\(\(\)=>\{const read=key=>/.test(html) && /typeof primary\?\.church==="boolean"\?primary\.church:typeof backup\?\.church==="boolean"\?backup\.church:true/.test(html), "Church holiday visibility must recover a valid backup boolean when the primary field is malformed");
assert(/localStorage\.setItem\(WEATHER_LOCATION_KEY,serialized\)/.test(html) && /localStorage\.setItem\(WEATHER_LOCATION_BACKUP_KEY,serialized\)/.test(html), "Selected weather city does not maintain a separate backup");
assert(/let primarySaved=false,backupSaved=false/.test(html), "Weather city selection does not track primary and backup storage independently");
assert(/meteo-weather-location-change",\(\)=>\{weatherRequestId\+\+;if\(weatherController\)weatherController\.abort\(\);refreshAllData\(true\);\}\)/.test(html), "Weather location refresh must preserve the in-memory city when browser storage is unavailable");
assert(/window\.addEventListener\("offline",showOfflineStatus\)/.test(html), "Losing the network must immediately show an offline status");
assert(/if\s*\(navigator\.onLine===false\)\{showOfflineStatus\(\);return;\}/.test(html), "Offline refreshes must avoid repeated network requests and preserve cached dashboard data");
assert(/if\(weatherController\)weatherController\.abort\(\);[\s\S]*?if\(alertController\)alertController\.abort\(\)/.test(html), "Going offline must cancel in-flight weather and air-alert requests");
assert(/if\(navigator\.onLine===false\)\{showOfflineStatus\(\);return;\}[\s\S]*?const now = new Date\(\)/.test(html), "An in-flight refresh must retain offline status instead of showing a false retry state");
assert(/Offline • no saved weather data/.test(html) && /Нет интернета • нет сохранённых данных о погоде/.test(html) && /Немає інтернету • немає збережених даних про погоду/.test(html), "Offline status without a previous weather update must be clearly localized");
assert(/Offline • saved data/.test(html) && /Нет интернета • сохранённые данные/.test(html) && /Немає інтернету • збережені дані/.test(html), "Offline status must be localized in all supported languages");
assert(!/meteo-weather-location-change",\(\)=>\{[^}]*weatherLocation=loadWeatherLocation\(\)/.test(html), "Weather location refresh must not overwrite the selected in-memory city with stale storage");
assert(/City selected for this session only: browser storage is unavailable\./.test(html), "Weather city selection does not warn when neither storage record can be saved");
assert(/City saved, but its backup could not be updated\./.test(html), "Weather city selection does not report backup write failures");
assert(/const FAV_KEY="meteoFuelFavoriteStations",FAV_BACKUP_KEY="meteoFuelFavoriteStationsBackup"/.test(html), "Favorite fuel stations backup key is missing");
assert(/const getFavorites=\(\)=>\{const read=key=>\{try\{const value=JSON\.parse\(localStorage\.getItem\(key\)\|\|"null"\);if\(!Array\.isArray\(value\)\)return null;const valid=value\.filter\(item=>item&&typeof item==="object"&&item\.id!==undefined&&item\.id!==null\);return value\.length&&!valid\.length\?null:valid/.test(html) && /return read\(FAV_KEY\)\|\|read\(FAV_BACKUP_KEY\)\|\|\[\]/.test(html), "Favorite fuel stations must recover from backup when the primary list is malformed, while preserving an intentionally empty list");
assert(/id="gsFuelStorageStatus" role="status" aria-live="polite"/.test(html), "Fuel storage failures have no accessible status region");
assert(/const setFavorites=a=>\{[\s\S]*?return true;[\s\S]*?return false/.test(html), "Favorite station saves do not report storage success or failure");
assert(/Fuel settings could not be saved\./.test(html) && /Не удалось сохранить настройки топлива\./.test(html), "Fuel settings storage failures are not reported in English and Russian");
assert(/if\(!writeSettings\(\)\)\{settings\.fuelNetworks=previous;renderNetworkOptions\(\);\}/.test(html), "Fuel network selection is not rolled back when browser storage rejects the save");
assert(/if\(!writeSettings\(\)\)\{settings\.fuelType=previous;e\.target\.value=previous;\}/.test(html), "Fuel type selection is not rolled back when browser storage rejects the save");
assert(/localStorage\.setItem\(FAV_KEY,serialized\)[\s\S]*?localStorage\.setItem\(FAV_BACKUP_KEY,serialized\)/.test(html), "Favorite fuel station saves do not update their backup");
assert(/const readSettings=\(\)=>\{const backup=readSettingsRecord\(SETTINGS_KEY\+"Backup"\)\|\|\{\},primary=readSettingsRecord\(SETTINGS_KEY\)\|\|\{\},merged=\{\.\.\.backup,\.\.\.primary\}/.test(html) && /if\(!fuels\[primary\.fuelType\]\)merged\.fuelType=fuels\[backup\.fuelType\]\?backup\.fuelType:"a95"/.test(html), "Fuel type recovery must prefer a valid primary value, then a valid backup, then the default");
assert(/if\(!validNetworks\(primary\.fuelNetworks\)\)merged\.fuelNetworks=validNetworks\(backup\.fuelNetworks\)\?backup\.fuelNetworks:undefined/.test(html), "Fuel network preferences must recover a valid backup when the primary field is malformed");
assert(/if\(!supportedLanguages\.includes\(primary\.lang\)\)merged\.lang=supportedLanguages\.includes\(backup\.lang\)\?backup\.lang:"uk"/.test(html), "Fuel module language must recover a supported backup language when the primary value is invalid");
assert(/const latest=readSettings\(\)/.test(html), "Fuel settings saves must merge the latest recovered settings");
assert(/localStorage\.setItem\(SETTINGS_KEY\+"Backup",serialized\)/.test(html), "Fuel settings module does not refresh the settings backup");
assert(/Cached data • last update: /.test(html) && /Данные из кэша • обновлено: /.test(html) && /Дані з кешу • оновлено: /.test(html), "Weather cached-data status is not clearly localized");
assert(/renderWeatherUpdated\(updated,usedWeatherCache\)/.test(html), "Weather update renderer does not receive the actual cache state");
assert(/sunriseEl\.textContent="--:--";[\s\S]*?sunsetEl\.textContent="--:--";[\s\S]*?daylightEl\.textContent=en\?"-- h -- min":ru\?"-- ч -- мин":"-- год -- хв";[\s\S]*?if\(srMin!==null&&ssMin!==null&&ssMin>srMin\)/.test(html), "Missing or invalid sunrise/sunset data must clear values from the previously selected city");
assert(/Number\.isFinite\(cached\.rates\.USD\)&&cached\.rates\.USD>0&&Number\.isFinite\(cached\.rates\.EUR\)&&cached\.rates\.EUR>0/.test(html), "Cached previous NBU rates must be strictly positive");
assert(/data\.hourly&&data\.hourly\.time!==undefined&&\(!Array\.isArray\(data\.hourly\.time\)/.test(html), "Weather payload validation must reject malformed hourly timestamps");
assert(/data\.daily&&\["temperature_2m_max","temperature_2m_min","weather_code","sunrise","sunset"\]\.some\(key=>data\.daily\[key\]!==undefined&&!Array\.isArray\(data\.daily\[key\]\)\)/.test(html), "Weather payload validation must reject malformed daily forecast arrays");
assert(/Number\.isFinite\(item\.rate\)&&item\.rate>0/.test(html), "Live and cached NBU rates must reject zero, negative, and non-finite values");
assert(/const setRateNote = \(id,dateText\) =>/.test(html) && /el\.dataset\.cached=usedCache\?"true":"false"/.test(html), "NBU cached-rate state is not disclosed or exposed for styling");
assert(/en\?"Cached • ":ru\?"Кэш • ":"Кеш • "/.test(html), "NBU cached-rate label is not localized");
assert(/feed:"all"/.test(html) && /value="all">Все источники/.test(html) && /let latestNewsText="",newsTitles=\[\],newsTitleIndex=0,newsRequestId=0,newsController=null,newsUsingCache=false/.test(html), "All-source news aggregation must be the default and retain cache status state");
assert(/newsUsingCache\?newsCachedLabel:""/.test(html), "Cached news headlines are not visibly distinguished from live headlines");
assert(/newsUsingCache=true/.test(html) && /newsUsingCache=false/.test(html), "News cache status is not updated on cache fallback and successful refresh");
assert(/WEATHER_CACHE_STATUS_KEY\)==="1"/.test(html), "Weather cache status is not restored after reload or language change");
assert(/Date\.now\(\)-cached\.time<7\*24\*60\*60\*1000/.test(html), "Nearby station fallback cache has no seven-day expiry");
const shortLandscapeFix = html.slice(html.indexOf("Extremely short landscape screens cannot fit all cards"));
assert(/html\.device-mobile body #globalSettingsBtn[\s\S]*?position:static!important/.test(shortLandscapeFix), "Settings gear must leave fixed positioning on very short landscape screens to avoid covering dashboard content");
assert(/html\.device-mobile body \.dashboard>\.ticker-card[^}]*display:flex!important/.test(shortLandscapeFix), "Ticker must remain visible in the scrollable very-short landscape layout");
assert(/previewTimer=null/.test(html) && /if\(previewTimer!==null\)\{clearTimeout\(previewTimer\);previewTimer=null\}/.test(html), "Alarm preview timers are not cancelled when a new sound starts or the alarm rings");
const alarmPreviewSection=html.slice(html.indexOf('previewBtn.addEventListener("click"'),html.indexOf("function ringAlarm()"));
assert(/stopSound\(\)/.test(alarmPreviewSection) && /const previewDuration=\["sunrise","raindrop","cosmos"\]\.includes\(alarm\?\.sound\)\?6200:1500/.test(alarmPreviewSection) && /previewTimer=setTimeout/.test(alarmPreviewSection), "Long alarm melody previews must play to completion and clean up their timer");
assert(/function ringAlarm\(\)\{stopSound\(\)/.test(html), "A ringing alarm must cancel any active preview timer before starting alarm audio");
const ipadPortraitWeatherFix=html.slice(html.indexOf('<style id="dailyhub-ipad-portrait-weather-fix">'));
assert(/@media screen and \(orientation:portrait\) and \(min-width:700px\) and \(max-width:1050px\)/.test(ipadPortraitWeatherFix) && /html\.device-tablet #weatherCard \.weather-primary[\s\S]*?height:auto!important;[\s\S]*?min-height:0!important;/.test(ipadPortraitWeatherFix) && /html\.device-tablet #weatherCard \.weather-layout[\s\S]*?height:auto!important;[\s\S]*?min-height:0!important;/.test(ipadPortraitWeatherFix), "iPad portrait weather content must use intrinsic heights to avoid clipping");
assert(/@media screen and \(orientation:portrait\) and \(max-width:430px\)[\s\S]*?html\.device-mobile #weatherCard \.weather-city[\s\S]*?white-space:normal!important;[\s\S]*?overflow:visible!important;[\s\S]*?text-overflow:clip!important;/.test(ipadPortraitWeatherFix), "Long weather city names must wrap fully on narrow portrait phones instead of being ellipsized");

assert(/const active=!!\(!document\.hidden&&cfg\.facts&&latestFactText/.test(html), "Reduced-motion fact rotation must not keep a timeout active while the page is hidden");
assert(/document\.addEventListener\("visibilitychange",\(\)=>\{syncFactPassFallback\(\);if\(!document\.hidden\)/.test(html), "Reduced-motion fact rotation must resynchronize when the page becomes visible again");

const bottomBar = html.slice(html.indexOf('<section class="ticker-card bottom-bar"'), html.indexOf('</section>', html.indexOf('<section class="ticker-card bottom-bar"')) + 10);
assert(bottomBar.includes('<div class="bottom-bar__left">') && bottomBar.includes('class="ticker-track"') && bottomBar.includes('class="bottom-bar__meta"'), "Bottom status bar must preserve its left, flexible center, and right metadata zones");
assert(bottomBar.indexOf('id="lastUpdateChip"') < bottomBar.indexOf('id="globalSettingsBtn"'), "Settings button must immediately follow the last-updated chip in the metadata group");
assert((html.match(/id="globalSettingsBtn"/g)||[]).length===1 && /class="[^"]*\bbottom-bar__settings-btn\b[^"]*"/.test(bottomBar), "There must be one settings button inside the bottom metadata group");
assert(!bottomBar.includes("bottom-bar__settings-label"), "Settings button must remain icon-only");
assert(/html\[data-theme\] #globalSettingsBtn\.bottom-bar__settings-btn\s*\{[\s\S]*?width:auto!important;[\s\S]*?height:26px!important;[\s\S]*?padding:0 9px!important;[\s\S]*?border-radius:999px!important;[\s\S]*?background:var\(--chip-bg\)!important;/.test(html), "Settings button must use the same 26px pill geometry and horizontal padding as the update chip");
assert(/class="chip muted bottom-bar__settings-btn"/.test(bottomBar), "Settings button must share the update chip base classes");

assert(/id="dailyhub-bottom-bar-settings"/.test(html) && /bottom-bar__meta\s*\{[\s\S]*?flex:0 0 auto!important/.test(html), "Bottom metadata group must remain fixed-size and not shrink");
assert(/\.bottom-bar__meta > \* \+ \* \{ margin-left:6px!important; \}/.test(html), "Bottom metadata spacing must use Safari 12-compatible sibling margins");
assert(!/\.ticker-card[^{}]*\{[^}]*\bgap\s*:/.test(html), "Ticker flex layouts must not use the gap property; use sibling margins for Safari 12");
assert(/\.bottom-bar__settings-btn:hover,[\s\S]*?color:var\(--accent\)!important;[\s\S]*?border-color:var\(--accent\)!important/.test(html), "Settings hover and keyboard focus must follow the active theme accent");
assert(/\.bottom-bar__settings-btn,[\s\S]*?background:var\(--chip-bg\)!important;[\s\S]*?color:var\(--text-muted\)!important/.test(html), "Settings button base colors must use theme variables");
assert(/\.bottom-bar__meta #syncChip,[\s\S]*?display:none!important/.test(html), "Compact screens must prioritize the updated chip and settings button without squeezing the metadata group");
assert(/\.bottom-bar \.ticker-track\s*\{ display:block!important; \}/.test(html) && /\.bottom-bar__meta #lastUpdateChip \{ display:inline-flex!important; \}/.test(html), "Compact portrait rules must keep the news ticker and update-time chip visible");

assert(/globalSettingsBtn"\)\.addEventListener\("click",\(\)=>\{if\(panel\.classList\.contains\("open"\)\)return;/.test(html), "Repeated settings-panel open actions must not stack focus traps");
assert(/const show=\(\)=>\{if\(modal\.classList\.contains\("open"\)\)return;updateLabels\(\);/.test(html), "Repeated weather-modal open actions must not stack focus traps");
assert(/function show\(\)\{if\(modal\.classList\.contains\("open"\)\)return;render\(\);/.test(html), "Repeated alarm-modal open actions must not stack focus traps");
assert(/function ringAlarm\(\)\{stopSound\(\);\[\["globalSettings","closeGlobalSettings"\],\["weatherDetailsModal","closeWeatherDetails"\],\["personalDateModal","personalDateClose"\]\]/.test(html), "Alarm ringing must close other modal dialogs and release their focus traps");
assert(/function playSelectedSound\(onFailure\)/.test(html) && /playSelectedSound\(\(\)=>\{if\(ring\.classList\.contains\("open"\)&&!beepTimer\)\{beep\(\);beepTimer=setInterval\(beep,6500\)\}\}\)/.test(html), "Failed custom alarm audio playback must fall back to the built-in alarm tone");

assert(/id="alarmTimeHint" class="alarm-time-hint"/.test(html) && /24-часовой формат/.test(html), "Alarm time input has no clear 24-hour format hint");
assert(/const updateCardLabel=\(\)=>card\.setAttribute\("aria-label",msg\("Відкрити будильник","Открыть будильник","Open alarm"\)\)/.test(html) && /function render\(\)\{[\s\S]*?updateCardLabel\(\)/.test(html) && !/card\.setAttribute\("aria-label","Открыть будильник"\)/.test(html), "Alarm trigger accessible name must follow the selected interface language");
assert(/\$\("alarmRinging"\)\.setAttribute\("aria-label",t\("Будильник","Будильник","Alarm"\)\)/.test(html), "Alarm ringing dialog accessible name must follow the selected interface language");
assert(/const updateSearchLabels=\(\)=>\{button\.textContent=label\([\s\S]*?input\.setAttribute\("aria-label",label\("Пошук міста","Поиск города","Search for a city"\)\)/.test(html), "Weather city search accessible name must follow the selected interface language");
assert(/\$\("refreshNowBtn"\)\.setAttribute\("aria-label",en\?"Refresh now":ru\?"Обновить сейчас":"Оновити зараз"\)/.test(html), "Refresh button accessible name must follow the selected interface language");
assert(/\.alarm-kicker"\)\.textContent=t\("Налаштуй час і вибери мелодію пробудження","Настрой время и выбери мелодию пробуждения","Set the time and choose a wake-up sound"\)/.test(html) && /\.alarm-time-caption"\)\.textContent=t\("Час пробудження","Время пробуждения","Wake-up time"\)/.test(html), "Alarm setup headings must be localized in Ukrainian, Russian, and English");
assert(/#alarmModal \.alarm-sheet\s*\{[\s\S]*?display:flex!important;flex-direction:column!important/.test(html) && /#alarmModal \.alarm-actions #alarmSave\{grid-column:1\/-1/.test(html), "Alarm setup must use a phone-first vertical layout with a prominent primary action");
const alarmUxStyle=(html.match(/<style id="dailyhub-alarm-ux-refresh">([\s\S]*?)<\/style>/)||[])[1]||"";
assert(!!alarmUxStyle && !/color-mix\(|:is\(/.test(alarmUxStyle), "Alarm UX refresh must avoid unsupported modern selectors and color functions for older Safari");
assert(!/width:min\(|clamp\(/.test(alarmUxStyle), "Alarm UX refresh must provide legacy Safari-compatible sizing without min() or clamp()");
assert(/modal\.classList\.contains\("open"\)&&draftTime\?draftTime:alarm\?\.time\|\|"07:00"/.test(html), "Refreshing alarm labels must preserve an in-progress time selection");
assert(/time:time\.value\|\|alarm\?\.time\|\|"07:00",sound:soundSelect\.value/.test(html) && /time:time\.value\|\|alarm\?\.time\|\|"07:00",sound:"custom"/.test(html), "Changing alarm sound or uploading custom audio must not discard the selected time");

const alarmScript=html.slice(html.lastIndexOf("<script>",html.indexOf("function ringAlarm()")),html.indexOf("</script>",html.indexOf("function ringAlarm()")));
assert(/indexedDB\.open\("meteoAlarmMedia",1\)/.test(alarmScript) && /createObjectStore\("audio"\)/.test(alarmScript), "Custom alarm audio must use a dedicated IndexedDB object store");
assert(/objectStore\("audio"\)\.put\(blob,"custom"\)/.test(alarmScript) && /objectStore\("audio"\)\.get\("custom"\)/.test(alarmScript), "Custom alarm audio must be persisted and restored from IndexedDB");
assert(/URL\.createObjectURL\(customBlob\)/.test(alarmScript) && /customAudio\.src=customAudioUrl/.test(alarmScript), "Restored custom alarm audio must be reconnected to the audio element");
assert(/file\.size===0\|\|file\.size>15\*1024\*1024/.test(alarmScript) && /\["mp3","m4a","wav"\]/.test(alarmScript), "Custom alarm audio must reject empty, oversized, and unsupported files");
assert(/now\.getHours\(\)\.toString\(\)\.padStart\(2,"0"\)\+":"\+now\.getMinutes\(\)\.toString\(\)\.padStart\(2,"0"\)===alarm\.time/.test(alarmScript) && /lastFired!==key/.test(alarmScript), "Alarm scheduler must match the selected local minute and suppress duplicate firing within that day");
assert(/function stop\(\)\{ring\.classList\.remove\("open"\)[\s\S]*?stopSound\(\)/.test(alarmScript) && /clearInterval\(beepTimer\)/.test(alarmScript), "Stopping the ringing alarm must cancel repeated audio playback");
assert(/function checkAlarm\(\)/.test(alarmScript) && /setInterval\(checkAlarm,1000\)/.test(alarmScript) && /document\.addEventListener\("visibilitychange",[\s\S]*?checkAlarm\(\)/.test(alarmScript) && /window\.addEventListener\("pageshow",checkAlarm\)/.test(alarmScript) && /window\.addEventListener\("focus",checkAlarm\)/.test(alarmScript), "Alarm time must be rechecked when the app returns to the foreground");


function testAlarmSchedulerBehavior() {
  const start = alarmScript.indexOf("function checkAlarm()");
  const end = alarmScript.indexOf("\n setInterval(checkAlarm,1000)", start);
  assert(start >= 0 && end > start, "Alarm scheduler function could not be isolated for behavioral testing");
  const schedulerSource = alarmScript.slice(start, end).trim();
  let currentTime = new Date("2026-12-10T07:29:59");
  let fired = 0;
  class FakeDate { constructor() { return new Date(currentTime.getTime()); } }
  const context = {
    alarm: { enabled: true, time: "07:30" },
    ring: { classList: { contains: () => false } },
    lastFired: "",
    ringAlarm: () => { fired += 1; },
    Date: FakeDate
  };
  const checkAlarm = vm.runInNewContext("(" + schedulerSource + ")", context);
  checkAlarm();
  assert.strictEqual(fired, 0, "Alarm fired before its selected minute");
  currentTime = new Date("2026-12-10T07:30:00");
  checkAlarm();
  assert.strictEqual(fired, 1, "Alarm did not fire at the selected local minute");
  checkAlarm();
  checkAlarm();
  assert.strictEqual(fired, 1, "Alarm fired more than once during the same minute");
  currentTime = new Date("2026-12-11T07:30:00");
  checkAlarm();
  assert.strictEqual(fired, 2, "Daily alarm did not become eligible on the following day");
  context.alarm.enabled = false;
  currentTime = new Date("2026-12-12T07:30:00");
  checkAlarm();
  assert.strictEqual(fired, 2, "Disabled alarm fired");
}


async function testServiceWorkerCacheIsolation() {
  let activateHandler = null;
  let claimed = false;
  const existingCaches = [
    "dailyhub-philgood-shell-v18",
    "dailyhub-philgood-shell-v20",
    "meteo-shell-v16",
    "meteo-shell-v17",
    "meteo-shell-v18",
    "another-app-cache",
    "meteo-shell-v99"
  ];
  const deletedCaches = [];
  const context = {
    self: {
      registration: { scope: "https://dailyhub.example/" },
      clients: { claim: async () => { claimed = true; } },
      addEventListener: (type, handler) => {
        if (type === "activate") activateHandler = handler;
      }
    },
    caches: {
      keys: async () => existingCaches,
      delete: async key => { deletedCaches.push(key); return true; }
    },
    Promise
  };
  new vm.Script(serviceWorker, { filename: "service-worker-activation.js" }).runInNewContext(context);
  assert.strictEqual(typeof activateHandler, "function", "Service worker activation handler is missing");
  let activationPromise = null;
  activateHandler({ waitUntil: promise => { activationPromise = promise; } });
  assert(activationPromise, "Service worker activation did not register its cleanup task");
  await activationPromise;
  assert.deepStrictEqual(deletedCaches.sort(), [
    "dailyhub-philgood-shell-v18",
    "meteo-shell-v16",
    "meteo-shell-v17",
    "meteo-shell-v18"
  ].sort(), "Service worker must delete only its own current namespace predecessors and explicitly known legacy caches");
  assert(!deletedCaches.includes("another-app-cache") && !deletedCaches.includes("meteo-shell-v99"), "Service worker must preserve unrelated origin-wide caches");
  assert(claimed, "Service worker must claim its clients after cache cleanup");
}

async function testFuelPriceOfflineFallback() {
  const origin = "https://dailyhub.example";
  let fetchHandler = null;
  let matchedKey = null;
  const cachedPayload = { source: "АЗС24", updated_utc: "2026-12-09T18:00:00+00:00", stale: false, prices: [{ fuel: "a95", network: "Test", avg_uah: "55.00" }] };
  const cache = {
    match: async key => {
      matchedKey = key.url;
      return new Response(JSON.stringify(cachedPayload), {
        status: 200,
        headers: { "Content-Type": "application/json", "X-DailyHub-Cached-At": "1796840000000" }
      });
    },
    put: async () => {}
  };
  const context = {
    self: {
      location: { origin },
      registration: { scope: origin + "/" },
      addEventListener: (type, handler) => {
        if (type === "fetch") fetchHandler = handler;
      }
    },
    caches: { open: async () => cache },
    fetch: async () => { throw new Error("Simulated offline network"); },
    Request,
    Response,
    Headers,
    URL
  };
  new vm.Script(serviceWorker, { filename: "service-worker.js" }).runInNewContext(context);
  assert.strictEqual(typeof fetchHandler, "function", "Service worker fetch handler is missing");
  let responsePromise = null;
  fetchHandler({
    request: new Request(origin + "/fuel-prices.json?cacheBust=123"),
    respondWith: promise => { responsePromise = promise; }
  });
  assert(responsePromise, "Fuel price request was not intercepted by the service worker");
  const response = await responsePromise;
  assert(response && response.ok, "Offline fuel request did not return the cached successful response");
  assert.strictEqual(response.headers.get("X-DailyHub-Cache"), "stale", "Offline fuel fallback must explicitly mark the cached response as stale");
  assert.strictEqual(response.headers.get("X-DailyHub-Cached-At"), "1796840000000", "Offline fuel fallback must preserve the original cache timestamp");
  assert.strictEqual(matchedKey, origin + "/fuel-prices.json", "Fuel fallback cache lookup must ignore query parameters");
  const payload = await response.json();
  assert.deepStrictEqual(payload, cachedPayload, "Offline fuel fallback returned unexpected cached data");
  assert(/result\.headers\.get\("X-DailyHub-Cache"\)==="stale"/.test(html), "Fuel loader must detect stale responses served by the service worker");
  assert(/priceDataStale=data\.stale===true\|\|servedFromCache/.test(html), "Fuel loader must disclose cached service-worker prices as stale");
  assert(/Number\.isFinite\(cachedAt\)&&cachedAt>0\?cachedAt/.test(html), "Fuel loader must preserve the original service-worker cache timestamp");
}



async function testServiceWorkerOfflineNavigationAndAssets() {
  const origin = "https://dailyhub.example";
  const shellUrl = origin + "/";
  const shell = new Response("<!doctype html><title>DailyHub cached shell</title>", {
    status: 200, headers: { "Content-Type": "text/html; charset=utf-8" }
  });
  const icon = new Response("cached-icon", { status: 200, headers: { "Content-Type": "image/png" } });
  let fetchHandler = null;
  let networkMode = "offline";
  const cache = {
    match: async (key) => {
      const url = typeof key === "string" ? key : key.url;
      if (url === shellUrl) return shell.clone();
      if (url === origin + "/") return shell.clone();
      if (url === origin + "/favicon-32.png") return icon.clone();
      return null;
    },
    put: async () => {}
  };
  const context = {
    self: {
      location: { origin },
      registration: { scope: shellUrl },
      addEventListener: (type, handler) => {
        if (type === "fetch") fetchHandler = handler;
      }
    },
    caches: { open: async () => cache },
    fetch: async () => {
      if (networkMode === "offline") throw new Error("Simulated offline network");
      if (networkMode === "http-error") return new Response("Not found", { status: 404 });
      return new Response("<!doctype html><title>DailyHub live</title>", { status: 200 });
    },
    Request, Response, Headers, URL
  };
  new vm.Script(serviceWorker, { filename: "service-worker-offline-navigation.js" }).runInNewContext(context);
  assert.strictEqual(typeof fetchHandler, "function", "Service worker fetch handler is missing");

  const request = { method: "GET", url: shellUrl, mode: "navigate" };
  let responsePromise = null;
  fetchHandler({ request, respondWith: promise => { responsePromise = promise; } });
  assert(responsePromise, "Navigation request was not intercepted");
  let response = await responsePromise;
  assert.strictEqual(response.status, 200, "Offline navigation did not return the cached app shell");
  assert((await response.text()).includes("DailyHub cached shell"), "Offline navigation returned the wrong cached document");

  networkMode = "http-error";
  responsePromise = null;
  fetchHandler({ request, respondWith: promise => { responsePromise = promise; } });
  response = await responsePromise;
  assert.strictEqual(response.status, 200, "HTTP error navigation did not fall back to the cached app shell");
  assert((await response.text()).includes("DailyHub cached shell"), "HTTP error fallback returned the wrong cached document");

  networkMode = "offline";
  responsePromise = null;
  fetchHandler({
    request: { method: "GET", url: origin + "/favicon-32.png", mode: "no-cors" },
    respondWith: promise => { responsePromise = promise; }
  });
  assert(responsePromise, "Static app asset was not intercepted");
  response = await responsePromise;
  assert.strictEqual(response.status, 200, "Offline static asset did not fall back to cache");
  assert.strictEqual(await response.text(), "cached-icon", "Offline static asset fallback returned the wrong cached asset");
}

testAlarmSchedulerBehavior();
testFuelPriceOfflineFallback().then(testServiceWorkerCacheIsolation).then(testServiceWorkerOfflineNavigationAndAssets).then(() => {
  console.log("DailyHub checks passed:", scriptCount, "scripts;", styleCount, "styles;", ids.length, "unique IDs; fuel offline fallback verified.");
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
