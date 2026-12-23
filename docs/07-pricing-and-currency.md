# 7. Pricing and currency

## Order of calculation

1. **Net cost** from the supplier, in the supplier's currency.
2. **Markup:** the most specific active rule wins: package, then destination, then supplier, then global. A rule is a percentage, a fixed amount, or both. Rules do not stack.
3. **Supplier floor:** raise to the supplier's minimum selling price. Airalo's documentation says its `price` field is this minimum.
4. **Manual price:** replaces steps 2 and 3 for that currency, but cannot go below the floor.
5. **Conversion:** NPR = USD price × rate × (1 + buffer). NPR and USD are stored as two separate prices.
6. **Rounding**, per currency, always upwards.
7. **Promotion or coupon:** one per order at launch.
8. **Minimum-margin and supplier-floor check on the final price.** A discount that breaks either is reduced, never silently allowed.
9. **Tax and fees**, shown as separate lines.

The check runs last because rounding and coupons can both undo a margin that looked safe earlier.

### Worked example (rate is NRB's published USD selling rate for 22 December 2026; the rest is illustrative)

| Step | Value |
|---|---|
| Net cost | USD 3.20 |
| Markup 40% | USD 4.48 |
| USD price, rounded up to .49 | **USD 4.49** |
| Rate 148.10 with 2% buffer | 151.062 |
| Converted | NPR 676.76 |
| NPR price, rounded up to the next 5 | **NPR 680** |
| Cost at the unbuffered rate | NPR 473.92 |
| Gross profit before gateway fee and tax | NPR 206.08 (30.3% of price) |

The example assumes the supplier's minimum price is below USD 4.48. If it were higher, the floor would win.

A 40% markup is a 30% margin here, not 40%. The admin screen will show both figures to avoid that confusion.

## Exchange rates

- Default source: the [Nepal Rastra Bank API](https://www.nrb.org.np/api-docs-v1/), which publishes daily buy and sell rates. We called it successfully on 22 December 2026. Use the **sell** rate, because SIMrayu buys dollars to pay its supplier. The bank's actual rate may differ, which is what the buffer covers.
- Rates are fetched on a schedule from a configurable source and stored as new rows. A rate is never edited.
- A manual override needs a reason and an expiry, and is audited.
- A fetched rate that moves more than a set threshold (proposed: 3%) is held for approval.
- If the rate is older than a set age (proposed: 48 hours), Operations is alerted. Checkout continues on the last approved rate.
- Prices are recalculated in the background when a rate or cost changes, so pages always read stored prices.

## Quotes and snapshots

- Checkout creates a **15-minute quote** that fixes the price, rate, discount and tax.
- If a cost or rate changes during that time, SIMrayu honours the quote.
- Creating the order copies the quote permanently. Historical orders never change.
- A payment confirmed after the quote expires is still accepted if the amount matches. The customer has already paid.

## Display currency and payment currency

The NPR/USD switch controls **display**. The payment method decides the **charge currency**. If they differ, checkout says so before payment, for example: "Shown in USD. eSewa will charge NPR 680."

## Values stored separately for every sale

Supplier net cost, recommended retail price, base selling price, NPR price, USD price, tax and fees, gateway charge, and the amount the customer actually paid.

## Decisions needed

Default markup, minimum margin, exchange-rate buffer, rounding steps, and whether prices are shown including or excluding VAT.
