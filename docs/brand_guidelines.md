# iTop Pavers – Brand Guidelines (for website design & development)

Source: "ITOP_APRESENTAÇÃO FINAL 1 4.pdf", the Brand Presentation / Visual Identity by Adapt Crew (adaptcrew.com), 2024, 58 pages. The deck is in both English and Portuguese.

## Brand essentials
- **Brand family:** iTop Group, with sub-brands **iTop Hardscape**, **iTop Builder** and **iTop Showroom**. Each sub-brand uses the same logo with its descriptor under the wordmark.
  - For the Pavers website, use **iTop Hardscape** (or iTop Group if the client asks for that).
- **Slogan:** "Crafting unique home solutions" (PT: "Criando soluções únicas para casas").
- **Secondary taglines used in the mockups:**
  - "Make your home as unique as you"
  - "Building legacies one project at a time"
  - "Blend creativity and functionality"
- **Voice and tone:** Trustworthy, solution-oriented, professional.
- **Positioning:** a solid, bold, trustworthy group with over 10 years of experience, focused on home solutions.

## Logo
- **Symbol:** a geometric house mark that combines:
  - the letters i, T, O and P
  - an upward arrow (growth)
  - a Formula 1 flag
  - a square house shape
  - buildings in perspective
  - a pen nib (closing the contract)
- **Wordmark:** "iTOP" in a custom blocky geometric face with angled cuts. The dot of the "i" is an orange square.
- **Lockup:** symbol on the left, wordmark on the right, descriptor (Group / Hardscape / Builder / Showroom) in a small spaced sans under or beside "P".
- **Approved colourways:**
  - On orange: white symbol, black wordmark, white descriptor.
  - On black: orange symbol, white wordmark, orange descriptor.
  - On white: orange symbol, black wordmark, orange descriptor.
- **Signature device:** a photo cropped inside the house-symbol silhouette. It's used for the logo variations, the badge photo, the email signature and banners.

## Colour palette (official)
| Role | HEX | RGB | CMYK |
|---|---|---|---|
| 01 Orange (primary) | **#EA680F** | 234, 104, 15 | 0, 72, 100, 0 |
| 02 Black | **#131313** | 19, 19, 19 | 82, 78, 74, 68 |
| 03 White | **#FFFFFF** | 255, 255, 255 | 0, 0, 0, 0 |

**Web accessibility:** white text on #EA680F is only 3.24:1, so it passes WCAG AA for large text only (≥24 px, or ≥18.66 px bold).
- For small text on orange, use black #131313 (≈5.7:1).
- Orange text on #131313 is ≈5.7:1, which is fine.

## Typography
> **Website fonts (decision, Dec 15 2026):** fonts match itoppools.com per client, Dec 15 2026. Headings use **Inter Tight** (weight 600, tight tracking), body text uses **Inter**, and one emphasized word per headline uses **Instrument Serif** italic. All three are self-hosted from `assets/fonts/` and licensed under the SIL Open Font License 1.1 (see `assets/fonts/FONTS.md`). Poppins has been removed. The Universo / Forma notes below describe the print brand materials only.

- **Title / display: Universo.** A wide, extended geometric sans used in bold for headings, names and taglines (for example "FABIO HESTEFERSON" on the cards and "Crafting unique home solutions" on the signage).
- **Body: Forma.** A sans family with weights from Thin through Black.
- **Presentation-only font:** the deck itself uses a condensed heavy display face for section titles ("BRAND PRESENTATION" and so on). It's a presentation style, not one of the specified brand fonts.
- **Web note:** confirm web-font licences for Universo and Forma, and get the font files from the client or Adapt Crew. If they aren't available, choose the nearest free substitutes and agree them with the client.

## Graphic language
- Strong orange/black colour blocking and diagonal bands at 45°, cut from the angled strokes of the logo.
- Angled "tab" labels (parallelograms) for names and URLs.
- Chevron/step dividers made of repeating angled segments.
- Thin line patterns in the style of a paver herringbone grid.
- Photos framed in angled or house-shaped crops.
- Dark backgrounds used heavily (black or near-black) with orange accents. White layouts appear on the letterhead and the hoarding (construction-fence) banner.

## Contact details shown on the brand materials
- Phone (WhatsApp): (904) 525-9191
- Instagram: @itoppaverss (two s) on the printed materials. The website hides its social icons until the client confirms the URLs (`SOCIAL_INSTAGRAM_URL`, `SOCIAL_FACEBOOK_URL`).
- Email: info@itoppavers.com on the printed materials. **Website contact email from Dec 15 2026: info@itopbuilder.com** (client request; one constant, `CONTACT_EMAIL` in `src/site_data.py`). The itoppavers.com domain stays.
- Web: www.itoppavers.com
- Owner: Fabio Hesteferson, Manager. This is the spelling on the brand materials. The current site's About page also shows "Hesterferson".

## Implications for the new website
- These brand guidelines **override** the colour and font suggestions in the Visual Competitor Review, which suggested navy and cream with Manrope.
- Keep the useful layout ideas from the review:
  - a short headline
  - a trust strip
  - before/after
  - projects gallery
  - service-area map
  - a sticky mobile Call / Free Estimate bar
- Express those ideas in orange, black and white with Universo and Forma.
- Assets still needed from the client:
  - vector logo files (SVG/AI) for the symbol, wordmark and Hardscape lockup
  - font files and licences
  - real project photography
