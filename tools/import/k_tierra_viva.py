"""Writes content/liora-projects/tierra-viva/project.json, English and nine overlays, from one structure.

Its own copy is in tierra_viva_strings.txt. T() reuses the translation that the other
projects already carry for a standard label. Run from the repo root.
"""
import collections, glob, json, os, re
from PIL import Image

LO = "es fr de ru ar nl pl no sv".split()
ALL = ["en"] + LO
BASE = "assets/liora/projects/tierra-viva/"
CHECKED = "9 December 2026"


class S(dict):
    """One string in ten languages."""


def number(value, loc):
    whole, _, dec = str(value).partition(".")
    group = {"en": ",", "ar": ",", "es": ".", "de": ".", "nl": "."}.get(loc, " ")
    whole = re.sub(r"(?<=\d)(?=(\d{3})+$)", group, whole)
    return whole + (("." if loc in ("en", "ar") else ",") + dec if dec else "")


def money(value, loc):
    n = number(value, loc)
    return {"en": f"€{n}", "nl": f"€ {n}"}.get(loc, f"{n} €")


def fill(text, loc):
    text = re.sub(r"\{€(\d+)\}", lambda m: money(m[1], loc), text)
    text = re.sub(r"\{([\d.]+)\}", lambda m: number(m[1], loc), text)
    return text.replace("m²", {"ru": "м²", "ar": "م²"}.get(loc, "m²"))


def each(fn):
    return S({l: fn(l) for l in ALL})


X = {}
here = os.path.dirname(os.path.abspath(__file__))
for block in re.split(r"^@", open(f"{here}/tierra_viva_strings.txt", encoding="utf8").read(), flags=re.M)[1:]:
    key, *lines = block.rstrip("\n").split("\n")
    assert len(lines) == 10, (key, len(lines))
    assert key not in X, key
    X[key] = S({l: fill(t, l) for l, t in zip(ALL, lines)})

tm = collections.defaultdict(lambda: {l: collections.Counter() for l in LO})


def harvest(a, b, loc):
    if isinstance(a, str) and isinstance(b, str):
        tm[a][loc][b] += 1
    elif isinstance(a, list) and isinstance(b, list) and len(a) == len(b):
        for x, y in zip(a, b):
            harvest(x, y, loc)
    elif isinstance(a, dict) and isinstance(b, dict):
        for k in a.keys() & b.keys():
            harvest(a[k], b[k], loc)


for path in sorted(glob.glob("content/liora-projects/*/project.json")):
    if "/tierra-viva/" in path or "/marea/" in path:
        continue
    record = json.load(open(path, encoding="utf8"))
    for l in LO:
        harvest(record, record.get("i18n", {}).get(l, {}), l)


def T(text):
    row = tm.get(text)
    assert row and all(row[l] for l in LO), f"no translation in the repo for: {text}"
    return S({"en": text, **{l: row[l].most_common(1)[0][0] for l in LO}})


def same(text):
    return each(lambda l: fill(text, l))


def join(a, sep, b):
    return each(lambda l: a[l] + sep + b[l])


eur = lambda v: each(lambda l: money(v, l))
FROM = T("From")
frm = lambda v: each(lambda l: f"{FROM[l]} {money(v, l)}")
MIN = {"es": "minutos", "fr": "minutes", "de": "Minuten", "ru": "минут", "ar": "دقيقة", "nl": "minuten", "pl": "minut", "no": "minutter", "sv": "minuter"}
mins = lambda n: T("5 minutes") if n == 5 else each(lambda l: f"{n} {MIN.get(l, 'minutes')}")
BEN = T("Benahavís")
Q4 = S(dict(zip(ALL, ["Q4 2028", "T4 2028", "T4 2028", "Q4 2028", "4 кв. 2028", "الربع الرابع 2028", "K4 2028", "IV kw. 2028", "K4 2028", "K4 2028"])))
BEDS = T("4 to 6 bedrooms")
VILLAS = T("Villas")
UC = T("Under construction")


