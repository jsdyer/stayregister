# [Stay Register](https://coolcode.ca/stayregister/)

By Jeffrey Dyer

Explore Toronto’s short-term rental registrations by ward. Compare raw counts and registrations per 1,000 occupied homes in 2021.

<!-- coolcode:guide -->
Find Spadina-Fort York, then compare its total with a second ward using the housing benchmark. Registrations can tell you where permits are concentrated, but cannot measure nights booked.
<!-- /coolcode:guide -->

## Sources and interpretation

Contains information licensed under the [Open Government Licence – Toronto](https://open.toronto.ca/open-data-license/). Source is the City of Toronto [Short Term Rentals Registration](https://open.toronto.ca/dataset/short-term-rentals-registration/) dataset, retrieved December 24, 2026. No City endorsement is implied.

Run `python3 refresh.py` daily with Python 3.11+, curl and requirements.txt. The collector reads the city's CSV in memory and uses the registration number only to detect duplicates during a single run. It saves no addresses, units, postal codes, registration IDs or individual rows. Ward totals and citywide property-type totals are separate tables that describe the same records. Rare property labels are combined with the smallest remaining class. Readers cannot identify their component totals from this file alone. Check for changes in the composition of the Other category.

Compare day-to-day net changes after confirming the resource dates, full coverage and any licensing rule changes. A registration is not evidence that a dwelling was listed, booked, illegal or converted to long-term housing. After ward boundaries or property definitions change, retain the old series separately. Source dates are taken from the CSV resource metadata. Each check also preserves retrieval times and hashes.

## Expand or customize

The 25-ward Toronto map uses the City's [City Wards](https://open.toronto.ca/dataset/city-wards/) 4326 GeoJSON and [Ward Profiles](https://open.toronto.ca/dataset/ward-profiles-25-ward-model/), 2021 One Variable, row 44. Source credit goes to the City of Toronto and Statistics Canada, 2021 Census custom tabulations, 2023. Both inputs were checked December 24, 2026. The City total is calculated separately and can differ from a sum of rounded ward values. The rate uses registrations per 1,000 occupied private dwellings from the older 25% sample tabulation. It is a scale comparison only.

Run `python3 refresh.py` then `python3 build.py`. The second command accepts no network input. It checks hashes, ward names and totals before creating the local web data and two CSVs. All public resource dates are selectable. Multiple captures for a single city update date remain archived and the last is displayed. Day comparisons appear only with at least two distinct dates. Trends sample at most eleven points and preserve endpoints. All dates are available in CSV.

For a geometry review, download the two pinned resource URLs recorded in ward_reference.json and run `python3 prepare_map.py wards.geojson census.xlsx` using Shapely 2 and openpyxl. The optional step projects the shapes locally around Toronto, simplifies the outlines and places labels inside the largest polygon. It is separate from daily collection. Check the names, vintage and sample definition before publishing a new benchmark. Retain a separate map and series if boundaries change. Change display thresholds in web/app.js, then rerun the build and inspect the mobile view. Source checks must pass before publishing the reviewed web assets.


## Expand or customize

The website runs locally in the visitor's browser. Public files live in web/. The site's shared navigation and anonymous aggregate counters receive no selected values. The [public dataset](https://coolcode.ca/stayregister/data.json) is a JSON export of the same values used for the display. See [the last successful check](https://coolcode.ca/stayregister/status.json) for the UTC check time. Observation dates and report editions are separate.

Use Python 3.12 on Linux with curl, zoneinfo, Node 24 and the packages in requirements.txt if present. From a clean checkout run the following commands.

```sh
if test -f requirements.txt; then python3 -m pip install -r requirements.txt; fi
python3 scripts/sources.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m pip install -r tests/browser-requirements.txt
python3 -m playwright install chromium
python3 tests/browser_smoke.py
python3 -m http.server 8000 --directory dist
```

For an offline build use the committed evidence and run only python3 scripts/build.py. To add a source, extend the appropriate parser and its domain checks, register a new program in collection.json if necessary, and update build.py and web/app.js to handle both the older and expanded data. Run scripts/sources.py to validate the extraction and rebuild the export. Do not edit saved editions. Review new classifications and suppression flags, inspect the diff, run the tests and commit the validated data with the code.

The refresh workflow checks daily at the UTC schedule in .github/workflows/refresh.yml. Its manual dispatch repeats the same check. Each validated run adds a dated receipt in checks/. An unrecognized edition, download error or failed test stops the workflow before the archive commit or Pages upload. The separate guard covers the collector and its own schedule. Update the hub operations inventory alongside any schedule change. Push main for GitHub Pages with Actions as the source. PRs only build and check. Never commit dist/.
