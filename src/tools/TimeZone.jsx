// TIME ZONE CONVERTER: pick a base zone and compare it with a region. Rules come from the browser.
import { useEffect, useMemo, useState } from "react";
import { Info } from "lucide-react";
import { Field, useStored } from "../ui.jsx";
import CopyButton from "../CopyButton.jsx";
import { Combobox, ComboboxContent, ComboboxEmpty, ComboboxInput, ComboboxItem, ComboboxList } from "@/components/ui/combobox";

const NAMES = Object.fromEntries("AL:Alabama,AK:Alaska,AZ:Arizona,AR:Arkansas,CA:California,CO:Colorado,CT:Connecticut,DE:Delaware,DC:District of Columbia,FL:Florida,GA:Georgia,HI:Hawaii,ID:Idaho,IL:Illinois,IN:Indiana,IA:Iowa,KS:Kansas,KY:Kentucky,LA:Louisiana,ME:Maine,MD:Maryland,MA:Massachusetts,MI:Michigan,MN:Minnesota,MS:Mississippi,MO:Missouri,MT:Montana,NE:Nebraska,NV:Nevada,NH:New Hampshire,NJ:New Jersey,NM:New Mexico,NY:New York,NC:North Carolina,ND:North Dakota,OH:Ohio,OK:Oklahoma,OR:Oregon,PA:Pennsylvania,RI:Rhode Island,SC:South Carolina,SD:South Dakota,TN:Tennessee,TX:Texas,UT:Utah,VT:Vermont,VA:Virginia,WA:Washington,WV:West Virginia,WI:Wisconsin,WY:Wyoming".split(",").map((p) => p.split(":")));
const us = (codes) => codes.split(" ").map((c) => `${NAMES[c.slice(0, 2)]} (${c.slice(0, 2)})${c.slice(2)}`);
const list = (s) => s.split(", ");

// region: [zone id, group name, places]. "*" marks a place split between zones.
const REGIONS = {
  "United States": [["America/New_York", "Eastern", us("CT DE FL* GA IN* KY* ME MD MA MI* NH NJ NY NC OH PA RI SC TN* VT VA WV DC")], ["America/Chicago", "Central", us("AL AR FL* IL IN* IA KS* KY* LA MI* MN MS MO NE* ND* OK SD* TN* TX* WI")], ["America/Denver", "Mountain", us("CO ID* KS* MT NE* NM ND* OR* SD* TX* UT WY")], ["America/Phoenix", "Arizona", us("AZ")], ["America/Los_Angeles", "Pacific", us("CA ID* NV OR* WA")], ["America/Anchorage", "Alaska", us("AK*")], ["America/Adak", "Aleutian", us("AK*")], ["Pacific/Honolulu", "Hawaii", us("HI")]],
  Canada: [["America/St_Johns", "Newfoundland", list("Newfoundland and Labrador*")], ["America/Halifax", "Atlantic", list("Nova Scotia, New Brunswick, Prince Edward Island, Labrador*")], ["America/Toronto", "Eastern", list("Ontario*, Quebec*, Nunavut*")], ["America/Winnipeg", "Central", list("Manitoba, Ontario*, Nunavut*")], ["America/Regina", "Saskatchewan", list("Saskatchewan*")], ["America/Edmonton", "Mountain", list("Alberta, Northwest Territories, Nunavut*, British Columbia*")], ["America/Vancouver", "Pacific", list("British Columbia*")], ["America/Whitehorse", "Yukon", list("Yukon")]],
  Europe: [["Atlantic/Reykjavik", "Iceland", list("Iceland")], ["Europe/London", "Western", list("United Kingdom, Ireland, Portugal")], ["Europe/Berlin", "Central", list("Germany, France, Spain, Italy, Netherlands, Belgium, Switzerland, Austria, Poland, Sweden, Norway, Denmark, Czechia, Hungary")], ["Europe/Athens", "Eastern", list("Greece, Finland, Romania, Bulgaria, Estonia, Latvia, Lithuania, Cyprus, Ukraine")], ["Europe/Istanbul", "Türkiye", list("Türkiye")], ["Europe/Moscow", "Moscow", list("Western Russia, Belarus")]],
  Asia: [["Asia/Karachi", "Pakistan", list("Pakistan")], ["Asia/Kolkata", "India", list("India, Sri Lanka")], ["Asia/Kathmandu", "Nepal", list("Nepal")], ["Asia/Dhaka", "Bangladesh", list("Bangladesh")], ["Asia/Yangon", "Myanmar", list("Myanmar")], ["Asia/Bangkok", "Indochina", list("Thailand, Vietnam, Cambodia, Laos, Western Indonesia")], ["Asia/Manila", "UTC+8", list("Philippines, China, Hong Kong, Singapore, Malaysia, Taiwan")], ["Asia/Tokyo", "Japan and Korea", list("Japan, South Korea")]],
  "Australia and New Zealand": [["Australia/Perth", "Western", list("Western Australia")], ["Australia/Darwin", "Northern", list("Northern Territory")], ["Australia/Adelaide", "Central", list("South Australia")], ["Australia/Brisbane", "Queensland", list("Queensland")], ["Australia/Sydney", "Eastern", list("New South Wales, Victoria, Tasmania, Australian Capital Territory")], ["Pacific/Auckland", "New Zealand", list("New Zealand")]],
  "Middle East and Africa": [["Africa/Lagos", "West Africa", list("Nigeria")], ["Africa/Johannesburg", "Southern Africa", list("South Africa")], ["Africa/Cairo", "Egypt", list("Egypt")], ["Africa/Nairobi", "East Africa", list("Kenya, Ethiopia")], ["Asia/Jerusalem", "Israel", list("Israel")], ["Asia/Riyadh", "Arabia", list("Saudi Arabia, Qatar, Kuwait")], ["Asia/Tehran", "Iran", list("Iran")], ["Asia/Dubai", "Gulf", list("United Arab Emirates, Oman")]],
  "Latin America": [["America/Mexico_City", "Central Mexico", list("Mexico City region")], ["America/Bogota", "Colombia and Peru", list("Colombia, Peru, Ecuador")], ["America/Caracas", "Venezuela", list("Venezuela")], ["America/Santiago", "Chile", list("Chile")], ["America/Sao_Paulo", "Brasília", list("Southeast Brazil")], ["America/Argentina/Buenos_Aires", "Argentina", list("Argentina")]],
};
const BASES = [...new Set(["Asia/Manila", "UTC", ...Object.values(REGIONS).flat().map((z) => z[0])])];
// The device time zone needs no permission. Philippine time is the fallback.
const device = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Manila";
const validZone = (value) => {
  if (typeof value !== "string") return false;
  try { new Intl.DateTimeFormat("en-US", { timeZone: value }); return true; } catch { return false; }
};
const validRegion = (value) => typeof value === "string" && value in REGIONS;
const validClock = (value) => value === "12-hour" || value === "24-hour";