def pic(name, cap, cat="Exteriors"):
    src = f"{BASE}media/{name}.jpg"
    assert os.path.exists(src), src
    return {"src": src, "alt": each(lambda l: f"{cap[l]} · Tierra Viva, {BEN[l]}"), "category": cat, "caption": cap}


room = lambda house, key: each(lambda l: f"{house}: {X[key][l]}")
gallery = [
    pic("estate-at-dusk", X["c_dusk"]), pic("estate-by-day", X["c_day"]), pic("the-gatehouse", X["c_gate"]),
    pic("clubhouse-entrance", X["c_ent"], "Amenities"), pic("clubhouse-pool-terrace", X["c_pool"], "Amenities"),
    pic("clubhouse-roof", X["c_roof"], "Amenities"), pic("clubhouse-gym", X["c_gym"], "Amenities"),
    pic("owners-lounge", X["c_lounge"], "Amenities"), pic("clubhouse-sun-loungers", X["c_sun"], "Amenities"),
    pic("lamborghini-cafe", X["c_cafe"], "Amenities"),
    pic("painite-glass-car-lift", room("Painite", "r_lift")),
    pic("painite-living-room-and-car", room("Painite", "r_livcar"), "Interiors"),
    pic("painite-lounge", room("Painite", "r_livkit"), "Interiors"),
    pic("diamante-at-dusk", room("Diamante", "r_dusk")), pic("diamante-from-the-road", room("Diamante", "r_road")),
    pic("diamante-living-room", room("Diamante", "r_living"), "Interiors"),
    pic("diamante-dining-and-kitchen", room("Diamante", "r_dinkit"), "Interiors"),
    pic("diamante-main-bedroom", room("Diamante", "r_main"), "Bedrooms"),
    pic("zafiro-at-sunset", room("Zafiro", "r_sunset")), pic("zafiro-pool-terrace", room("Zafiro", "r_deck"), "Terraces"),
    pic("zafiro-living-room", room("Zafiro", "r_living"), "Interiors"),
    pic("zafiro-open-plan", room("Zafiro", "r_open"), "Interiors"), pic("zafiro-bedroom", room("Zafiro", "r_bed"), "Bedrooms"),
    pic("esmeralda-terraced-garden", room("Esmeralda", "r_garden")), pic("esmeralda-pool-at-dusk", room("Esmeralda", "r_dusk")),
    pic("esmeralda-infinity-pool", room("Esmeralda", "r_inf"), "Terraces"),
    pic("esmeralda-living-room", room("Esmeralda", "r_living"), "Interiors"),
    pic("esmeralda-kitchen-and-dining", room("Esmeralda", "r_dinkit"), "Interiors"),
    pic("esmeralda-terrace", room("Esmeralda", "r_terr"), "Terraces"), pic("esmeralda-bedroom", room("Esmeralda", "r_bed"), "Bedrooms"),
    pic("benahavis-hills", X["c_hills"], "Location"), pic("masterplan", X["c_mp"], "Location"),
    pic("clubhouse-plan", X["c_clubplan"], "Amenities"),
]


def image(file, cap, caption=False):
    w, h = Image.open(BASE + file).size
    out = {"src": BASE + file, "alt": each(lambda l: f"{cap[l]} · Tierra Viva, {BEN[l]}"), "width": w, "height": h}
    if caption:
        out["caption"] = cap
    return out


FLOORS = {"basement": X["basement"], "ground-floor": T("Ground floor"), "first-floor": T("First floor"), "rooftop": X["roof"]}
NOPRICE = T("Not on the current price list")


def house(slug, name, beds, built, plot, plots, price, text, shots, floors):
    return {
        "id": slug, "name": same(name), "text": X[text], "hero": shots[0], "images": shots[1:], "plots": plots,
        "facts": [[same(str(beds)), T("Bedrooms")], [same(built), X["built"]], [same(plot), T("Plot")], [same(str(len(plots))), X["onplan"]]],
        "price": frm(price) if price else NOPRICE,
        "plans": [{"src": f"{BASE}floorplans/{slug}-{f}.jpg", "label": FLOORS[f], "alt": each(lambda l, f=f: f"{name}, {X['planword'][l]}: {FLOORS[f][l]}")} for f in floors],
    }


