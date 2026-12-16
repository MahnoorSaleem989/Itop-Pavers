"""Single source of truth for iTOP Pavers content.

build.py renders BOTH the visible HTML and the JSON-LD from this file, so the
NAP, service names and town list can never drift apart.

Rules (see CLAUDE.md / docs/seo/plan.md):
- Only state confirmed facts or the client's own published wording (old itoppavers.com, marked "old site").
- Anything unknown is a TODO(client) comment, never a guess.
- Never show the Google review count (user request 2026-11-12).
"""

SITE_URL = 'https://itoppavers.com'          # TODO(client): confirm bare domain vs www (default: bare, www -> 301)

# Google reviews: one data file, src/content/reviews.json (client 2026-12-15). Rating and count stay unset until real reviews show.
import json as _json, pathlib as _pl
REVIEWS_DATA = _json.loads((_pl.Path(__file__).parent / 'content' / 'reviews.json').read_text(encoding='utf-8'))
REVIEWS = REVIEWS_DATA['reviews']
GBP_REVIEWS_URL = REVIEWS_DATA['GBP_REVIEWS_URL']
GBP_WRITE_REVIEW_URL = REVIEWS_DATA['GBP_WRITE_REVIEW_URL'] or GBP_REVIEWS_URL
GBP_MAPS_URL = REVIEWS_DATA.get('GBP_MAPS_URL') or GBP_REVIEWS_URL

# Contact email (client 2026-12-15, Fabio: "info at itop builder"). Used everywhere: pages, footer, legal pages, schema, mailto links.
# The website domain (itoppavers.com) is unchanged. TODO(client): confirm the mailbox exists and receives mail.
CONTACT_EMAIL = 'info@itopbuilder.com'

# Social links (client 2026-12-15: the Instagram link opened a competitor's page and the Facebook link did not work).
# An empty value hides the icon and leaves it out of the schema sameAs. TODO(client): send the real Facebook page URL and
# confirm the iTOP Pavers Instagram account (do not use @itoppaverss: that account does not exist).
SOCIAL_INSTAGRAM_URL = 'https://www.instagram.com/itoppavers/'   # user 2026-12-16: show in the footer (confirmed by the user 2026-11-12)
SOCIAL_FACEBOOK_URL = 'https://www.facebook.com/itoppavers/'     # same; the page is titled "ITop Builder"

