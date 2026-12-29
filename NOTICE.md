# Third-party attribution and licence notes

## Map data and tiles
Map data is © OpenStreetMap contributors, available under the Open Database Licence (ODbL). The attribution is shown on every map and must stay visible. The default tile endpoint is the public OpenStreetMap tile server (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`). This is a **non-GitHub service endpoint that the map technically needs to draw tiles**. Its usage policy applies: identify your app (the browser sends a Referer), keep attribution, do not bulk-download or pre-fetch tiles, and expect to be blocked if you generate heavy traffic. It is not a guaranteed free service for a busy production site; use your own tile server (`REACT_APP_TILE_URL`, `REACT_APP_TILE_ATTRIBUTION`) if usage grows.

## Open-source libraries (no new dependency was added in this upgrade)
* Leaflet - https://github.com/Leaflet/Leaflet
* React-Leaflet - https://github.com/PaulLeCam/react-leaflet
* React, React DOM, React Router, Bootstrap, Bootstrap Icons, Axios, Recharts-style charts as listed in `frontend/package.json`
* Spring Boot, Spring Security, Spring Data JPA, Flyway, jjwt, Lombok, H2 (tests) as listed in `backend/pom.xml`

Check each package's own `LICENSE` in `node_modules` / the Maven artefact before redistributing. In particular, React-Leaflet 4 is, to the best of our knowledge, published under the *Hippocratic License 2.1*, which is a source-available "ethical source" licence rather than an OSI-approved one. It was already a dependency before this upgrade and was kept so the existing map was improved rather than replaced. If your organisation needs OSI-approved licences only, plan to use Leaflet directly (BSD-2-Clause).

## This project's own licence
The repository does not contain a `LICENSE` file, and one has not been invented here: choosing a licence is the owner's decision. Until one is added, default copyright rules apply and others may not reuse the code.

## Translations
The Tamil text was written by the assistant that produced this upgrade and has not been reviewed by a native Tamil speaker or a professional translator. Have it reviewed before public launch.