export function createZoneFormatters(zone, clock) {
  return {
    wall: new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric", second: "numeric" }),
    offset: new Intl.DateTimeFormat("en-US", { timeZone: zone, timeZoneName: "shortOffset" }),
    display: new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: clock === "24-hour" ? "h23" : "h12", weekday: "short", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit", timeZoneName: "short" }),
  };
}

// Treat wall-clock parts as UTC only for comparing local dates and offsets.
export function wall(date, formats) {
  const p = Object.fromEntries(formats.wall.formatToParts(date).map((x) => [x.type, +x.value]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}
// Turns a date and time typed for the base zone into a real moment (two passes handle DST).
export function fromWall(value, formats) {
  const guess = Date.parse(value + "Z");
  let time = guess;
  for (let i = 0; i < 2; i++) time = guess - (wall(new Date(time), formats) - Math.floor(time / 1000) * 1000);
  return new Date(time);
}
export function compare(date, baseWall, formats) {
  const a = baseWall, b = wall(date, formats), hours = (b - a) / 36e5, days = Math.floor(b / 864e5) - Math.floor(a / 864e5);
  return { hours: hours ? `${Math.abs(hours)} hours ${hours > 0 ? "ahead" : "behind"}` : "Same time", days: days ? `${Math.abs(days)} day ${days > 0 ? "ahead" : "behind"}` : "Same day" };
}
export function offset(date, formats) {
  return formats.offset.formatToParts(date).find((part) => part.type === "timeZoneName").value.replace(/^GMT/, "UTC");
}

export function TimeZone() {
  const defaultZone = useMemo(device, []);
  const [base, setBase] = useStored("qa-tz-base", defaultZone, validZone), [region, setRegion] = useStored("qa-tz-region", "United States", validRegion), [clock, setClock] = useStored("qa-tz-clock", "12-hour", validClock);
  const [picked, setPicked] = useState(null), [query, setQuery] = useState(""), [, setTick] = useState(0);
  useEffect(() => { const t = setInterval(() => setTick((n) => n + 1), 500); return () => clearInterval(t); }, []);
  const zones = REGIONS[region];
  // Formatter construction is expensive; reuse it between the twice-per-second clock updates.
  const formatters = useMemo(() => new Map([...new Set([base, ...zones.map(([zone]) => zone)])]
    .map((zone) => [zone, createZoneFormatters(zone, clock)])), [base, zones, clock]);
  const baseFormats = formatters.get(base);
  const typed = picked && fromWall(picked.value.length === 16 ? picked.value + ":00" : picked.value, baseFormats);
  const date = picked ? new Date(typed.getTime() + Date.now() - picked.at) : new Date();
  const ok = !Number.isNaN(date.getTime());
  const baseWall = ok ? wall(date, baseFormats) : NaN;
  const input = ok ? new Date(baseWall).toISOString().slice(0, 19) : "";
  const q = query.trim().toLowerCase();
  const placeOptions = [...new Set(zones.flatMap(([, , places]) => places))];
  // Matches a place by name, or a US state by its two-letter code.
  const matches = (place) => q.length === 2 ? place.toLowerCase().includes(`(${q})`) : q.length > 2 && place.toLowerCase().includes(q);
  const zoneData = ok ? zones.map(([zone, name, places]) => {
    const formats = formatters.get(zone);
    return { zone, name, places, hit: places.some(matches), time: formats.display.format(date), offset: offset(date, formats), comparison: compare(date, baseWall, formats) };
  }) : [];
  const found = zoneData.filter(({ hit }) => hit);
  useEffect(() => { if (q) document.querySelector(".zones .hit")?.scrollIntoView({ block: "nearest" }); }, [q]);
  return (<>
    <div className="two">
      <Field label="Base time zone" value={base} onChange={(v) => { setBase(v); setPicked(null); }} options={[...new Set([base, ...BASES])]} />
      <Field label="Compare with" value={region} onChange={(v) => { setRegion(v); setQuery(""); }} options={Object.keys(REGIONS)} />
      <Field label="Clock format" value={clock} onChange={setClock} options={["12-hour", "24-hour"]} />
    </div>
    <Field label="Base date and time" type="datetime-local" step="1" value={input} error={ok ? "" : "Enter a date and time."} onChange={(v) => v && setPicked({ value: v, at: Date.now() })} />
    <p className="timezone-clock-note">{picked ? "The selected date and time continue advancing." : "Live time updates automatically."}</p>
    <div className="bar"><button aria-pressed={!picked} onClick={() => setPicked(null)}>{picked ? "Back to now" : "● Live"}</button></div>
    {ok && <>
      <div className="timezone-live"><span>Base time</span><strong>{baseFormats.display.format(date)}</strong><small>{base} · {offset(date, baseFormats)}</small></div>
      <label className="field timezone-search">
        <span>Find a state, province or country</span>
        <Combobox
          items={placeOptions}
          inputValue={query}
          onInputValueChange={(value) => setQuery(value)}
          value={query || null}
          onValueChange={(value) => setQuery(value || "")}
          autoHighlight
        >
          <ComboboxInput aria-label="Search for a state, province or country" placeholder="Search or choose a place" showClear className="w-full" />
          <ComboboxContent className="timezone-combobox-content">
            <ComboboxEmpty>No place found.</ComboboxEmpty>
            <ComboboxList>{(place) => <ComboboxItem key={place} value={place} className="timezone-combobox-item">{place}</ComboboxItem>}</ComboboxList>
          </ComboboxContent>
        </Combobox>
      </label>
      <datalist id="timezone-place-options">{placeOptions.map((place) => <option key={place} value={place} />)}</datalist>
      {q.length > 1 && <p role="status">{found.length ? found.map(({ name, time }) => `${name}: ${time}`).join(" | ") : "Not found in this region."}</p>}
      <div className="timezone-actions"><h3>Comparison times</h3><CopyButton label="Copy all" value={[`Base (${base}): ${baseFormats.display.format(date)}`, ...zoneData.map(({ name, time }) => `${name}: ${time}`)].join("\n")} /></div>
      <div className="zones timezone-zones">{zoneData.map(({ zone, name, places, hit, time, offset: zoneOffset, comparison }) => (
        <article key={zone} className={hit ? "hit" : ""}><div className="timezone-zone-heading"><div className="timezone-zone-name"><strong>{name}</strong>{hit && <span className="timezone-match">Match</span>}</div><span className="badge">{zoneOffset}</span></div>
          <div className="timezone-time"><b>{time}</b><CopyButton label={`Copy ${name} time`} value={time}>Copy</CopyButton></div>
          <div className="bar"><span className="badge">{comparison.hours}</span><span className="badge">{comparison.days}</span></div>
          <div className="states">{places.map((p) => <span key={p} className={"state" + (matches(p) ? " hit" : "")}>{p}</span>)}</div></article>))}</div>
      <p className="timezone-note"><Info size={16} aria-hidden="true" /><span><strong>* Split time zone:</strong> Some places use different offsets by region. Time-zone rules come from your browser, so keep it updated for the latest daylight-saving changes.</span></p>
    </>}
  </>);
}