F4 = ["basement", "ground-floor", "first-floor", "rooftop"]
houses = [
    house("painite", "Painite", 5, "{689.78} m²", "{2475.71} m²", [32], 0, "painT", ["painite-glass-car-lift", "painite-living-room-and-car", "painite-lounge"], F4[:3]),
    house("diamante", "Diamante", 6, "{871.45} m²", "{2881.26} m²", [27], 0, "diamT", ["diamante-from-the-road", "diamante-living-room", "diamante-main-bedroom"], F4),
    house("zafiro", "Zafiro", 5, "{863}–{1034} m²", "{1507}–{1874} m²", [22, 23, 25, 26, 33, 34, 35, 41], 11350480, "zafT", ["zafiro-at-sunset", "zafiro-living-room", "zafiro-bedroom"], F4),
    house("esmeralda", "Esmeralda", 4, "{680}–{822} m²", "{1005}–{2476} m²", [24, *range(28, 32), *range(36, 41), *range(42, 51)], 8100000, "esmT", ["esmeralda-terraced-garden", "esmeralda-infinity-pool", "esmeralda-living-room"], F4),
]
assert sorted(p for h in houses for p in h["plots"]) == list(range(22, 51))

UNITS = [("TV-ES-142", 4, "738.69", 8100000, "vval"), ("TV-ES-125", 4, "836.65", 9611230, "vsea"),
         ("TV-ZF-123", 5, "1014.69", 11350480, "vsea"), ("TV-ZF-122", 5, "1157.49", 13148700, "vsea")]
PLOTS = [("TV-PT-04", 1890570, "vsg"), ("TV-PT-44", 2127500, "vval"), ("TV-PT-06", 2169410, "vsg"),
         ("TV-PT-46", 2225000, "vval"), ("TV-PT-07", 2517160, "vsg")]
distances = [[X["dsea"], mins(5)], [T("Puerto Banús"), mins(12)], [same("Marbella Club Golden Mile"), mins(16)],
             [same("Nobu Hotel Marbella"), mins(18)], [T("Gibraltar"), mins(40)], [T("Málaga Airport"), mins(45)]]
RECONFIRM = T("Nueva Living reconfirms live pricing, availability and terms before any reservation.")
sourceNote = each(lambda l: X["availC"][l] + " " + X["priceN"][l])

