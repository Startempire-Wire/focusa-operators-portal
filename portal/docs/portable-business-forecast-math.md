# Portable business outlook calculations

## Purpose and limits

This pure module supplies ten reusable business-report definitions and chooses only those supported by qualified records. It makes no provider reads, model calls, financial actions, live source writes, schedules or canonical Focusa prediction writes. It never manufactures five reports merely to reach a display count. Unsupported definitions remain named coverage gaps with null values. Independent expense, appointment, work-capacity or other reports can qualify while current cash forecasting remains unavailable.

`shared/business-forecast-math.mjs` exports `BUSINESS_FORECAST_REPORTS`, `buildForecastReports`, exact money helpers and individually testable calculations. A companion `.d.mts` defines public consumer contracts. `app/src/lib/forecasts/BusinessForecastPack.svelte` is a request-free, natural-height shadcn Card/Bits UI/Lucide presentation. The parent controls the one authorized live feed, current business binding and any later immutable numeric-outlook issuance.

## Entry contract

```
buildForecastReports({
  scope: {installationId, entityId, accountId, currency, minorDigits},
  asOf, // explicit ISO UTC issue/snapshot time
  inputs: {
    cashReconciliation?, cashSchedule?, receivables?, recurringCosts?,
    revenue?, collections?, expenses?, workload?, deadlines?,
    appointments?, margin?, seasonal?
  },
  limit: 10,
  preferredReportIds? // approved known IDs, each once
})
```

Every input has the same trusted `scope` and `coverage:{complete,from,to,checkedAt,sourceRefs}`. Completeness is never inferred from a successful search, a filename, a bank notice, a displayed dollar sign, a sparse spreadsheet or an empty response. An explicit source-confirmed empty list can support a true zero within its stated scope; a missing/incomplete source cannot.

The server/source adapter must establish legal-business context, approved account, currency, decimal scale, accounting basis and coverage using authoritative metadata and dated source evidence. A verified account/statement profile can denominate its rows: legacy spreadsheet cells need not repeat ISO currency on every row. `$` alone is insufficient. Rows inherit the verified dataset scope; any explicitly conflicting row scope, entity, account or currency is rejected. No currency conversion or implicit multi-account/business join exists.

A dated row normally carries `sourceId`, `dedupeKey`, `observedAt`, domain fields and optionally its explicit matching `scope`. Distinct projections of the same economic fact must share a reconciled canonical dedupe key. Identical duplicates are counted once; conflicting duplicates require reconciliation. A payment email plus a bank transaction is not two cash flows. Source references are opaque approved IDs, not credentials or raw document bodies.

## Ten definitions and their input requirements

| ID | Report | Additional required inputs |
|---|---|---|
| cash-reconciliation | Cash balance check | Authoritative opening/closing `{at,amountMinor,sourceRef}`, complete posted flow rows in `(opening,closing]`, kind bank-transaction or ledger-entry, explicit in/out direction. Returns calculated closing, stated closing and difference; never hides mismatch. |
| cash-13-weeks | Next 13 weeks of cash | Reconciled opening at `asOf`, complete future commitment coverage, dated committed scheduled-receipt/bill/payroll/contract-payment/transfer rows for 13 weeks. Optional explicit timing scenarios, max four. |
| receivable-aging | Receivables by age | Complete open-customer-invoice snapshot at `asOf`, explicit remaining amount and due date. Vendor bills, payroll and settled receipts are rejected. |
| collection-plan | Expected collections | Same open invoices; only usable agreed `promisedAt` dates with promise source evidence enter future weeks. Undated or already overdue promises remain separately unplaced, not assumed collected. |
| recurring-cover | Recurring cost cover | Reconciled cash plus actual dated recurring commitments in an explicit complete 1–52-week window. Zero known costs produce no infinite-runway claim. |
| revenue-collections-trend | Revenue, collections and expense trend | Any independently qualified revenue, collection or expense aggregate series. Retains reported/recognized/posted basis; missing companion series remain null rather than blocking the available series. |
| work-capacity | Work capacity | Explicit open work estimates and available resource minutes in the same complete future window. Resource IDs, statuses, due dates and remaining minutes are required; overlapping availability is rejected. |
| deadline-pressure | Deadline pressure | Same dated work/capacity contract; returns overdue/due counts, time gap and resources above capacity. Clock hours are not assumed working availability. |
| appointment-demand | Appointment demand | Comparable completed-appointment period counts; email mentions, cancellations and partial periods are not interchangeable counts. |
| margin-seasonal | Margin and seasonal patterns | Recognized revenue and matched costs in the same complete accounting period. Optional correctly classified seasonal revenue series needs two full known cycles. Margin can qualify while seasonal comparison remains unavailable. |

## Money and cash invariants

Money is a signed integer **string of minor units**, never a floating-point amount. `decimalToMinor` requires an explicit scale and refuses excess decimals instead of silently rounding the source. `minor`, sums, differences and ratios use BigInt. Ratios retain numerator/denominator and explicit rounded basis points; division by zero is null/undefined rather than zero or infinity. Display formatting preserves values above JavaScript's safe-number limit and labels the currency.