# Office hours: one source for the contact page, footer, chat panel, llms.txt and the schema openingHoursSpecification.
# (label, opens, closes, schema days); opens None = closed. Matches itoppools.com. TODO(client): confirm (client 2026-12-15 said the old hours were wrong).
OFFICE_HOURS = [
    ('Mon to Fri', '08:00', '18:00', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday']),
    ('Saturday', '09:00', '13:00', ['Saturday']),
    ('Sunday', None, None, ['Sunday']),
]
def _t(h):  # '08:00' -> '8:00 am'
    H, M = map(int, h.split(':')); return f"{(H - 1) % 12 + 1}:{M:02d} {'am' if H < 12 else 'pm'}"
def _ts(h): return _t(h).replace(':00', '')

BIZ = {
    'name': 'iTOP Pavers',
    'legal_name': 'iTop Pavers LLC',          # old site Privacy/Cookie/Terms
    'phone': '(904) 525-9191',
    'phone_e164': '+19045259191',
    'whatsapp': 'https://wa.me/19045259191?text=Hi%20iTOP%20Pavers%2C%20I%27d%20like%20a%20free%20estimate.',
    'email': CONTACT_EMAIL,
    'street': '6510 Columbia Park Dr, Suite 206',
    'city': 'Jacksonville', 'region': 'FL', 'zip': '32258', 'country': 'US',
    'licence': 'CBC 1264958',
    'experience': '10+ years',
    'days': ' · '.join(f"{l.replace('Saturday', 'Sat')} {_ts(o)} to {_ts(c)}" for l, o, c, _ in OFFICE_HOURS if o),   # from OFFICE_HOURS
    'hours': [(l, f'{_t(o)} to {_t(c)}' if o else 'Closed') for l, o, c, _ in OFFICE_HOURS],
    'hours_spec': [(d, o, c) for l, o, c, d in OFFICE_HOURS if o],
    'instagram': SOCIAL_INSTAGRAM_URL,
    'facebook': SOCIAL_FACEBOOK_URL,
    # TODO(client): Google Business Profile URL -> add to sameAs
    # TODO(client): geo coordinates of the office (GBP pin) -> schema geo
    # TODO(client): founding year -> foundingDate
    'manager': 'Fabio Hesteferson',           # TODO(client): spelling (old site also shows "Hesterferson")
    'slogan': 'Build to last, design to impress.',   # from the iTOP vehicle wrap (client 2026-11-17)
    'google_reviews': REVIEWS_DATA['GBP_REVIEWS_URL'],
    'google_maps': REVIEWS_DATA.get('GBP_MAPS_URL', ''),
}
ADDRESS_ONE_LINE = f"{BIZ['street']}, {BIZ['city']}, {BIZ['region']} {BIZ['zip']}"

# Service area: identical on the page, the map and in the schema.
# 2026-12-13 client: "these are the areas we need to cater" = the 13 areas on the old itoppavers.com, in that order.
TOWNS = [  # name, lat, lon, label always visible, label side, county
    ('Jacksonville', 30.332, -81.656, 1, 'r', 'Duval County'), ('St. Johns', 30.081, -81.548, 1, 'r', 'St. Johns County'),
    ('Nocatee', 30.105, -81.420, 1, 'r', 'St. Johns County'), ('Ponte Vedra', 30.170, -81.430, 0, 'r', 'St. Johns County'),
    ('Ponte Vedra Beach', 30.240, -81.386, 1, 'r', 'St. Johns County'), ('Fruit Cove', 30.111, -81.642, 0, 'l', 'St. Johns County'),
    ('Fleming Island', 30.093, -81.719, 1, 'l', 'Clay County'), ('Orange Park', 30.166, -81.706, 1, 'l', 'Clay County'),
    ('Green Cove Springs', 29.992, -81.678, 1, 'l', 'Clay County'), ('St. Augustine', 29.895, -81.315, 1, 'r', 'St. Johns County'),
    ('Palm Coast', 29.585, -81.208, 1, 'l', 'Flagler County'), ('Yulee', 30.632, -81.606, 1, 'l', 'Nassau County'),
    ('Fernandina Beach', 30.669, -81.462, 1, 'r', 'Nassau County'),
]
COUNTIES = ['Duval County', 'St. Johns County', 'Clay County', 'Nassau County', 'Flagler County']
TOWN_NAMES = [t[0] for t in TOWNS]
OFFICE_LL = (30.19, -81.565)                  # approximate, for the schematic map only (not used in schema)

# ---------------------------------------------------------------- services
PAVER_PROCESS = [  # service pages; client 2026-12-15: a title and one short line each
    ('Visit', 'We measure and help you choose the pavers.'),
    ('Prep', 'We dig, level and compact a solid base.'),
    ('Install', 'Every paver laid tight and cut clean.'),
    ('Finish', 'Edges locked, joints sanded, every detail checked.'),
]
LIVING_PROCESS = [
    ('Visit', 'We measure and talk through how you will use it.'),
    ('Design & approvals', 'We plan it and handle HOA and permits.'),
    ('Build', 'Our crew builds it for Florida weather.'),
    ('Walkthrough', 'We check every detail with you.'),
]

SERVICES = [
  {
    'slug': 'patios', 'name': 'Paver Patios', 'nav': 'Patios', 'group': 'Pavers', 'type': 'Patio', 'img': 'patio-firepit-lake', 'icon': 's-patio',
    'card': 'Gathering space with clean borders and lasting base work.',
    'title': 'Paver Patios in Jacksonville, FL | iTOP Pavers',
    'desc': 'Custom paver patios across Jacksonville, St. Augustine and St. Johns County. Licensed & insured contractor CBC 1264958. Free on-site estimate: (904) 525-9191.',
    'h1': 'Paver patios in Jacksonville & St. Johns County',
    'answer': 'iTOP Pavers designs and builds custom paver patios across Jacksonville, St. Augustine and St. Johns County. Every patio starts with a compacted stone base and edge restraint, so it stays flat through Florida summers, and is finished in the pattern, color and border you choose. Estimates are free.',
    'included': ['Design help with pattern, color and border', 'Excavation and a compacted, layered stone base', 'Pavers laid to pattern with edge restraint', 'Polymeric joint sand, and sealing on request', 'Fire pits, seat walls and steps built in'],
    'why': [('Design options', 'Custom designs tailored to your style and space.'), ('Quality material', 'Durable materials that withstand Florida’s weather.'), ('Minimum upkeep', 'Low-maintenance, long-lasting construction.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('What is the best paver pattern for a patio?', 'It depends on the look and the space. Herringbone gives the strongest interlock and suits busy patios, running bond feels clean and calm, and basketweave adds a traditional texture. iTOP Pavers walks you through the options at your free consultation and shows them on your layout.'),
      ('Can my patio include a fire pit or seat wall?', 'Yes. iTOP Pavers builds fire pits, seat walls and retaining walls in matching block, so they can be designed into the patio from the start rather than added later. See our lakeside fire pit project for an example.'),
      ('How do you stop a paver patio from sinking?', 'Settling is a base problem, not a paver problem. We dig out and compact the native soil, build a compacted crushed-stone base in layers, screed a level sand bed, then lock the pavers in with edge restraint and polymeric joint sand. We do not use fabric under patios in Florida.'),
      ('How long does a paver patio take to build?', 'It depends on the size, site access and any HOA or permit approval. iTOP Pavers gives you a schedule with your written estimate before work begins.'),  # TODO(client): typical duration range
    ],
  },
  {
    'slug': 'driveways', 'name': 'Paver Driveways', 'nav': 'Driveways', 'group': 'Pavers', 'type': 'Driveway', 'img': 'driveway-curved', 'icon': 's-drive',
    'card': 'Interlocking pavers rated for daily vehicle loads.',
    'title': 'Paver Driveways in Jacksonville, FL | iTOP Pavers',
    'desc': 'Paver driveway installation in Jacksonville and St. Johns County: deep compacted base, strong interlock, custom borders. Free estimate: (904) 525-9191.',
    'h1': 'Paver driveways in Jacksonville & St. Johns County',
    'answer': 'iTOP Pavers installs paver driveways across Jacksonville, St. Augustine and St. Johns County. We build a deeper compacted stone base for vehicle loads, lay the pavers in an interlocking pattern that resists shifting, and finish with a clean border, so the driveway stays strong and good-looking for years.',
    'included': ['Layout and pattern advice for vehicle traffic', 'Excavation and a compacted base sized for cars', 'Interlocking pavers with a soldier-course border', 'Joint sand, and sealing on request', 'Matching walkways and entry steps'],
    'why': [('Custom design', 'Designs that match your home’s style.'), ('Lasting durability', 'High-quality pavers built for daily traffic.'), ('Minimum upkeep', 'Low-maintenance, long-lasting construction.'), ('Hassle-free', 'We make your driveway upgrade simple and stress-free.')],
    'faqs': [
      ('Are pavers strong enough for a driveway?', 'Yes. Interlocking concrete pavers on a properly compacted stone base carry everyday vehicle loads well, and because they are individual units they flex with the ground instead of cracking across a slab. A damaged paver can be lifted and replaced.'),
      ('Which paver pattern is best for a driveway?', 'Herringbone, laid at 45° or 90°, is the usual choice for driveways because it has the strongest interlock and resists the twisting force of turning tyres. iTOP Pavers recommends a pattern based on how your driveway is used.'),
      ('Can my driveway have a contrasting border?', 'Yes. A soldier-course border in a contrasting color, such as charcoal around a lighter field, frames the driveway and helps hold the edge. Several of our recent driveways use one.'),
      ('What maintenance does a paver driveway need?', 'Very little: occasional cleaning, topping up joint sand and resealing when the surface needs it. iTOP Pavers offers paving maintenance, including deep cleaning, joint stabilization, sealing and minor repairs.'),
    ],
  },
  {
    'slug': 'pool-decks', 'name': 'Pool Decks', 'nav': 'Pool decks', 'group': 'Pavers', 'type': 'Pool deck', 'img': 'pool-deck', 'icon': 's-pool',
    'card': 'Light, slip-resistant surfaces around the water.',
    'title': 'Paver Pool Decks in Jacksonville & St. Augustine | iTOP',
    'desc': 'Paver and travertine pool decks in Jacksonville, St. Augustine and St. Johns County. Slip-resistant, cooler surfaces with coping. Free estimate: (904) 525-9191.',
    'h1': 'Pool decks in Jacksonville & St. Augustine',
    'answer': 'iTOP Pavers builds paver and travertine pool decks across Jacksonville, St. Augustine and St. Johns County. We help you choose a light, textured surface that stays cooler and safer underfoot, finish the pool edge with coping, and can build the deck together with a new fiberglass pool or screen enclosure.',
    'included': ['Surface advice: pavers or travertine, color and texture', 'Compacted base with slope away from the pool and house', 'Bullnose coping around the pool edge', 'Joint sand, and sealing on request', 'Coordination with pool and screen-enclosure work'],
    'why': [('Designed to fit', 'Designs that complement your pool and landscape.'), ('Safety first', 'Slip-resistant materials for safety around water.'), ('Lasting quality', 'Durable, low-maintenance materials built to last.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('What is the best pool deck material in Florida?', 'Concrete pavers and travertine are both popular. Lighter colors stay cooler in the sun and textured finishes improve grip when wet. Pavers offer the most colors and patterns; travertine has a natural-stone look. See our pavers vs concrete vs travertine comparison.'),
      ('Are paver pool decks slippery?', 'Pavers with a textured surface give good grip around water, and a correctly sloped base sends water away rather than letting it pool. iTOP Pavers recommends slip-resistant finishes for every pool deck.'),
      ('Can you add coping around my pool?', 'Yes. We finish the pool edge with bullnose coping that matches or contrasts with the deck, as on our recent pool deck project.'),
      ('Can you build the deck at the same time as a new pool?', 'Yes. iTOP Pavers installs fiberglass pools and builds pool decks, so both can be planned together with one point of contact.'),
    ],
  },
  {
    'slug': 'walkways', 'name': 'Paver Walkways', 'nav': 'Walkways', 'group': 'Pavers', 'type': 'Walkway', 'img': 'walkway-belgard', 'img_note': 'Example design · Photo: Belgard', 'icon': 's-walk',
    'card': 'Paths that connect the front door, garden and backyard.',
    'title': 'Paver Walkways & Entries in Jacksonville | iTOP Pavers',
    'desc': 'Paver walkways, garden paths and front-entry steps in Jacksonville and St. Johns County. Slip-resistant and built to last. Free estimate: (904) 525-9191.',
    'h1': 'Paver walkways & entries in Jacksonville',
    'answer': 'iTOP Pavers builds paver walkways, garden paths and front-entry steps across Jacksonville, St. Augustine and St. Johns County. Each path sits on a compacted base so it stays level, uses slip-resistant pavers for safety, and can be matched to your driveway or patio so the whole property looks connected.',
    'included': ['Path layout from the driveway to the door and backyard', 'Compacted base and edge restraint', 'Curved or straight designs, steps and landings', 'Slip-resistant, weatherproof pavers', 'Matching colors to your driveway or patio'],
    'why': [('Custom design', 'Designs to match your outdoor style.'), ('Safety', 'Slip-resistant, weatherproof materials.'), ('Minimum upkeep', 'Low-maintenance and built to last.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('Can a walkway match my driveway or patio?', 'Yes. We can use the same paver collection and color, or a complementary border, so the walkway ties the front of the house to the driveway and backyard.'),
      ('Can you build front-entry steps with pavers?', 'Yes. iTOP Pavers builds paver steps and landings, including curved entry steps like those on our front-entry project.'),
      ('Are paver walkways slip-resistant?', 'Textured pavers give good grip in Florida rain, and a level, well-compacted base prevents trip edges from forming over time.'),
      ('Will tree roots or rain move my walkway?', 'A compacted base, edge restraint and polymeric joint sand keep a walkway stable. If a section ever lifts, individual pavers can be removed, the base corrected and the same pavers relaid.'),
    ],
  },
  {
    'slug': 'paving-maintenance', 'name': 'Paving Maintenance', 'nav': 'Paving maintenance', 'group': 'Pavers', 'type': 'Paving maintenance', 'img': 'driveway-terracotta', 'icon': 's-drive',
    'card': 'Cleaning, joint sand, sealing and repairs.',
    'title': 'Paver Sealing & Maintenance in Jacksonville | iTOP Pavers',
    'desc': 'Paver cleaning, sealing, joint sand and repairs in Jacksonville and St. Johns County. Protect color and stop weeds and shifting. Call (904) 525-9191.',
    'h1': 'Paver sealing & maintenance in Jacksonville',
    'answer': 'iTOP Pavers keeps paver patios, driveways and walkways in top condition across Jacksonville, St. Augustine and St. Johns County. Our maintenance service includes deep cleaning, joint stabilization, sealing and minor repairs, which protects color from the Florida sun and helps prevent weeds, stains and shifting pavers.',
    'included': ['Deep cleaning of the paver surface', 'Joint sand replacement and stabilization', 'Sealing to protect and enhance color', 'Minor repairs: lifting and resetting sunken pavers', 'Advice on keeping pavers looking new'],
    'why': [('Prevents damage', 'Helps prevent cracks, stains and surface damage.'), ('Better color', 'Enhances color and texture with professional sealing.'), ('Saves money', 'Avoids costly repairs later.'), ('Hassle-free', 'One visit, done properly.')],
    'faqs': [
      ('What is included in paver maintenance?', 'iTOP Pavers’ maintenance includes deep cleaning, joint stabilization, sealing and minor repairs to keep your pavers in top condition.'),
      ('How often should pavers be sealed?', 'It depends on sun exposure, traffic and the sealer used. We look at the surface during the visit and tell you when sealing will actually help.'),  # TODO(client): typical resealing interval
      ('Can you fix sunken or uneven pavers?', 'Yes. Minor repairs are part of the service: we lift the affected pavers, correct the base underneath and relay them, so the area sits level again.'),
      ('Does sealing change how pavers look?', 'Sealing enhances color and texture and helps protect it from fading in the sun. We can talk through the finish you prefer before we start.'),
    ],
  },
  {
    'slug': 'fiberglass-pools', 'name': 'Fiberglass Pools', 'nav': 'Fiberglass pools', 'group': 'Outdoor Living', 'type': 'Fiberglass pool', 'img': 'fiberglass-pool-example', 'img_note': 'Example design', 'icon': 's-pool',
    'card': 'Resort-style pools installed with matching decks.',
    'title': 'Fiberglass Pool Installation in Jacksonville | iTOP Pavers',
    'desc': 'Fiberglass pool installation with matching paver decks in Jacksonville and Northeast Florida. Durable, low-maintenance, permits handled. Call (904) 525-9191.',
    'h1': 'Fiberglass pools & decks in Northeast Florida',
    'answer': 'iTOP Pavers installs fiberglass pools for Jacksonville and Northeast Florida homeowners, together with the paver deck, coping and screen enclosure around them. Fiberglass is durable and low-maintenance, and because one team plans the pool and the hardscape, the whole backyard is designed to work as one space.',
    'included': ['Pool selection and placement planning', 'HOA, engineering and permit approvals', 'Fiberglass pool installation', 'Paver or travertine deck with coping', 'Optional screen enclosure and outdoor kitchen'],
    'why': [('Resort living', 'Elegant designs for a backyard you live in.'), ('Low maintenance', 'Durable fiberglass built to last.'), ('Fast installation', 'Fiberglass shells install quickly compared with building a pool on site.'), ('One team', 'Pool, deck and enclosure planned together.')],
    'faqs': [
      ('Why choose a fiberglass pool?', 'Fiberglass pools are durable and low-maintenance, and the factory-made shell installs quickly. iTOP Pavers pairs the pool with a paver deck and coping so it looks finished from day one.'),
      ('Can you build the pool deck and screen enclosure too?', 'Yes. iTOP Pavers builds pool decks and screen enclosures, so the whole project is planned and built with one point of contact.'),
      ('Do you handle permits for a pool?', 'Yes. We take care of HOA, engineering and permit approvals as part of the project.'),
      ('How long does a fiberglass pool installation take?', 'It depends on the pool, site access and permit approval times. You get a schedule with your written estimate.'),  # TODO(client): typical duration
    ],
  },
  {
    'slug': 'outdoor-kitchens', 'name': 'Outdoor Kitchens', 'nav': 'Outdoor kitchens', 'group': 'Outdoor Living', 'type': 'Outdoor kitchen', 'img': 'outdoor-kitchen-example', 'img_note': 'Example design', 'icon': 's-kitchen',
    'card': 'Grills, counters and storage built for Florida weather.',
    'title': 'Outdoor Kitchen Builder in Jacksonville, FL | iTOP Pavers',
    'desc': 'Custom outdoor kitchens in Jacksonville and St. Johns County: counters, grill stations and storage on a paver patio, built for Florida weather. Free estimate.',
    'h1': 'Outdoor kitchens in Jacksonville & St. Johns County',
    'answer': 'iTOP Pavers designs and builds custom outdoor kitchens across Jacksonville, St. Augustine and St. Johns County. We plan the counters, grill station and storage around how you cook and entertain, build them on a solid paver patio with durable materials for Florida weather, and can add a pergola for shade.',
    'included': ['Layout planned around how you cook and entertain', 'Counters, grill station and storage', 'Paver patio or extension underneath', 'Optional pergola for shade', 'HOA and permit approvals handled'],
    'why': [('Custom design', 'Tailored to your style and space.'), ('Built for Florida', 'Durable materials that withstand Florida’s weather.'), ('Minimum upkeep', 'Low-maintenance, long-lasting construction.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('What can an outdoor kitchen include?', 'Most of our outdoor kitchens combine counters, a built-in grill station and storage, planned around how you like to cook and entertain. We design it with the patio so everything fits the space.'),
      ('Can an outdoor kitchen go under a pergola?', 'Yes. iTOP Pavers builds pergolas and gazebos, so shade can be designed over the kitchen and dining area as one project.'),
      ('What materials hold up to Florida weather?', 'We use durable, low-maintenance materials chosen to handle Florida sun, heat and rain, and build on a compacted paver base so the kitchen stays level.'),
      ('Do you run gas, water or electric to the kitchen?', 'Ask us during your consultation and we will explain how utilities are handled for your project.'),  # TODO(client): utilities scope (in-house or partner trades?)
    ],
  },
  {
    'slug': 'pergolas-gazebos', 'name': 'Pergolas & Gazebos', 'nav': 'Pergolas & gazebos', 'group': 'Outdoor Living', 'type': 'Pergola or gazebo', 'img': 'pergola-example', 'img_note': 'Example design', 'icon': 's-pergola',
    'card': 'Shade structures sized to your patio.',
    'title': 'Pergolas & Gazebos in Jacksonville, FL | iTOP Pavers',
    'desc': 'Custom pergolas and gazebos in Jacksonville and St. Johns County. Shade and style for your patio or pool deck, with permits handled. Free estimate today.',
    'h1': 'Pergolas & gazebos in Jacksonville',
    'answer': 'iTOP Pavers designs and builds custom pergolas and gazebos across Jacksonville, St. Augustine and St. Johns County. A pergola adds open, filtered shade over a patio or kitchen; a gazebo gives a fully roofed retreat. We size each structure to your space, use durable materials for Florida weather and handle the approvals.',
    'included': ['Design sized to your patio, deck or kitchen', 'Pergola or fully roofed gazebo', 'Durable materials for Florida weather', 'HOA and permit approvals handled', 'Paver patio underneath, if needed'],
    'why': [('Custom design', 'Tailored to your style and space.'), ('Built for Florida', 'Durable materials that withstand Florida’s weather.'), ('Minimum upkeep', 'Low-maintenance, long-lasting construction.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('What is the difference between a pergola and a gazebo?', 'A pergola has an open, slatted roof that gives filtered shade and keeps an airy feel. A gazebo is a free-standing structure with a solid roof that gives full cover from sun and rain.'),
      ('Can a pergola be added over my existing patio?', 'Often, yes. We check the patio, the footing locations and any HOA rules during the free consultation and tell you what will work.'),
      ('Do I need a permit for a pergola?', 'Many structures need HOA approval and some need a permit. iTOP Pavers takes care of HOA, engineering and permit approvals as part of the project.'),
      ('Can you build a pergola with an outdoor kitchen?', 'Yes. Pergolas are often designed over outdoor kitchens and dining areas, and iTOP Pavers builds both.'),
    ],
  },
  {
    'slug': 'retaining-walls-firepits', 'name': 'Retaining Walls & Fire Pits', 'nav': 'Retaining walls & fire pits', 'group': 'Outdoor Living', 'type': 'Fire pit or retaining wall', 'img': 'patio-firepit-lake', 'icon': 's-wall',
    'card': 'Seat walls, grade changes and a place to gather.',
    'title': 'Retaining Walls & Fire Pits in Jacksonville | iTOP Pavers',
    'desc': 'Retaining walls, seat walls and built-in paver fire pits in Jacksonville and St. Johns County. Structure, warmth and style. Free estimate: (904) 525-9191.',
    'h1': 'Retaining walls & fire pits in Jacksonville',
    'answer': 'iTOP Pavers builds retaining walls, seat walls and built-in fire pits across Jacksonville, St. Augustine and St. Johns County. Retaining walls give structure and support where the ground changes level, while a fire pit with a curved seat wall creates a natural place to gather, built in block that matches your patio.',
    'included': ['Retaining walls for grade changes and raised beds', 'Built-in fire pits with seat walls', 'Block that matches or complements your patio', 'Proper base and drainage behind walls', 'Paver patio around the fire pit'],
    'why': [('Custom design', 'Designs that enhance your landscape.'), ('Built to last', 'Durable materials designed to withstand weather and erosion.'), ('Minimum upkeep', 'Low-maintenance, long-lasting construction.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('Are your retaining walls functional or decorative?', 'Both. Our retaining walls provide structural support while enhancing the beauty of your outdoor space.'),  # old site FAQ
      ('Can a fire pit be built into a paver patio?', 'Yes. We often build the fire pit and a curved seat wall as part of the patio, as on our lakeside fire pit project.'),
      ('What is a seat wall?', 'A seat wall is a low wall at sitting height, usually curved around a fire pit or along the edge of a patio, that gives built-in seating without extra furniture.'),
      ('Why does drainage matter behind a retaining wall?', 'Water trapped behind a wall builds pressure and can push it over time. A properly built wall includes a compacted base and a way for water to drain, which is part of how we build them.'),
    ],
  },
  {
    'slug': 'screen-enclosures', 'name': 'Screen Enclosures', 'nav': 'Screen enclosures', 'group': 'Outdoor Living', 'type': 'Screen enclosure', 'img': 'screen-enclosure', 'icon': 's-screen',
    'card': 'Bug-free outdoor rooms over pools and lanais.',
    'title': 'Screen Enclosures in Jacksonville, FL | iTOP Pavers',
    'desc': 'Custom pool and patio screen enclosures in Jacksonville and St. Johns County. Keep bugs and debris out and enjoy the outdoors year-round. Free estimate.',
    'h1': 'Screen enclosures in Jacksonville & St. Johns County',
    'answer': 'iTOP Pavers designs and builds screen enclosures over pools, patios and lanais across Jacksonville, St. Augustine and St. Johns County. A screen enclosure keeps bugs and debris out so you can enjoy fresh air and natural light year-round, and we can build the paver floor underneath as part of the same project.',
    'included': ['Enclosure designed to fit your pool, patio or lanai', 'Keeps bugs and debris out', 'Paver floor underneath, if needed', 'HOA and permit approvals handled', 'Coordination with pool and deck work'],
    'why': [('Fits your space', 'We design an enclosure that fits your space and needs.'), ('Year-round comfort', 'Keeps bugs and debris out.'), ('Minimum upkeep', 'Low-maintenance, long-lasting construction.'), ('Hassle-free', 'A seamless process from design to installation.')],
    'faqs': [
      ('What does a screen enclosure do?', 'It turns a pool or patio into an outdoor room: fresh air and natural light without insects or falling debris, so the space is usable for more of the year.'),
      ('Can you enclose a pool and a patio together?', 'Yes. Our screen enclosure project covers a new paver patio, and enclosures can also span a pool and its deck.'),
      ('Do screen enclosures need a permit?', 'Usually, and many HOAs need to approve the design. iTOP Pavers takes care of HOA, engineering and permit approvals.'),
      ('Can you build the paver floor and the enclosure at the same time?', 'Yes. Building the patio or deck and the enclosure as one project means one schedule and one point of contact.'),
    ],
  },
]
for _s in SERVICES: _s['nav'] = _s['name']   # one name per service everywhere (nav, cards, headings, schema, footer)
SVC = {s['slug']: s for s in SERVICES}

# ---------------------------------------------------------------- general FAQ (visible on / and /faq/)
def _towns_sentence():
    return ', '.join(TOWN_NAMES[:-1]) + ' and ' + TOWN_NAMES[-1]
FAQ = [
  ('What areas does iTOP Pavers serve?', f'iTOP Pavers serves homeowners across Northeast Florida from our office in Jacksonville, including {_towns_sentence()}. If you are nearby but not listed, call {BIZ["phone"]} and we will tell you whether we can take on your project.'),
  ('Is the estimate free, and what does it include?', 'Yes. iTOP Pavers offers free consultations and estimates. We discuss your project, measure the space, give you our recommendations and provide a detailed written estimate, with no obligation.'),
  ('Are pavers better than poured concrete?', 'For most patios, driveways and pool decks, yes. Pavers are more durable, crack-resistant and visually appealing than traditional poured concrete. Because they are individual units on a compacted base, they flex instead of cracking across a slab, and a damaged paver can be replaced on its own.'),
  ('How do pavers hold up to Florida heat, sun and rain?', 'Very well when the base is built right. A compacted stone base and a slight slope move heavy rain away from the house, polymeric joint sand resists washout, and sealing helps protect color from UV. Lighter colors stay cooler underfoot around pools.'),
  ('Do I need a permit or HOA approval for my project?', 'Often, yes. Many Northeast Florida HOAs require design approval, and some projects need a permit. iTOP Pavers takes care of HOA, engineering and permit approvals as part of the project, so you do not have to handle the paperwork.'),
  ('How long does a paver project take?', 'It depends on the size of the area, site access and how long HOA or permit approval takes. iTOP Pavers gives you a schedule with your written estimate before any work begins.'),  # TODO(client): typical durations
  ('Can you build a pool and the deck together?', 'Yes. iTOP Pavers installs fiberglass pools and builds paver pool decks, so the pool, deck, coping and screen enclosure can be planned together with one point of contact.'),
  ('Are your installations covered by a warranty?', 'Yes. iTOP Pavers stands behind its work and offers warranties on materials and craftsmanship. Warranty details vary by service, so ask us for the terms that apply to your project.'),  # old site; TODO(client): confirm still current + terms
  ('What payment methods do you accept? Is financing available?', 'We accept cash, checks, credit and debit cards, and bank transfers. We can also suggest flexible financing plans to make your project more affordable; ask us about available options.'),  # old site; TODO(client): confirm
  ('Can I customise the design of my patio, driveway or walkway?', 'Absolutely. We offer custom designs to match your style, space and how you want to use it, including pattern, paver collection, color blend and border.'),
  ('Do you seal pavers and maintain existing paver areas?', 'Yes. Our paving maintenance includes deep cleaning, joint stabilization, sealing and minor repairs to keep patios, driveways and walkways in top condition.'),
  ('What is the installation process for a new patio, driveway or pool deck?', 'Our process includes a consultation, site preparation, expert installation and finishing touches: edges secured, joints sealed and every detail inspected.'),
]
FAQ += [
  ('Why choose iTOP Pavers in Jacksonville?', f'iTOP Pavers is a licensed and insured Florida contractor ({BIZ["licence"]}) with an office in Jacksonville and {BIZ["experience"]} in construction, building in Florida since 2017. One local crew designs and installs paver patios, driveways, pool decks and walkways across Northeast Florida, handles HOA and permit approvals, and gives free on-site estimates. Read our Google reviews to hear from homeowners we have worked with.'),
  ('Which paver brands does iTOP Pavers install?', 'We install all 14 Tremron paver collections in every color, from tumbled Olde Towne to smooth Park Plaza slabs and coastal Shellstone. Mega Olde Towne is the collection we install most. Belgard pavers are available on request.'),
  ('Do you put fabric under pavers?', 'No. In Northeast Florida we build on compacted native soil and a compacted crushed-stone base, then a screeded sand bed, the pavers with edge restraint, and polymeric joint sand with an optional sealer. That base is what keeps pavers flat.'),
  ('Can I see my pavers before they are installed?', 'Yes. Our online 3D studio shows your chosen Tremron paver, color and pattern laid in a patio, driveway, pool deck or walkway, and we bring real samples to your free on-site estimate so you can see the color in your own light.'),
  ('Do you install pavers in St. Augustine, Ponte Vedra Beach and Nocatee?', f'Yes. iTOP Pavers works across Northeast Florida, including {_towns_sentence()}. Call {BIZ["phone"]} if your town is not listed.'),
  ('How do I get a free paver estimate in Jacksonville?', f'Call or WhatsApp {BIZ["phone"]}, use the 6-question estimate simulator, or send the 4-step estimate form on our website. You can add photos of your yard in our 3D Studio. We call back within one business day to book a free on-site visit, measure the space and give you a detailed written estimate.'),
]
HOME_FAQ = [FAQ[i] for i in (12, 1, 2, 13, 14, 3, 4, 17)]

# ---------------------------------------------------------------- process / advantage
PROCESS = [  # client 2026-12-15: 4 steps, a title and one line each ("one step, no surprise")
    ('Visit', 'We meet at your home, measure and listen.'),
    ('Design & estimate', 'You get a clear design and a written estimate.'),
    ('Build', 'Our own crew builds it, permits included.'),
    ('Enjoy', 'Your new outdoor space, built to last.'),
]
ADVANTAGE = ['Free on-site consultation & estimate', 'HOA, engineering & permit approvals handled', 'Pools, pavers & enclosures from one team',
             f'Licensed & insured Florida contractor {BIZ["licence"]}', f'{BIZ["experience"]} of experience', 'Low-maintenance, long-lasting construction']

# ---------------------------------------------------------------- build-up layers
LAYERS = [  # client 2026-11-17: no geotextile fabric in Florida; stone base, sand, pavers and sealer only
    ('Compacted native soil', 'We dig out to the right depth and compact the soil so the patio never settles unevenly.', 'Native soil'),
    ('Crushed-stone base', 'Laid and compacted in layers. This is what carries the load.', 'Stone base'),
    ('Sand bedding', 'A screeded, level bed that the pavers settle into.', 'Sand bed'),
    ('Pavers & edge restraint', 'Laid to pattern, cut clean at the border and locked in place.', 'Pavers'),
    ('Joint sand & sealer', 'Polymeric sand locks the joints; sealing protects color from the Florida sun.', 'Sealer'),
]

# ---------------------------------------------------------------- laying patterns
PATTERNS = [
    ('h45', 'Herringbone 45°', 'Driveways and busy patios', 'The strongest interlock of the four; resists the twisting of turning tyres.'),
    ('h90', 'Herringbone 90°', 'Patios and pool decks', 'Classic and structured; lines up square with the house and pool.'),
    ('bond', 'Running bond', 'Walkways and narrow spaces', 'Clean, linear and calm; makes narrow areas feel longer.'),
    ('basket', 'Basketweave', 'Courtyards and entries', 'A traditional woven texture with a classic look.'),
]

# ---------------------------------------------------------------- comparison (general material knowledge, no prices)
COMPARE_COLS = ['Concrete pavers', 'Poured concrete', 'Travertine']
COMPARE = [
    ('Looks & options', 'Many colors, textures and patterns', 'Plain or stamped; limited options', 'Natural stone with soft veining'),
    ('Cracking', 'Individual units flex with the ground', 'Slabs can crack across the surface', 'Natural stone; can chip at edges'),
    ('Repairs', 'Lift and replace single pavers', 'Patches rarely match', 'Replace single tiles'),
    ('Heat underfoot', 'Light colors stay cooler', 'Depends on finish and color', 'Stays cool; popular around pools'),
    ('Grip when wet', 'Textured finishes available', 'Depends on finish', 'Tumbled finishes give grip'),
    ('Upkeep', 'Clean, re-sand joints, reseal', 'Reseal; repair cracks', 'Seal to protect from staining'),
    ('Best for', 'Driveways, patios, pool decks, walkways', 'Budget slabs, utility areas', 'Pool decks and patios'),
]

# ---------------------------------------------------------------- paver collections (Tremron product photos)
# Specs and pattern names are Tremron's published product facts (tremron.com collection pages, read 2026-11-13).
PAT_NAMES = {'rr': 'Random running bond', 'rb': 'Running bond', 'stack': 'Stack bond', 'diag': 'Diagonal', 'herr': 'Herringbone',
             'h90': 'Herringbone 90°', 'h45': 'Herringbone 45°', 'basket': 'Basketweave', 'ashlar': 'Ashlar'}
# STUDIO PRODUCT DATA. One entry per collection: 'url' = manufacturer product page, 'sheet' = data sheet PDF ('' = none published),
# 'c' = colors as [file id, name] (swatch img/pavers/{id}-{color}.webp, cut patches {..}-p.webp from assets/pavers/patches.py),
# 'pats' = patterns we can draw to scale, 'more' = other published patterns. Mega Olde Towne first: the line iTOP installs most.
# TODO(client): confirm any Tremron line or color to add or drop; Belgard colors are regional, so Belgard stays catalog-only (BELGARD below).
COLLS = [
    {'id': 'mega-olde-towne', 'url': 'https://www.tremron.com/products/mega-olde-towne/', 'sheet': 'https://www.tremron.com/wp-content/uploads/MOT.pdf', 'name': 'Mega Olde Towne', 'd': 'The Olde Towne look in larger units, for broad patios and pool decks.', 'sizes': '6×9, 9×9 and 9×12 in', 'surface': 'Pillow top', 'finish': 'Standard or antiqued', 'units': [[6, 9], [9, 9], [9, 12]], 'pats': ['rr'], 'more': ['Herringbone'], 'c': [['autumn-blend', 'Autumn Blend'], ['glacier', 'Glacier'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra'], ['granite', 'Granite'], ['heritage', 'Heritage'], ['lions-bridge', 'Lions Bridge'], ['santa-fe', 'Santa Fe']], 'brand': 'Tremron', 'top': 'Most installed by iTOP'},
    {'id': 'olde-towne', 'url': 'https://www.tremron.com/products/olde-towne/', 'sheet': 'https://www.tremron.com/wp-content/uploads/OT.pdf', 'name': 'Olde Towne', 'd': 'Tumbled, multi-size pavers with softened edges. A timeless, old-world look.', 'sizes': '6×4, 6×6 and 6×9 in', 'surface': 'Pillow top', 'finish': 'Standard or antiqued', 'units': [[6, 4], [6, 6], [6, 9]], 'pats': ['rr', 'rb'], 'more': ['Random', 'T-Pattern'], 'c': [['autumn-blend', 'Autumn Blend'], ['glacier', 'Glacier'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra'], ['granite', 'Granite'], ['heritage', 'Heritage'], ['lions-bridge', 'Lions Bridge'], ['santa-fe', 'Santa Fe']], 'brand': 'Tremron'},
    {'id': 'stonehurst', 'url': 'https://www.tremron.com/products/stonehurst/', 'sheet': 'https://www.tremron.com/wp-content/uploads/STONEHURST.pdf', 'name': 'Stonehurst', 'd': 'A textured face with the character of natural cut stone.', 'sizes': '6×9, 9×9 and 9×12 in', 'surface': 'Textured', 'finish': 'Standard or antiqued', 'units': [[6, 9], [9, 9], [9, 12]], 'pats': ['rr'], 'more': ['Herringbone'], 'c': [['autumn-blend', 'Autumn Blend'], ['glacier', 'Glacier'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra'], ['granite', 'Granite'], ['heritage', 'Heritage'], ['lions-bridge', 'Lions Bridge'], ['santa-fe', 'Santa Fe']], 'brand': 'Tremron'},
    {'id': 'stonehurst-smooth', 'url': 'https://www.tremron.com/products/stonehurst-smooth/', 'sheet': 'https://www.tremron.com/wp-content/uploads/stonehurst_smooth_sell_sheets.pdf', 'name': 'Stonehurst Smooth', 'd': 'Stonehurst proportions with a smooth, easy-to-clean top.', 'sizes': '6×9, 9×9 and 9×12 in', 'surface': 'Smooth top', 'finish': '', 'units': [[6, 9], [9, 9], [9, 12]], 'pats': ['rr'], 'more': ['Herringbone'], 'c': [['glacier', 'Glacier'], ['lions-bridge', 'Lions Bridge'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra']], 'brand': 'Tremron'},
    {'id': 'templehurst', 'url': 'https://www.tremron.com/products/templehurst/', 'sheet': 'https://www.tremron.com/wp-content/uploads/templehurst_flyer.pdf', 'name': 'Templehurst', 'd': 'Large, textured stone-look units for a relaxed, natural surface.', 'sizes': '9¼×12½, 12½×12½ and 12½×22 in', 'surface': 'Textured', 'finish': '', 'units': [[9.25, 12.5], [12.5, 12.5], [12.5, 22]], 'pats': ['rr', 'rb'], 'more': ['Random', 'Parquet'], 'c': [['autumn-blend', 'Autumn Blend'], ['cappuccino', 'Cappuccino'], ['glacier', 'Glacier'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra']], 'brand': 'Tremron'},
    {'id': 'templehurst-smooth', 'url': 'https://www.tremron.com/products/templehurst/', 'sheet': '', 'name': 'Templehurst Smooth', 'd': 'Templehurst sizes with a smooth top for a cleaner, modern finish.', 'sizes': '9×12, 12×12 and 12×21 in', 'surface': 'Smooth top', 'finish': '', 'units': [[9, 12], [12, 12], [12, 21]], 'pats': ['rr', 'rb'], 'more': ['Random', 'Parquet'], 'c': [['glacier', 'Glacier'], ['lions-bridge', 'Lions Bridge'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra']], 'brand': 'Tremron'},
    {'id': 'tuscany', 'url': 'https://www.tremron.com/products/tuscany/', 'sheet': '', 'name': 'Tuscany', 'd': 'Small split-face cobbles with an aged, European feel.', 'sizes': '4×4 in', 'surface': 'Hard split', 'finish': '', 'units': [[4, 4]], 'pats': ['stack', 'diag'], 'more': [], 'c': [['glacier', 'Glacier'], ['granite', 'Granite'], ['oak-run', 'Oak Run'], ['sierra', 'Sierra']], 'brand': 'Tremron'},
    {'id': 'park-plaza', 'url': 'https://www.tremron.com/products/park-plaza/', 'sheet': 'https://www.tremron.com/wp-content/uploads/12X12_PARK_PLAZA.pdf', 'name': 'Park Plaza', 'd': 'Smooth, crisp-edged slabs for a clean, contemporary finish.', 'sizes': '8×12 to 24×24 in', 'surface': 'Flat top', 'finish': '', 'units': [[12, 12], [12, 24], [24, 24]], 'pats': ['ashlar', 'stack', 'diag', 'herr'], 'more': ['A & B', 'D', 'F', 'G'], 'c': [['charcoal', 'Charcoal'], ['natural', 'Natural'], ['sandstone', 'Sandstone'], ['tan', 'Tan'], ['taupe', 'Taupe'], ['white', 'White']], 'brand': 'Tremron'},
    {'id': 'plank', 'url': 'https://www.tremron.com/products/plank/', 'sheet': 'https://www.tremron.com/wp-content/uploads/plank_flyer.pdf', 'name': 'Plank', 'd': 'Long, slim planks for a linear, wood-deck rhythm in concrete.', 'sizes': '4×12 and 4×16 in', 'surface': 'Flat top', 'finish': '', 'units': [[4, 12], [4, 16]], 'pats': ['rr', 'rb'], 'more': ['Plank combo herringbone'], 'c': [['charcoal', 'Charcoal'], ['coral', 'Coral'], ['dark-brown', 'Dark Brown'], ['light-huntington', 'Light Huntington'], ['natural-grey', 'Natural Grey'], ['sandstone', 'Sandstone'], ['tan', 'Tan'], ['taupe', 'Taupe'], ['white', 'White']], 'brand': 'Tremron'},
    {'id': 'ultra-combo', 'url': 'https://www.tremron.com/products/ultra-combo/', 'sheet': 'https://www.tremron.com/wp-content/uploads/ultra-combo-data-sheet.pdf', 'name': 'Ultra Combo', 'd': 'Two smooth square and rectangular units that lay quickly and cleanly.', 'sizes': '8¾×8¾ and 8¾×11¾ in', 'surface': 'Smooth top', 'finish': '', 'units': [[8.75, 8.75], [8.75, 11.75]], 'pats': ['rr', 'stack'], 'more': [], 'c': [['glacier', 'Glacier'], ['lions-bridge', 'Lions Bridge'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra']], 'brand': 'Tremron'},
    {'id': 'monaco', 'url': 'https://www.tremron.com/products/monaco/', 'sheet': 'https://www.tremron.com/wp-content/uploads/monaco-sell-sheet.pdf', 'name': 'Monaco', 'd': 'Smooth multi-size pavers in soft, blended tones.', 'sizes': '4×8, 8×8 and 8×12 in', 'surface': 'Smooth top', 'finish': '', 'units': [[4, 8], [8, 8], [8, 12]], 'pats': ['rr', 'stack'], 'more': [], 'c': [['glacier', 'Glacier'], ['lions-bridge', 'Lions Bridge'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra']], 'brand': 'Tremron'},
    {'id': 'shellstone', 'url': 'https://www.tremron.com/products/shellstone/', 'sheet': 'https://www.tremron.com/wp-content/uploads/Tremron-Shellstone-Cut-Sheet.pdf', 'name': 'Shellstone', 'd': 'Ground-shell finish that shows crushed shell, a Florida coastal favorite.', 'sizes': '4×8 to 16×16 in', 'surface': 'Ground shell', 'finish': '', 'units': [[4, 8], [8, 8], [12, 12], [16, 16], [8, 12]], 'pats': ['rb', 'stack', 'h90'], 'more': [], 'c': [['natural', 'Natural'], ['sandstone', 'Sandstone'], ['white', 'White']], 'brand': 'Tremron'},
    {'id': 'aristone', 'url': 'https://www.tremron.com/products/aristone/', 'sheet': 'https://www.tremron.com/wp-content/uploads/Tremron-Aristone-Cut-Sheet.pdf', 'name': 'Aristone', 'd': 'Smooth exposed-aggregate slabs that stay cool and grippy around pools.', 'sizes': '8×8 to 16×16 in', 'surface': 'Exposed aggregate', 'finish': '', 'units': [[8, 8], [12, 12], [16, 16], [8, 12]], 'pats': ['rb', 'stack'], 'more': [], 'c': [['natural', 'Natural'], ['sandstone', 'Sandstone'], ['white', 'White']], 'brand': 'Tremron'},
    {'id': 'brick', 'url': 'https://www.tremron.com/products/4x8-brick/', 'sheet': 'https://www.tremron.com/wp-content/uploads/4X8.pdf', 'name': '4×8 Brick', 'd': 'The classic brick shape, ideal for herringbone driveways and borders.', 'sizes': '4×8 in', 'surface': 'Flat top', 'finish': 'Standard or antiqued', 'units': [[4, 8]], 'pats': ['h90', 'h45', 'basket', 'rb', 'stack'], 'more': ['Parquet'], 'c': [['glacier', 'Glacier'], ['sand-dune', 'Sand Dune'], ['sierra', 'Sierra'], ['granite', 'Granite'], ['charcoal', 'Charcoal'], ['heritage', 'Heritage'], ['lions-bridge', 'Lions Bridge'], ['natural-grey', 'Natural Grey'], ['sandstone', 'Sandstone'], ['santa-fe', 'Santa Fe'], ['tan', 'Tan'], ['taupe', 'Taupe'], ['white', 'White']], 'brand': 'Tremron'},
]
BORD = [{'id': 'charcoal', 'name': 'Charcoal', 'tex': ['brick', 'charcoal']}, {'id': 'match', 'name': 'Matching', 'tex': None}, {'id': 'tan', 'name': 'Tan', 'tex': ['brick', 'tan']}]

# 'Example design' photos come from the old site's media library; origin unconfirmed, so they are never labelled as iTOP jobs
# and are not in PROJ. TODO(client): replace with real iTOP photos of kitchens, pergolas and pools.
# ---------------------------------------------------------------- projects (real iTOP jobs)
PROJ = [  # f = filter group, svc = service slug it belongs to
    {'t': 'Driveway', 'svc': 'driveways', 'img': 'driveway-gated', 'full': 1, 'big': 1, 'title': 'Gated entry driveway', 'sub': 'Tumbled pavers with a charcoal soldier course'},
    {'t': 'Patio', 'svc': 'retaining-walls-firepits', 'img': 'patio-firepit-lake', 'title': 'Lakeside fire pit & seat wall', 'sub': 'Built-in fire pit wrapped by a curved seat wall'},
    {'t': 'Pool deck', 'svc': 'pool-decks', 'img': 'pool-deck', 'title': 'Pool deck & coping', 'sub': 'Blended pavers with bullnose coping'},
    {'t': 'Patio', 'svc': 'walkways', 'img': 'front-entry', 'title': 'Front entry & steps', 'sub': 'Curved paver steps up to the front porch'},
    {'t': 'Outdoor living', 'svc': 'screen-enclosures', 'img': 'screen-enclosure', 'full': 1, 'title': 'Screen enclosure & patio', 'sub': 'Screened outdoor room over a new paver patio'},
    {'t': 'Driveway', 'svc': 'driveways', 'img': 'driveway-curved', 'title': 'Curved driveway', 'sub': 'Charcoal border following the curve'},
    {'t': 'Pool deck', 'svc': 'pool-decks', 'img': 'pool-deck-travertine', 'title': 'Travertine pool deck & spa', 'sub': 'Natural travertine around a raised spa'},
    {'t': 'Patio', 'svc': 'patios', 'img': 'patio-circle', 'full': 1, 'title': 'Circular garden patio', 'sub': 'Round patio with a soldier-course edge'},
    {'t': 'Driveway', 'svc': 'driveways', 'img': 'driveway-long', 'title': 'Long driveway with border', 'sub': 'Light blend framed in charcoal'},
    {'t': 'Driveway', 'svc': 'paving-maintenance', 'img': 'driveway-terracotta', 'title': 'Terracotta-blend driveway', 'sub': 'Warm tones to match a tile roof'},
    {'t': 'Driveway', 'svc': 'driveways', 'img': 'driveway-3car', 'title': 'Three-car driveway', 'sub': 'Full replacement in a tan blend'},
    {'t': 'Driveway', 'svc': 'driveways', 'img': 'driveway-border', 'title': 'Driveway with soldier border', 'sub': 'Clean lines from the street to the door'},
]
PROJ_FILTERS = [('All', 'All work'), ('Driveway', 'Driveways'), ('Patio', 'Patios & entries'), ('Pool deck', 'Pool decks'), ('Outdoor living', 'Outdoor living')]
# SMS / call consent shown above every submit button (audit BUG-05/06, 2026-11-29). Unticked and optional; the exact
# wording is sent with each lead. TODO(client): attorney to approve the wording before launch.
CONSENT = ('Yes, iTOP Pavers may call or text me at the number above about my project, including by automated means. '
           'Consent is not required to buy anything. Msg & data rates may apply; message frequency varies. '
           'Reply STOP to opt out or HELP for help.')

# Home before/after slider. Each set: (id, tab label, slider start, before alt, after alt); files are
# assets/brand/ba-<id>-before.webp and ba-<id>-after.webp. These are EXAMPLE projects by other companies (audit CON-01),
# so the copy must not call them iTOP work. TODO(client): swap in real iTOP before/after pairs (same angle, 1600 px+)
# and change BA_INTRO / BA_NOTE.
BA_SETS = [('pool', 'Pool', '50% 50%', 'A torn-up pool surround with bare dirt and a covered pool', 'The same pool with a new paver deck and coping'),
           ('yard', 'Backyard', '50% 55%', 'A plain lawn behind the house', 'The same backyard with a new pool, paver patio and fire pit lounge'),
           ('porch', 'Entrance', '50% 60%', 'A worn front porch and old pavers', 'The same entrance with a raised paver porch and steps'),
           ('driveway', 'Driveway', '50% 50%', 'A cracked, weed-filled concrete driveway', 'The same driveway laid in herringbone pavers')]
BA_INTRO = 'Example transformations: examples of what a paver upgrade can do. Ask us for before and after photos of our own jobs.'
BA_NOTE = 'Example transformations · Pool, backyard and entrance photos: Unilock. Driveway photos: Carvalho Pro Services.'

# Analytics (audit SEO-01). Paste the GA4 measurement ID (G-XXXXXXX) to turn tracking on; empty = nothing loads.
# Events: call_click, whatsapp_click, estimate_start, estimate_step, estimate_submit, sim_start, sim_step, sim_submit,
# design_to_estimate, chat_open, chat_send, gallery_open. TODO(client): GA4 ID. If ad pixels are added, add a consent banner first.
ANALYTICS = dict(ga4='G-R7FK7NS0X3')

# Service-area ZIPs (audit BUG-13): Duval (every 322xx is treated as in area), St. Johns, Clay, Nassau and Flagler (Palm Coast). A ZIP outside the
# list only shows a friendly note; the form still sends. TODO(client): confirm the list matches where you work.
SERVICE_ZIPS = ('32099 '                                                     # Duval outside 322xx
                '32004 32033 32080 32081 32082 32084 32085 32086 32092 32095 32145 '  # St. Johns
                '32003 32006 32030 32043 32050 32065 32067 32068 32073 32079 32656 '  # Clay
                '32009 32011 32034 32035 32041 32046 32097 '                 # Nassau
                '32135 32137 32142 32164')                                   # Flagler (Palm Coast)

QUOTE_TYPES = ['Patio', 'Driveway', 'Pool deck', 'Walkway', 'Paving maintenance', 'Fiberglass pool', 'Outdoor kitchen', 'Pergola or gazebo', 'Fire pit or retaining wall', 'Screen enclosure', 'Not sure yet']

# ---------------------------------------------------------------- about (old site About page)
ABOUT = {
    'intro': 'The heart and soul behind iTOP Pavers, Fabio has one goal: to create outdoor spaces that make your life more enjoyable and stress-free.',
    'story': [
        'Fabio’s construction journey began in the early 2000s in New Haven, Connecticut, where he was hired by CT Homes Real Estate Development and Investment company as a general contractor. His expertise in flipping houses quickly gained attention, and his projects were featured on the TV show “Flip This House”.',
        'In 2017, Fabio moved to Florida. Since then he has been dedicated to helping Northeast Florida homeowners turn their outdoor spaces into personal paradises, combining years of experience with a passion for design and craftsmanship.',
    ],
    # TODO(client): confirm the story is current, the spelling of the surname, and permission to show Fabio's photo
}

# "Make memories" staged carousel right before the estimate form (client 2026-11-13: people need to picture
# themselves in the space, like a staged house). Example designs from the old site / media library until the
# client sends furnished, lived-in photos of real iTOP jobs. TODO(client): replace with real staged iTOP photos.
LIVE = dict(eyebrow='Made for living', h2='Picture it in your backyard.',
            lede='Slow mornings on the lanai, long lunches by the pool, late nights around the fire. This is how these spaces get lived in.',
            note='Example designs, shown for inspiration.',
            slides=[
                dict(img='family-pool-example', pos='58% 50%', tag='Pool deck', h='Summer days by the pool', t='Coping that is comfortable to sit on, a deck that stays cool underfoot and room for the whole family.'),
                dict(img='staged-lanai-example', tag='Lanai & pool deck', h='Saturdays on the lanai', t='Room for the sectional, the coffee table and everyone who drops by, a step from the pool.'),
                dict(img='staged-pool-example', tag='Pool deck', h='Afternoons by the water', t='Loungers on the sun ledge, shade from the umbrella and pavers that stay comfortable underfoot.'),
                dict(img='outdoor-kitchen-example', tag='Outdoor kitchen', h='Dinner, outside', t='Grill, counter space and seats that keep the cook in the conversation.'),
                dict(img='ex-lounge-around-a-fire-table', tag='Fire feature', h='Nights around the fire', t='A fire table and deep seating turn the patio into the room everyone ends up in.'),
                dict(img='ex-screened-porch-living-room', tag='Screened porch', h='Rain or shine, outside', t='A screened room with real furniture: the porch you use every day of the year.'),
                dict(img='pergola-example', tag='Pergola', h='Evenings in the shade', t='A pergola over the patio turns the hottest part of the day into the best part.'),
            ])

# Chat widget (2026-11-13, user: "add the chat widget ... on this website too", matching the iTop Pools site).
# Leave both empty and messages go out as a pre-filled text or email (no lead lost). TODO(client): set one of these.
CHAT = dict(webhook='',          # URL that accepts a JSON POST {name, first_name, last_name, phone, message, page, source}
            crm_widget_id='',    # chat widget id from the CRM; when set, the CRM's own widget loads instead of ours
            # "Jessica", the AI chat agent (client 2026-12-15). Shown in the chat header only once crm_widget_id is set, so the
            # name never appears on a panel that a person answers. TODO(Mahnoor): the agent embed/ID (crm_widget_id above) and
            # her avatar: put the image in assets/brand/ and set agent_avatar, e.g. '/assets/jessica.webp'. No face is invented:
            # until then the header shows her initial.
            agent_name='Jessica', agent_role='AI assistant, iTOP Pavers', agent_avatar='')

# Design ideas (2026-11-14, client: "take all the pictures I have on my old website"): every scene photo from
# itoppavers.com, shown as "Example design" (most are manufacturer or stock images, not iTOP jobs). Logos, swatches,
# the owner portrait and duplicates were left out. All are watermarked by assets/photos/watermark.py.
INSPO_CATS = ['Driveways', 'Patios', 'Pool decks', 'Walkways', 'Fire pits', 'Outdoor kitchens', 'Pergolas & covers', 'Screen enclosures', 'Retaining walls', 'Pools', 'Installation']
INSPO = [
    dict(t='Driveways', img='ex-curving-estate-driveway', title='Curving estate driveway'),
    dict(t='Driveways', img='ex-palm-lined-circular-driveway', title='Palm-lined circular driveway'),
    dict(t='Driveways', img='ex-grand-courtyard-driveway', title='Courtyard driveway with a fountain'),
    dict(t='Driveways', img='ex-driveway-to-a-stone-garage', title='Driveway to a stone garage'),
    dict(t='Driveways', img='ex-red-paver-driveway', title='Red paver driveway'),
    dict(t='Driveways', img='ex-farmhouse-driveway', title='Farmhouse driveway'),
    dict(t='Driveways', img='ex-driveway-lit-at-dusk', title='Driveway lit at dusk'),
    dict(t='Driveways', img='ex-paver-driveway-and-entry-steps', title='Paver driveway and entry steps'),
    dict(t='Patios', img='ex-patio-lounge-with-a-fire-table', title='Patio lounge with a fire table'),
    dict(t='Patios', img='ex-brick-patio-seating-area', title='Brick patio seating area'),
    dict(t='Patios', img='ex-circular-patio-with-a-sectional', title='Circular patio with a sectional'),
    dict(t='Patios', img='ex-patio-with-an-outdoor-fireplace', title='Patio with an outdoor fireplace'),
    dict(t='Patios', img='ex-patio-with-a-fire-feature-at-dusk', title='Patio with a fire feature at dusk'),
    dict(t='Patios', img='ex-pergola-patio-by-the-pool', title='Pergola patio by the pool'),
    dict(t='Pool decks', img='ex-screened-pool-deck', title='Screened pool deck'),
    dict(t='Pool decks', img='ex-pool-deck-with-a-water-feature', title='Pool deck with a water feature'),
    dict(t='Pool decks', img='ex-lanai-with-a-fire-table-and-pool-view', title='Lanai with a fire table and pool view'),
    dict(t='Pool decks', img='ex-raised-pool-wall-and-deck', title='Raised pool wall and deck'),
    dict(t='Pool decks', img='ex-pool-deck-with-a-cabana', title='Pool deck with a cabana'),
    dict(t='Pool decks', img='ex-pool-deck-with-a-pergola', title='Pool deck with a pergola'),
    dict(t='Pool decks', img='ex-infinity-edge-at-sunset', title='Infinity edge at sunset'),
    dict(t='Pool decks', img='ex-lagoon-pool-with-a-rock-waterfall', title='Lagoon pool with a rock waterfall'),
    dict(t='Pool decks', img='ex-pool-and-spa-lit-at-night', title='Pool and spa lit at night'),
    dict(t='Pool decks', img='ex-modern-pool-deck', title='Modern pool deck'),
    dict(t='Walkways', img='ex-front-entry-with-a-paver-path', title='Front entry with a paver path'),
    dict(t='Walkways', img='ex-garden-path-with-planters', title='Garden path with planters'),
    dict(t='Walkways', img='ex-curving-garden-walkway', title='Curving garden walkway'),
    dict(t='Walkways', img='ex-lit-walkway-to-the-street', title='Lit walkway to the street'),
    dict(t='Walkways', img='ex-stepping-stone-path', title='Stepping-stone path'),
    dict(t='Walkways', img='ex-walkway-with-a-planting-bed', title='Walkway with a planting bed'),
    dict(t='Walkways', img='ex-walkway-and-front-steps', title='Walkway and front steps'),
    dict(t='Fire pits', img='ex-lounge-around-a-fire-table', title='Lounge around a fire table'),
    dict(t='Fire pits', img='ex-stone-fire-pit-with-a-view', title='Stone fire pit with a view'),
    dict(t='Fire pits', img='ex-fire-pit-with-a-seat-wall', title='Fire pit with a seat wall'),
    dict(t='Fire pits', img='ex-fire-pit-seating-in-the-garden', title='Fire pit seating in the garden'),
    dict(t='Outdoor kitchens', img='ex-stone-outdoor-kitchen', title='Stone outdoor kitchen'),
    dict(t='Outdoor kitchens', img='ex-patio-with-a-grill-station', title='Patio with a grill station'),
    dict(t='Pergolas & covers', img='ex-white-pergola-over-a-patio-lounge', title='White pergola over a patio lounge'),
    dict(t='Pergolas & covers', img='ex-pergola-over-a-deck-lounge', title='Pergola over a deck lounge'),
    dict(t='Pergolas & covers', img='ex-timber-pavilion-with-a-fire-pit-lounge', title='Timber pavilion with a fire pit lounge'),
    dict(t='Pergolas & covers', img='ex-timber-pavilion-over-a-patio', title='Timber pavilion over a patio'),
    dict(t='Pergolas & covers', img='ex-pergola-cover-over-a-patio', title='Pergola cover over a patio'),
    dict(t='Pergolas & covers', img='ex-patio-cover-with-a-dining-set', title='Patio cover with a dining set'),
    dict(t='Pergolas & covers', img='ex-patio-cover-by-the-pool', title='Patio cover by the pool'),
    dict(t='Pergolas & covers', img='ex-white-patio-cover-with-seating', title='White patio cover with seating'),
    dict(t='Screen enclosures', img='ex-screened-pool-with-a-fire-bowl', title='Screened pool with a fire bowl'),
    dict(t='Screen enclosures', img='ex-screened-lap-pool', title='Screened lap pool'),
    dict(t='Screen enclosures', img='ex-screened-porch-living-room', title='Screened porch living room'),
    dict(t='Screen enclosures', img='ex-screened-pool-and-spa', title='Screened pool and spa'),
    dict(t='Screen enclosures', img='ex-screen-enclosure-over-a-pool', title='Screen enclosure over a pool'),
    dict(t='Screen enclosures', img='ex-screened-pool-at-sunset', title='Screened pool at sunset'),
    dict(t='Retaining walls', img='ex-terraced-retaining-wall', title='Terraced retaining wall'),
    dict(t='Pools', img='ex-fiberglass-pool-with-a-spa', title='Fiberglass pool with a spa'),
    dict(t='Installation', img='ex-pavers-laid-by-hand', title='Pavers laid by hand'),
    dict(t='Installation', img='ex-setting-pavers-on-a-screeded-base', title='Setting pavers on a screeded base'),
    dict(t='Installation', img='ex-laying-a-herringbone-pattern', title='Laying a herringbone pattern'),
]
# which design-idea categories each service page shows
INSPO_FOR = {'driveways': ['Driveways'], 'patios': ['Patios', 'Fire pits'], 'pool-decks': ['Pool decks'], 'walkways': ['Walkways'],
             'paving-maintenance': ['Driveways', 'Patios'], 'fiberglass-pools': ['Pools', 'Pool decks'], 'outdoor-kitchens': ['Outdoor kitchens', 'Patios'],
             'pergolas-gazebos': ['Pergolas & covers'], 'retaining-walls-firepits': ['Fire pits', 'Retaining walls'], 'screen-enclosures': ['Screen enclosures']}

# 3D paver studio (2026-11-14, user: "something in 3D to play with ... very professional, outstanding and unique"):
# one patio laid paver by paver at true Tremron sizes, linked to the paver picker above it.
LAB = dict(eyebrow='3D paver studio', h='Your patio, laid in 3D.',
           text='Your chosen pavers, laid full size with a soldier border. Move the sun, try a sealed finish, change the joint sand and look from any angle.',
           note='Change the collection, color, pattern and border in the picker above. Sizes and patterns are Tremron\u2019s; colors on screen are approximate, so we bring real samples to your free estimate.')

# Belgard collections listed on itoppavers.com (catalog cards; colors vary by region, so they are confirmed at the estimate).
# Photos: Belgard. Catalina Stone and Mega Cambridge were also listed but have no matching Belgard product page.
BELGARD = [
    {'id': 'appian', 'name': 'Appian', 'd': 'Tumbled, old-world pavers with irregular edges.', 'sizes': '6×6, 6×9 in'},
    {'id': 'belgian-cobble', 'name': 'Belgian Cobble', 'd': 'European cobblestone look for driveways and courtyards.', 'sizes': ''},
    {'id': 'catalina-grana', 'name': 'Catalina Grana', 'd': 'Textured, natural-stone look in modular sizes.', 'sizes': '4×8, 6×9, 6×12, 8×8, 8×12, 9×12, 12×12 in'},
    {'id': 'charlestone', 'name': 'Charlestone', 'd': 'A weathered, hand-crafted stone look with soft edges.', 'sizes': '6×6, 6×9, 6×12 in'},
    {'id': 'empire', 'name': 'Empire', 'd': 'Slim 3×12 in units for linear, contemporary patterns.', 'sizes': '3×12 in'},
    {'id': 'holland-stone', 'name': 'Holland Stone', 'd': 'The traditional 4×8 brick-shaped paver.', 'sizes': '4×8 in'},
    {'id': 'oceanside', 'name': 'Oceanside', 'd': 'Smooth, coastal-toned pavers in modular sizes.', 'sizes': '4×8, 8×8, 8×12, 12×12 in'},
    {'id': 'origins', 'name': 'Origins', 'd': 'Large-format, smooth stone-look units for modern spaces.', 'sizes': '6×12, 12×12, 12×18 in'},
    {'id': 'papyrus', 'name': 'Papyrus', 'd': 'Extra-large 18×36 in slabs for a minimal, modern look.', 'sizes': '18×36 in'},
]
BELGARD_ALSO = ['Catalina Stone', 'Mega Cambridge']

# ---------------------------------------------------------------- redesign 2026-11-19 (client review 2026-11-17: minimal, light, image-led)
TAGLINE = 'Build to last, design to impress.'
# Home hero (client 2026-12-15: two lines, one emphasised word, one sub-line, like itoppools.com). h1 = h1_pre + <em>h1_em</em> + h1_post
HERO = dict(h1_pre='Jacksonville pavers,', h1_em='built to last', h1_post='.',
            lede='Patios, driveways and pool decks that stay beautiful in Florida weather.')
# Monthly offer (client 2026-12-15): one line under the hero buttons, dismissible, shown only when not empty.
# TODO(client): the offer text and its end date, e.g. 'December: free sealing on driveways over 600 sq ft. Ends Dec 31.'
MONTHLY_OFFER = ''
# hero film: assets/video/hero.mp4 (+ hero-sm.mp4 for phones), footage from the old itoppavers.com. TODO(client): iTOP drone film of a finished job.
# Feature: the gate and driveway job Fabio likes most. TODO(client): drone and step-by-step photos of this same job (he has them).
FEATURE = dict(img='driveway-gated', eyebrow='Featured project', h2='First impressions, built to last.',
               text='A gated entry driveway in tumbled pavers, framed by a charcoal soldier course and laid on a compacted stone base, so it stays flat under daily traffic.',
               alt='Gated entry driveway with tumbled pavers and a charcoal soldier course, built by iTOP Pavers',
               slots=[('Drone view', 'gate-driveway-drone.jpg'), ('Base and edging', 'gate-driveway-base.jpg'), ('Laying the field', 'gate-driveway-laying.jpg')])
# "Play with your project": the spaces the studio shows, each on its own furnished 3D scene (straight edges).
SPACES = [  # id, label, quote type, width ft, depth ft, starting pattern
    ('patio', 'Patio', 'Patio', 16, 12, 'rr'), ('driveway', 'Driveway', 'Driveway', 18, 30, 'h45'),
    ('pool', 'Pool deck', 'Pool deck', 26, 20, 'rr'), ('walkway', 'Walkway', 'Walkway', 5, 22, 'rb')]
CATALOGS = [('Tremron catalogs', 'https://www.tremron.com/hardscape-catalogs/', 'tremron.com'),
            ('All Tremron products and data sheets', 'https://www.tremron.com/products/', 'tremron.com'),
            ('Belgard pavers', 'https://www.belgard.com/', 'belgard.com')]
# Estimate form: set webhook to the CRM form endpoint to receive the request and the backyard photo directly.
QUOTE = dict(webhook='https://services.leadconnectorhq.com/hooks/KRbOWHMF1Gbh8h7CXBfg/webhook-trigger/14495594-ae07-4d94-891b-9d27d8c60f8d')   # TODO(client): GoHighLevel inbound webhook URL. When set, the last step is Submit + green tick; empty = visitor sends by email/text
OWNER_PHOTO = 'fabio'  # user 2026-11-21: show Fabio again (Manager)
OWNER_PHOTO_OLD = ''           # TODO(client): new photo of Fabio (no sunglasses): put it in assets/photos and set the name, e.g. 'fabio-new'

# ---------------------------------------------------------------- 2026-11-20 additions
# Services heading (client's own lines from the old site)
SVC_HEAD = dict(h2='Built to last. Designed to impress.', lede='Choose a space to see how we build it.')   # client 2026-12-15: the old wording read as incorrect English
# "Plan your project" (Belgard Rooms style): ready-made outdoor rooms shown in 3D on a paver island
ROOMS = [  # id, label, icon, Tremron collection, color, pattern, quote type, studio space
    ('living', 'Fire pit lounge', 's-wall', 'templehurst', 'autumn-blend', 'rr', 'Fire pit or retaining wall', 'patio'),
    ('fireplace', 'Fireplace lounge', 's-fireplace', 'olde-towne', 'santa-fe', 'rr', 'Patio', 'patio'),
    ('covered', 'Covered lounge', 's-pergola', 'plank', 'taupe', 'rb', 'Pergola or gazebo', 'patio'),
    ('kitchen', 'Outdoor kitchen', 's-kitchen', 'mega-olde-towne', 'sierra', 'rr', 'Outdoor kitchen', 'patio'),
    ('dining', 'Outdoor dining', 's-dining', 'park-plaza', 'sandstone', 'ashlar', 'Patio', 'patio'),
    ('pool', 'Pool lounge', 's-pool', 'shellstone', 'sandstone', 'stack', 'Pool deck', 'pool'),
]
# Footer catalogs (client: like jaxoutdoorspaces.com)
FOOT_CATALOGS = [('Tremron Catalog', 'https://www.tremron.com/hardscape-catalogs/'),
                 ('Belgard Catalog', 'https://www.belgard.com/resources/?_resource_type=brochures&_user_type=homeowner')]

# Estimate simulator (2026-11-25, user: "include this quote simulator on the site"): one question per screen in a pop-up,
# opened from any [data-sim] button (the estimate form intro; the home band was removed 2026-12-15); posts to SIM_WEBHOOK (its own workflow) with form="Estimate simulator".
SIM_WEBHOOK = ''   # TODO(user): GoHighLevel inbound webhook for the simulator (separate from QUOTE['webhook']); empty = email/call fallback
SIM = [
    ('project', 'What are you planning?', 'choice', QUOTE_TYPES),
    ('size', 'About how big is the area?', 'choice', ['Under 300 sq ft', '300 to 600 sq ft', '600 to 1,000 sq ft', 'Over 1,000 sq ft', 'Not sure']),
    ('distance', 'How far from Jacksonville is your project?', 'choice', ['I’m in Jacksonville', 'Less than 30 minutes away', '30 to 60 minutes away', '1 to 1.5 hours away', 'More than 1.5 hours away']),
    ('city', 'Which city is the project in?', 'text', 'e.g. St. Johns'),
    ('start', 'When would you like to start?', 'choice', ['As soon as possible', '1 to 3 months', '3+ months', 'Just exploring']),
    ('contact', 'Where should we reach you?', 'contact', 'We call or text you within one business day to talk through your project and book your free on-site estimate.'),
]


# ---------------------------------------------------------------- audit 2026-12-10
BA_ON_HOME = False   # before/after slider hidden on home until the client sends real iTOP before/after photos (BA_SETS are Unilock / Carvalho)

# Real Google reviews, shown next to the estimate form when filled. Copy them word for word; never write or edit a review.
# TODO(client): 3 to 6 reviews, e.g. dict(name='Maria', city='Nocatee', project='Paver driveway', text='...')

# Shown next to the estimate form when set. Only facts the client has confirmed in writing. TODO(client): all four.
PROMISES = dict(
    warranty='',    # e.g. the workmanship warranty in years, as Fabio states it
    financing='',   # only with a real financing partner
    offer='',       # e.g. a seasonal offer with its end date
    languages='',   # e.g. 'Hablamos español · Falamos português' if the crew does
)

# City pages /service-area/<slug>/ (audit 2026-12-10). Local facts only: county, permit office, ground and coast.
# No invented local jobs: add 'jobs' (PROJ img keys) when the client says which jobs were in that town.
CITIES = [
    dict(slug='st-augustine', name='St. Augustine', county='St. Johns County', img='driveway-long',
         lede='iTOP Pavers builds paver patios, driveways, pool decks and walkways for homeowners in St. Augustine and across St. Johns County, with a free on-site estimate from our Jacksonville office.',
         pts=[('Historic districts', 'Homes inside St. Augustine’s historic districts can need design review for exterior work seen from the street. We check this before we quote, so the pavers, colors and borders we propose suit the review.'),
              ('Salt air and strong sun', 'Close to the ocean and the Matanzas River, pavers face salt air and strong sun. A sealer helps protect the color and keeps the joint sand in place; we tell you when it is worth it.'),
              ('Sandy ground', 'Soils near the coast are mostly sand. A compacted stone base and a firm edge restraint keep a driveway or patio from shifting. That is how we build every job.')],
         faqs=[('Do you install pavers in St. Augustine?', 'Yes. iTOP Pavers builds paver patios, driveways, pool decks, walkways and outdoor living spaces in St. Augustine and across St. Johns County, starting with a free on-site estimate.'),
               ('Do I need a permit for pavers in St. Augustine?', 'It depends on the project and where the home is. Inside city limits the City of St. Augustine handles permits and historic review; outside them it is St. Johns County. We check what your project needs at the free estimate.'),
               ('Which pavers suit a coastal St. Augustine home?', 'Concrete pavers on a well compacted base hold up well near the coast, and a sealer helps them keep their color. At your estimate we bring samples of the Tremron collections, including the coastal looks.')]),
    dict(slug='ponte-vedra-beach', name='Ponte Vedra Beach', county='St. Johns County', img='pool-deck',
         lede='iTOP Pavers builds paver pool decks, patios, driveways and walkways for homeowners in Ponte Vedra Beach, a short drive from our Jacksonville office, with a free on-site estimate.',
         pts=[('HOA and design review', 'Many Ponte Vedra Beach neighborhoods have HOA or design review rules for driveways, pool decks and patios. We prepare the plan, paver and color details your application needs.'),
              ('Salt air and strong sun', 'Near the beach, pavers face salt air and strong sun. A sealer helps protect the color and keeps the joint sand in place; we tell you when it is worth it.'),
              ('Sandy ground', 'Coastal soils are mostly sand. A compacted stone base and a firm edge restraint keep a pool deck or driveway level for years. That is how we build every job.')],
         faqs=[('Do you install pavers in Ponte Vedra Beach?', 'Yes. iTOP Pavers builds paver pool decks, patios, driveways, walkways and outdoor living spaces in Ponte Vedra Beach, starting with a free on-site estimate.'),
               ('Who issues permits in Ponte Vedra Beach?', 'Ponte Vedra Beach is in St. Johns County, so building permits go through the county. Many neighborhoods also need HOA approval. We check both at your free estimate.'),
               ('Can you match pavers my HOA has already approved?', 'Usually, yes. Tell us the collection and color your HOA lists, or send a photo, and we confirm it with the supplier before your estimate.')]),
    dict(slug='nocatee', name='Nocatee', county='St. Johns County', img='patio-circle',
         lede='iTOP Pavers builds paver patios, pool decks, driveways and walkways for homeowners in Nocatee, close to our Jacksonville office, with a free on-site estimate.',
         pts=[('Community design review', 'Most Nocatee neighborhoods are part of community associations with design review, so new pavers, colors and patterns usually need approval before work starts. We prepare the layout and product details for your application.'),
              ('Builder slabs', 'Many Nocatee homes came with a small concrete patio or a plain driveway. We can extend the space with pavers or remove the slab and build a new base, and we tell you which makes sense.'),
              ('Sandy ground', 'Soils here are mostly sand. A compacted stone base and a firm edge restraint keep a patio or driveway from shifting. That is how we build every job.')],
         faqs=[('Do you install pavers in Nocatee?', 'Yes. iTOP Pavers builds paver patios, pool decks, driveways, walkways and outdoor living spaces in Nocatee, starting with a free on-site estimate.'),
               ('Do I need approval for pavers in Nocatee?', 'Usually. Most Nocatee homes are in a community association with design review, and some projects also need a St. Johns County permit. We prepare the plan and product details and tell you what applies.'),
               ('Can you extend my builder patio with pavers?', 'Often, yes. We look at the existing slab at the free estimate and tell you whether to extend it with pavers or replace it with a full paver patio on a new base.')]),
    dict(slug='fleming-island', name='Fleming Island', county='Clay County', img='driveway-curved',
         lede='iTOP Pavers builds paver driveways, patios, pool decks and walkways for homeowners on Fleming Island and across Clay County, with a free on-site estimate from our Jacksonville office.',
         pts=[('Clay County permits', 'Fleming Island is in Clay County, so permits go through the county, and many neighborhoods also have HOA rules. We check both before work starts.'),
              ('Near the river', 'Yards near the St. Johns River and Doctors Lake can hold water after heavy rain. We set the base and the slope so water runs away from the house and off the pavers.'),
              ('Sandy ground', 'Soils here are mostly sand. A compacted stone base and a firm edge restraint keep a driveway or patio from shifting. That is how we build every job.')],
         faqs=[('Do you install pavers on Fleming Island?', 'Yes. iTOP Pavers builds paver driveways, patios, pool decks, walkways and outdoor living spaces on Fleming Island and across Clay County, starting with a free on-site estimate.'),
               ('Who issues permits on Fleming Island?', 'Fleming Island is in Clay County, so building permits go through the county. Many neighborhoods also need HOA approval. We check both at your free estimate.'),
               ('How do you keep water off a riverside patio?', 'We slope the base away from the house and toward a safe outlet, and set the edge so water can leave the patio. We look at how your yard drains at the free estimate.')]),
]

# Subcontractor application (2026-12-14: Google Form embed; 2026-12-15 client: our own form, "Become a subcontractor").
# Every application is posted into the client's Google Form (gform + entry ids below), so answers still land in the
# same Google Form responses. With SUBS_WEBHOOK set it is also posted to that GoHighLevel inbound webhook (its own
# workflow, not the estimate one) and the resume upload appears. The form's own option labels are kept exactly
# (Google Forms rejects a value that is not one of its options). TODO(Mahnoor): SUBS_WEBHOOK.
SUBS_WEBHOOK = ''
SUBS = dict(
    gform='https://docs.google.com/forms/d/e/1FAIpQLSckk6L_eq8TTe0DGrugtjUdeGVXpg58g3AVItNvmKu-_Hx9JQ/formResponse',
    form='https://docs.google.com/forms/d/e/1FAIpQLSckk6L_eq8TTe0DGrugtjUdeGVXpg58g3AVItNvmKu-_Hx9JQ/viewform',
    entries=dict(name=1781500597, phone=297979220, email=1640447617, company=1850066453, ien=1275820870,
                 workers_comp=1690701577, liability=193525703, trades=1078004677, notes=2040870261),
    h1='Become a Sub Contractor',
    lede='Join our crew and get paver and outdoor living work in Northeast Florida.',
    need=['Company name and IEN number', 'Workers compensation and liability insurance', 'The trades you work in'],
    trades=['General Construction', 'Masonry & Exterior', 'Carpentry & Woodwork', 'Electrical', 'Plumbing', 'HVAC', 'Drywall', 'Flooring (Tile, Wood, Vinyl, Carpet)',
            'Painting & Coating', 'Glass', 'Welding', 'Insulation', 'Landscaping', 'Paving', 'Fencing', 'Asphalt', 'Drainage Systems', 'Truck Driver'],
    years=['Less than 2 years', '2 to 5 years', '5 to 10 years', '10+ years'],
    note='Applying does not guarantee work. We keep your information confidential and use it only to review subcontractors.',
)

# ---------------------------------------------------------------- TEMPORARY: intake paused (user 2026-12-17)
# The client's GoHighLevel chat widget is the ONLY way in. While True: no estimate form, no simulator, no own chat /
# voice / call-back panel, no subcontractor form, no studio photo upload; no name, email or phone field anywhere.
# Every "Get a free estimate" button still lands on #quote / /get-a-quote/, which then offers the chat, a call and WhatsApp.
# REVERT when the user says so: set INTAKE_PAUSED = False (everything comes back as it was), then build.
INTAKE_PAUSED = True
GHL_CHAT_WIDGET = '6b23226d18060cdfd52dfed2'