public = {  # everything here is overlaid
    "name": same("Tierra Viva"), "shortName": same("Tierra Viva"),
    "titleHtml": each(lambda l: f"Tierra Viva <em>{X['tag'][l]}</em>"),
    "description": X["desc"], "seoDescription": X["seodesc"], "twitterDescription": X["carddesc"],
    "card": {"order": 5, "label": BEN, "description": X["carddesc"],
             "meta": [[FROM, eur(8100000)], [T("Type"), VILLAS], [T("Status"), UC]]},
    "images": {"hero": image("hero.jpg", X["c_dusk"]), "architecture": image("architecture.jpg", room("Painite", "r_lift"), True),
               "privateViewing": image("private-viewing.jpg", X["c_pool"]), "lifestyle": image("media/clubhouse-entrance.jpg", X["c_ent"])},
    "hero": {"eyebrow": T("New Development / Private Access"), "location": BEN, "startingPrice": frm(8100000), "type": VILLAS, "delivery": Q4},
    "quickFacts": [[T("Starting price"), frm(8100000)], [T("Location"), BEN], [T("Property type"), VILLAS], [T("Bedrooms"), BEDS],
                   [T("Delivery"), Q4], [T("Status"), UC], [T("Design"), X["tag"]], [X["plotsfrom"], eur(1890570)]],
    "overview": {"headlineHtml": X["ideaH"], "copy": [X["idea1"], X["idea2"]],
                 "metrics": [[T("Bedrooms"), BEDS], [X["completion"], Q4], [X["villasfrom"], eur(8100000)], [X["plotsfrom"], eur(1890570)]]},
    "why": {"headlineHtml": T("Why this project <em>matters</em>"), "copy": X["lead"],
            "points": [[T("Who it is for"), X["who"]], [T("What makes it different"), X["idea2"]],
                       [T("Why location matters"), X["setC"]], [T("Why check availability"), X["timing"]]]},
    "architecture": {"headlineHtml": X["mansH"], "copy": [X["idea2"], X["planNote"]], "highlights": [X["m1t"], X["m2t"], X["m3t"]]},
    "residences": {"headlineHtml": X["mansH"], "copy": X["lead"], "items": [
        {"name": h["name"], "meta": [[T("Bedrooms"), h["facts"][0][0]], [X["built"], h["facts"][1][0]], [T("Plot"), h["facts"][2][0]], [T("Price"), h["price"]]],
         "features": [h["text"]]} for h in houses]},
    "privateViewing": {"headlineHtml": T("Take a closer look at <em>the project</em>"),
                       "copy": T("Explore the setting, design and main spaces before asking for the full project information."),
                       "insights": [[T("Architecture"), X["m1t"]], [T("Residence types"), X["lead"]], [T("Lifestyle"), X["clubC"]],
                                    [T("Next step"), T("Nueva Living reconfirms current availability, pricing and terms before any viewing.")]]},
    "lifestyle": {"headlineHtml": X["clubH"], "copy": X["clubC"],
                  "panels": [[each(lambda l, n=n: f"{X['lev'][l]} {n}"), X[f"l{n}"]] for n in (3, 2, 1)]},
    "location": {"headlineHtml": X["setH"], "copy": X["setC"], "mapLabelHtml": BEN, "mapArea": "benahavis", "distances": distances},
    "investment": {"headlineHtml": T("Investment <em>context</em>"), "copy": X["facts"],
                   "cards": [[T("Why timing matters"), X["timing"]], [T("Current information"), RECONFIRM], [T("Long-term appeal"), X["lead"]],
                             [T("Personal use and rental"), T("Suits full-time residents, a lock-and-leave second home, or long-term hold.")]]},
    "trustDossier": {"headlineHtml": T("What to know <em>before you view</em>"),
                     "copy": T("Full developer, licensing and payment terms are provided on request before any reservation."),
                     "cards": [[T("Developer information"), T("Full developer, licensing and payment terms are provided on request before any reservation.")],
                               [T("How the purchase works"), T("Nueva Living confirms the current reservation, contract and payment structure with you directly before any reservation.")],
                               [T("The design collaboration"), X["a1"]], [T("Other options"), X["compare"]]]},
    "timeline": {"headlineHtml": T("What happens <em>next</em>"), "items": [
        ["01", T("Request project information"), T("Receive current availability, pricing and floorplans for the collection.")],
        ["02", T("Compare the options"), X["compare"]],
        ["03", T("Private viewing"), T("Discuss the development and available references with a Nueva Living advisor.")],
        ["04", T("Review before reserving"), T("Confirm payment terms and legal documentation before any reservation.")]]},
    "availability": {"phase": "", "headlineHtml": X["availH"], "copy": X["availC"], "startingPrice": eur(8100000),
                     "priceRange": each(lambda l: f"{money(8100000, l)} - {money(13148700, l)}"), "sourceNote": sourceNote},
    "enquiry": {"headlineHtml": X["enqH"], "copy": T("Share your details and we will send you the current project information."),
                "message": X["enqM"], "note": X["enqN"], "sentMessage": T("Thank you. We have received your enquiry and will be in touch.")},
    "media": {"headlineHtml": T("See the design and <em>the setting</em>"), "copy": X["medC"], "note": X["disR"], "items": gallery},
    "seo": {"title": X["seotitle"], "h1": each(lambda l: f"Tierra Viva{' ' if l == 'fr' else ''}: {X['h1ctx'][l]}"), "h1Context": X["h1ctx"]},
    "faq": [[X["q1"], X["a1"]], [X["q3"], each(lambda l: X["a3"][l] + " " + X["priceN"][l])], [X["q4"], X["a4"]], [X["q2"], X["a2"]],
            [T("Is furniture included in the price?"), X["specN"]], [T("Are floor plans available?"), X["a6"]]],
    "signature": {
        "layout": "tierraviva", "tagline": X["tag"], "lead": X["lead"],
        "heroFacts": [[eur(8100000), X["villasfrom"]], [eur(1890570), X["plotsfrom"]], [same("4–6"), T("Bedrooms")], [Q4, X["completion"]]],
        "chapters": [X["idea"], X["mans"], T("The clubhouse"), X["est"], X["avail"], T("Location"), T("Enquire")],
        "idea": {"kicker": X["idea"], "headlineHtml": X["ideaH"], "copy": [X["idea1"], X["idea2"]],
                 "marks": [{"shape": s, "title": X[k], "text": X[k + "t"], "image": i} for s, k, i in
                           [("edge", "m1", "esmeralda-terrace"), ("hex", "m2", "diamante-dining-and-kitchen"), ("y", "m3", "diamante-living-room")]]},
        "houses": {"kicker": X["mans"], "headlineHtml": X["mansH"], "copy": X["mansC"], "items": houses, "note": X["planNote"]},
        "club": {"kicker": T("The clubhouse"), "headlineHtml": X["clubH"], "copy": X["clubC"], "levelLabel": X["lev"],
                 "levels": [["3", X["l3"]], ["2", X["l2"]], ["1", X["l1"]]], "note": X["clubN"], "image": "clubhouse-entrance",
                 "images": ["clubhouse-pool-terrace", "owners-lounge", "clubhouse-gym", "lamborghini-cafe"]},
        "estate": {"kicker": X["est"], "headlineHtml": X["estH"], "copy": X["estC"], "note": X["estN"], "image": "masterplan"},
        "available": {"kicker": X["avail"], "headlineHtml": X["availH"], "copy": X["availC"], "areaLabel": X["saleable"], "plotLabel": T("Plot"),
                      "plotAreaLabel": X["area"], "onRequest": T("On request"), "viewLabel": T("View"), "views": [X[u[4]] for u in UNITS],
                      "plots": [{"reference": r, "price": eur(p), "view": X[v]} for r, p, v in PLOTS],
                      "notes": [X["priceN"], X["unitN"], X["plotN"]]},
        "spec": {"kicker": T("Specification"), "headlineHtml": X["specH"], "items": [X[f"s{i}"] for i in range(1, 7)], "note": X["specN"]},
        "setting": {"kicker": T("Location"), "image": "estate-by-day"},
        "disclaimer": [X["disR"], X["disI"]],
    },
}


