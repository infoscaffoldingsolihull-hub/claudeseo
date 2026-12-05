# Water model (SIMULATED) — `src/sim/water.js`

**Catchment:** shop roof 1,340 m², forecourt canopy 1,800 m², wash roof 260 m². Only clean roofs are counted. Forecourt run-off goes to the oil-water interceptor and is never harvested.

**Rain → run-off:** `rainToMmPerH(r) = 30·r^1.6` converts the weather rain level (0..1) to mm/h. 1 mm on 1 m² gives 1 L, and the run-off coefficient is 0.8.

**First flush:** the first 1 mm of each storm is diverted. The diverter resets after 6 dry hours.

**Storage:** 50 m³ tank, starting at 12 %. Overflow is counted.

**Wash demand:** 158 L per car, summed over the stages in `src/sim/wash.js`. Reclaimable stages are served from the reclaim pool (78 % recovery, 6 % filter loss). The spot-free rinse needs soft water, so it uses rain first and fresh water after that.

**Background throughput:** about 120 cars a day, in game time.

**Annual estimate:** `annualEstimate()` assumes Hyderabad rainfall of about 170 mm a year in a few events. Wash-water recycling covers most of the demand; harvested rain adds only a few percent. The screen states this plainly.

All figures are illustrative for the student exhibition and labelled SIMULATED.
