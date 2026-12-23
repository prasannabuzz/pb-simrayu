# 1. Brand and design system

Source of truth: **SIMrayu Brand guidelines v1.0, December 2026** (18 pages, read in full). The Brand Name Finalization Proposal supplies the naming story. Official logo files are in [`brand/logo`](../brand/logo); tokens are in [`brand/tokens.css`](../brand/tokens.css).

## What the guidelines require

| Area | Rule |
|---|---|
| Purpose | Keep every traveller connected, wherever they land. |
| Personality | Explorer (curious, never anxious), supported by Guide (clear, patient, honest). |
| Logo | One-line lockup: Forest bars, Emerald leaf, "SIM" in Pine, "rayu" in Emerald. No tagline. |
| Clear space | Half the height of the "M" on every side. |
| Minimum size | Logo 120 px wide; icon 16 px. Below 120 px, use the icon alone. |
| Versions | Colour on white/Mist. Reverse on Pine. Mono Pine on Mint. Mono white on Emerald or photos. |
| App icon | Icon at 56% of tile width, centred, never with the wordmark. Pine is the default, Light is for web. |
| Never | Stretch, recolour, rotate, add effects, add a tagline, rearrange, outline, or use low contrast. |
| Colour share | Roughly Mist 46%, Pine 22%, Emerald 15%, Forest 10%, Lime 7%. |
| Type | Outfit ExtraBold for display, Bold for headings, Regular for sub-headings. Inter for body and interface. |
| Voice | Clear, warm, sure. Plain words, next step first, honest about coverage, data and cost. |
| Motifs | Rising bars (pattern or progress), leaf, soft waves (never behind small text). |

"Global connectivity. Nepali roots." is an **internal proposition, not a tagline**. It must not be published as one.

## Accessible colour pairs (calculated, WCAG 2)

| Pair | Ratio | Use |
|---|---|---|
| Ink on white | 15.3 | Body text |
| White on Pine | 13.7 | Dark sections, button hover |
| Pine on Mist | 12.6 | Headings |
| White on Forest | 7.8 | **Primary button** |
| Forest on Mist | 7.2 | Links |
| Pine on Lime | 6.6 | Button on dark sections |
| White on Emerald | 4.0 | Large text only |
| Emerald on Mist | 3.7 | Large text and icons only |
| White on Lime | 2.1 | Never |

Emerald looks like the obvious button colour, but it fails AA for normal-size labels. Primary buttons therefore use Forest.

## Applying it to each application

- **Customer site:** Mist canvas, white cards, Pine hero and footer. Large Outfit headings. The rising bars show purchase progress. One motif per section.
- **Operations:** same tokens, denser spacing, white tables on Mist, Pine sidebar with the reverse logo. Status always has an icon and a word, never colour alone.
- **CMS:** same shell as Operations, with a wider editor and live preview.
- **Emails:** colour logo on white, web-safe font fallback, Forest button.

## Gaps for the brand owner

1. No error, warning or information colours. Proposed values are marked in the token file.
2. No Devanagari typeface. Outfit and Inter do not cover Nepali script, so a companion is needed if the site gains a Nepali version.
3. No photography, illustration, icon-set or motion guidance.
4. No dark-mode specification beyond "reverse logo on Pine". Launch is planned light-only.
5. Page 18 still has `[Brand owner name]` and `[brand contact email]` placeholders.