def pick(node, loc):
    if isinstance(node, S):
        return node[loc]
    if isinstance(node, dict):
        return {k: pick(v, loc) for k, v in node.items()}
    if isinstance(node, list):
        return [pick(v, loc) for v in node]
    return node


REPORT = "https://data.fca.org.uk/artefacts/NSM/DirectUpload/NI-000152113/NI-000152113.pdf"
en = pick(public, "en")
en["availability"].update(checkedDate="December 2026", units=[
    {"reference": r, "bedrooms": f"{b} bedrooms", "size": f"{number(m, 'en')} m²", "price": money(p, "en")} for r, b, m, p, _ in UNITS])
en["location"].update(site=[36.4778, -5.0428], siteSource="area-geocode")
en["seo"]["description"] = en["seoDescription"]
en["seo"]["source"] = "developer brochure, developer price list of 7 December 2026, developer half-year report 2026"
record = {
    "slug": "tierra-viva", "output": "property-tierra-viva.html", "archived": False,
    "canonical": "https://nuevaliving.com/property-tierra-viva.html", "template": "signature",
    "schema": {"price": "8100000", "priceCurrency": "EUR", "category": "New development residences", "areaServed": "Benahavís, Costa del Sol"},
    "crm": {
        "developer": "", "realName": "Tierra Viva", "realDeveloper": "DarGlobal", "namePublic": True, "area": "Benahavis", "address": "Benahavís, Málaga",
        "priceMin": 8100000, "priceMax": 13148700, "currency": "EUR", "bedroomsMin": 4, "bedroomsMax": 6, "propertyTypes": ["villa"],
        "totalUnits": 53, "availableUnits": len(UNITS), "constructionStatus": "under_construction", "brochureUrl": "",
        "amenities": ["Private pool", "Gated community", "Gym", "Sauna", "Hammam", "Jacuzzi", "Outdoor pool", "Children's pool", "Children's areas", "Lift", "Social lounge", "Cinema room", "Aerothermal system"],
        "completionEvidence": {"finding": "Q4 2028, under construction, 53 units including construction-ready plots", "source": REPORT, "sourceDate": "24 September 2026",
                               "conflicts": "The project page https://darglobal.co.uk/tierra-viva gives June 2028 (seen in search results only); older press and the HY2025 report give Q4 2027.", "checked": CHECKED},
        "currencyEvidence": {"finding": "EUR", "basis": "The price list has no currency column. An agent page shows a Zafiro at €11,350,478 excluding 10% IVA, which matches TV-ZF-123. No developer page with a euro unit price was found.",
                             "source": "https://alumarealestate.com/tierra-viva-zafiro", "checked": CHECKED},
        "licenceEvidence": {"finding": "none_found", "basis": "No licence is stated in the brochure, the price list or the developer's reports read.", "evidence": "", "source": REPORT, "sourceDate": "24 September 2026", "confidence": "low", "checked": CHECKED},
    },
    "contact": {"whatsappNumber": "46707576709", "whatsappMessage": "Hello, I'd like to speak with an advisor about Tierra Viva."},
    "discovery": {
        "priority": 5, "featured": True, "releaseDate": "2026-12", "price": 8100000, "area": "benahavis", "bedrooms": "4 to 6 bedrooms",
        "status": "Under construction", "availability": "4 villas currently available", "propertyTypes": ["Villa"],
        "lifestyleTags": ["Ultra-Luxury", "Design-Led", "Gated Community", "Clubhouse"], "architectureTags": ["Contemporary", "Exclusive Collection"],
        "locationTags": ["Benahavís", "Sea Views", "Golf View"], "investmentTags": ["Prime Location", "New Development"],
        "practicalTags": ["Under Construction", "Villas", "Private Pool"], "cardTags": ["Benahavís", "Under Construction", "Design-Led"], "completionSort": "2028-4"},
    **en, "licence": {"status": "not_stated", "checked": CHECKED},
    "i18n": {l: pick(public, l) for l in LO},
}
os.makedirs("content/liora-projects/tierra-viva", exist_ok=True)
with open("content/liora-projects/tierra-viva/project.json", "w", encoding="utf8") as out:
    json.dump(record, out, ensure_ascii=False, indent=2)
    out.write("\n")

# Report anything long left in English, a hidden name in public copy, and titles over 62 characters.
def walk(a, b, path=""):
    if isinstance(a, dict):
        for k in a:
            if k in b:
                yield from walk(a[k], b[k], f"{path}.{k}")
    elif isinstance(a, list):
        for i, (x, y) in enumerate(zip(a, b)):
            yield from walk(x, y, f"{path}[{i}]")
    elif isinstance(a, str):
        yield path, a, b


for l in LO:
    for path, a, b in walk(en, record["i18n"][l]):
        if a == b and " " in a and not re.search(r"\.(src|name|shortName)$", path):
            print("same as English", l, path, a)
shown = json.dumps([en, record["i18n"]], ensure_ascii=False)
assert not re.search(r"dar\s*global", shown, re.I)
for l in ALL:
    title, sd = X["seotitle"][l], X["seodesc"][l]
    if len(title) > 62 or len(sd) > 165:
        print("long", l, len(title), len(sd))
print("written:", len(gallery), "gallery images,", len(X), "strings")