Cash obeys `closing = opening + incoming - outgoing`. Each of thirteen fixed seven-day buckets conserves that identity and carries the prior closing as its next opening. Scenarios move explicitly committed incoming dates by a stated nonnegative number of days; they do not apply guessed collection probabilities or arbitrary percentage cuts. Amounts moved beyond the horizon are reported separately. An event-time minimum flags a shortfall inside a week even when weekly closing is positive. Equal-time payments are counted before receipts as a stated conservative timing assumption, not a claim about real bank availability. A schedule is still conditional, not a guarantee.

A reported balance observation is not automatically an opening live balance; a payment notice is not settlement; an invoice amount is not necessarily its current remaining balance; cash receipts are not automatically recognized revenue; vendor costs are not automatically matched accounting costs. Source adapters must preserve these differences.

## Aggregate periods, archive vintages and validation

Aggregate series use `metric`, `unit:money|count|minutes`, `cadence`, `periods` and explicit `nextPeriod:{start,end}`. Each period has a contiguous index, `start/end` or `periodStart/periodEnd`, complete status, integer value and source references. Dataset source references may be inherited. Actual period boundaries come from verified source headers/year/timezone context; no transaction date is invented from a month total or filename. Missing periods are not inserted as zero. An unfinished current month cannot train as a complete month. Duration guards allow civil-calendar/DST variation but reject a weekly exposure mislabeled monthly.

- **archived-as-of:** original `availableAt` is required, must be on/after the complete period end, and must not be in the future. A historical origin excludes facts not yet available at that time.
- **retrospective-final:** must be explicitly selected when only the figures reported now are known. It performs chronological validation on those reported aggregates and clearly states that historical revisions and reporting delays are not reproduced. It does not backdate publication or invent original source availability.

At least eight complete comparable periods are needed for the simple baseline report. The candidates are last-value and trailing-three-period mean; an explicitly supplied seasonal cycle adds seasonal-naive after two full cycles. Earlier rolling-origin comparisons choose the method. A separate final quarter of periods (at least two) checks that choice. Actual-minus-forecast errors retain exact MAE and bias fractions, sample counts and rounded display values. This is a small-sample baseline, not proof of future performance. Owner usefulness ratings never enter objective error calculations.

No future prediction interval or probability is claimed. With at least twenty held-out errors, the module may show observed absolute-error 10th/90th percentiles as a **past-error description only**, not future coverage. These sample thresholds are explicit product safeguards, not universal statistical theorems. The seasonal-naive comparison is not an assertion that seasonality was statistically detected.

## Output and portal integration

The packet is `{schema:'portable-business-forecast-pack.v1',asOf,scope,reports,supportedCount,selection,unavailable,authority:'read-only',focusaAuthority:false}`. Each supported report carries its exact inputs' coverage dates/check times, result data, kind and `probability:null`. This preserves source age rather than presenting an old statement as today's live bank balance. Unsupported definitions have a plain diagnostic reason and null value.

`BusinessForecastPack` takes `{pack?,loading?,error?,locale,timeZone}`. It renders only supported report cards, type-specific missing checks, honest empty/error states and expandable assumptions/source dates. Cards grow naturally; there is no inner scroll trap, polling, provider call or action permission. No fixture data should be connected to a live owner view.

Numeric calculations are **not** coerced into the existing binary/probability forecast-history API. If a concrete numeric outlook is later issued, its original scope, source facts, as-of time, target period, method/version and value must be saved immutably through a separately typed authorized path; observed outcomes and owner usefulness stay separate. The existing saved history remains intact.

## Primary references checked November 26, 2026

- [Australian Government: set up a cash flow statement](https://business.gov.au/finance/cash-flow/set-up-a-cash-flow-statement) supports the opening/incoming/outgoing/closing identity and clear separation of actual versus estimated amounts.
- [Hyndman and Athanasopoulos: the forecaster's toolbox](https://otexts.com/fpp3/toolbox.html) describes simple baselines, time-ordered forecast evaluation and absolute-error measures. This implementation independently computes those basic formulas; final holdout results are not used to choose the method.
- [NIST: time series introduction](https://www.itl.nist.gov/div898/handbook/pmc/section4/pmc4.htm) and [NIST: seasonality](https://www.itl.nist.gov/div898/handbook/pmc/section4/pmc443.htm) explain temporal structure and repeated patterns. The module requires a known comparable cycle; it does not claim an autocorrelation or seasonal-detection test was run.
- Installed Focusa `PREDICTION_ALGORITHMS_IMPLEMENTED.md` documents generic EMA/expected-value/Brier/project-readiness primitives. No exact installed typed business cash/receivable forecasting mutation API was established. These calculations do not impersonate canonical Focusa authority or turn project-readiness scores into financial probabilities.

## Evidence and remaining integration

Offline tests cover decimal exactness, conservation, negative and intraperiod cash, timing shifts beyond the horizon, duplicate/conflicting projections, incomplete and true-zero coverage, foreign scopes, vendor-versus-customer classification, date/exposure guards, chronological holdout, seasonal sample limits, isolated reported-expense month aggregates, objective-error separation and accessible natural-height library components. Synthetic fixtures are clearly test-only.

Parent/source owners retain authoritative archive discovery, proof of entity/account/currency/period binding, trusted packet assembly, live source-feed integration and protected phone/desktop browser QA. No live financial data, customer forecasts or scheduled effects were created by this module implementation.
