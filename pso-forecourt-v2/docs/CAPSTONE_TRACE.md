# Capstone trace

Every statistic the game shows comes from `src/data/capstone.json`. This table lists each value, its report section,
and whether the exact figure was found in the extracted report text (`reference/capstone/report.txt`, automated check;
also enforced by `test/cards.test.js`). Insight cards reference values by path, so a card cannot show an untraced number.

| Path | Value | Report § | Found in report text |
|---|---|---|---|
| `survey.N` | 100 | 4.2 | yes |
| `survey.female` | 61 | 4.2 | yes |
| `survey.male` | 37 | 4.2 | yes |
| `survey.age18to24` | 63 | 4.2 | yes |
| `survey.age25to34` | 25 | 4.2 | yes |
| `survey.students` | 68 | 4.2 | yes |
| `survey.car` | 63 | 4.2 | yes |
| `survey.motorcycle` | 25 | 4.2 | yes |
| `survey.rickshaw` | 7 | 4.2 | yes |
| `survey.commercial` | 4 | 4.2 | yes |
| `satisfaction.mean` | 3.68 | 4.4 | yes |
| `satisfaction.sd` | 0.83 | 4.4 | yes |
| `satisfaction.satisfiedPct` | 62 | 4.4 | yes |
| `satisfaction.neutralPct` | 31 | 4.4 | yes |
| `satisfaction.dissatisfiedPct` | 7 | 4.4 | yes |
| `store.rarelyOrNeverPct` | 43 | 4.3 | yes |
| `store.everyVisitPct` | 14 | 4.3 | yes |
| `store.dontWantToLeaveVehiclePct` | 37 | 4.3 | yes |
| `store.notAttractivePct` | 33 | 4.3 | yes |
| `h6.beta` | 0.353 | 4.13 (Table 4.26, 4.33) | yes |
| `h6.t` | 3.952 | 4.13 (Table 4.26, 4.33) | yes |
| `h1.beta` | 0.442 | 4.13 (Table 4.26, 4.33) | yes |
| `h1.t` | 3.522 | 4.13 (Table 4.26, 4.33) | yes |
| `h5.beta` | 0.254 | 4.13 | yes |
| `whyPSO.fuelQualityTrustPct` | 48 | 4.3 | yes |
| `whyPSO.locationPct` | 44 | 4.3 | yes |
| `whyPSO.loyaltyPct` | 5 | 4.3 | yes |
| `whyPSO.shopStopPct` | 3 | 4.3 | yes |
| `lubes.psoLubePct` | 43 | 4.3, 4.11 | yes |
| `lubes.competitorLubePct` | 57 | 4.3, 4.11 | yes |
| `lubes.trustDrivenPsoLubePct` | 50 | 4.3, 4.11 | yes |
| `lubes.locationDrivenPsoLubePct` | 34 | 4.3, 4.11 | yes |
| `lubes.chi2` | 2.544 | 4.3, 4.11 | yes |
| `lubes.cramersV` | 0.16 | 4.3, 4.11 | yes |
| `improve.cleanlinessWashroomsPct` | 46 | 4.12 (Table 4.19) | yes |
| `improve.staffPct` | 19 | 4.12 (Table 4.19) | yes |
| `improve.shopLayoutPct` | 17 | 4.12 (Table 4.19) | yes |
| `improve.lightingSafetyPct` | 10 | 4.12 (Table 4.19) | yes |
| `improve.complaintsPct` | 8 | 4.12 (Table 4.19) | yes |
| `complaints.mean` | 3.0 | 4.4 | yes |
| `complaints.sd` | 0.995 | 4.4 | yes |
| `ev.mean` | 2.76 | 4.4, 4.12 | yes |
| `ev.acLoungeWifiPct` | 30 | 4.4, 4.12 | yes |
| `ev.coffeeSnackPct` | 28 | 4.4, 4.12 | yes |
| `ev.workstationsPct` | 11 | 4.4, 4.12 | yes |
| `ev.lockersPct` | 8 | 4.4, 4.12 | yes |
| `newServices.grabAndGoPct` | 29 | 4.12 (Table 4.19) | yes |
| `newServices.hotFoodPct` | 23 | 4.12 (Table 4.19) | yes |
| `newServices.emergencyCarCarePct` | 18 | 4.12 (Table 4.19) | yes |
| `newServices.psoOwnBrandPct` | 16 | 4.12 (Table 4.19) | yes |
| `newServices.carWindowDeliveryPct` | 9 | 4.12 (Table 4.19) | yes |
| `newServices.motorcycleEssentialsPct` | 5 | 4.12 (Table 4.19) | yes |
| `digital.qrDiscountsPct` | 35.4 | 4.12 (Table 4.19, valid %) | yes |
| `digital.fuelFoodAppPct` | 30.2 | 4.12 (Table 4.19, valid %) | yes |
| `digital.fastLanePct` | 21.9 | 4.12 (Table 4.19, valid %) | yes |
| `digital.personalisedRewardsPct` | 8.3 | 4.12 (Table 4.19, valid %) | yes |
| `digital.qrComplaintsPct` | 4.2 | 4.12 (Table 4.19, valid %) | yes |
| `dwell.seconds` | 200 | 1.2 | yes |
| `company.outlets` | 3663 | 1.3–1.6 | yes |
| `company.raastQrOutlets` | 102 | 1.3–1.6 | yes |
| `company.evChargersKhiPew` | 9 | 1.3–1.6 | yes |
| `company.shopStopsRemodelled` | 18 | 1.3–1.6 | yes |
| `company.capexPKRbn` | 13 | 1.3–1.6 | yes |
| `company.solarMWtarget` | 1.5 | 1.3–1.6 | yes |
| `company.receivablesPKRbn` | 455 | 1.3–1.6 | yes |
| `company.sngplPKRbn` | 310 | 1.3–1.6 | yes |

Simulated values (KPI board, receipts, screens, charging, water) are tagged SIMULATED in the UI and documented in
`docs/SIM_MODELS.md`. Prices are illustrative (`src/data/prices.json`), labelled as not today's OGRA notification.

Sign-off for C1 (data fidelity): pending human review by Group 7A.
