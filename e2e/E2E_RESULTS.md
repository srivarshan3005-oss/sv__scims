# Browser test results (frontend only, stand-in API, emulated geolocation)

| Check | Result | Detail |
|---|---|---|
| landing page links to Citizen, Admin and Sub Admin sign-in | PASS |  |
| portal chooser: citizen registers publicly, staff only enroll (no public staff registration) | PASS |  |
| citizen registers then signs in and reaches the citizen dashboard | PASS |  |
| a citizen account is refused on the Admin sign-in page | PASS |  |
| Admin and Sub Admin sign in on their own pages and reach their own dashboards | PASS |  |
| forgot-password gives a neutral answer; an invalid reset link is rejected | PASS |  |
| Sub Admin enrollment: bad token rejected; valid invitation shows the department and completes | PASS |  |
| complaint form (emulated geolocation): marker, coordinates, accuracy and address appear with no click | PASS |  |
| submitting without typing any address stores the GPS coordinates, source GPS, locality and subcategory | PASS |  |
| tracking page: Google and Apple Maps links carry the real complaint coordinates | PASS |  |
| directions use the routing answer: 1.23 km / 5 min exactly as returned, route line drawn | PASS |  |
| location permission denied: no marker or location is invented; address search is the fallback | PASS |  |
| Tamil / English switch works and is remembered after reload | PASS |  |
| 390 px phone layout: no horizontal scrolling on 12 public pages | PASS |  |
| axe-core (WCAG 2.0/2.1 A+AA incl. colour contrast), 12 public pages, desktop | PASS |  |
| axe-core (WCAG 2.0/2.1 A+AA incl. colour contrast), 12 public pages, phone width | PASS |  |
| citizen pages on a 390 px phone: no overflow and no axe violations (8 pages) | PASS |  |
| Admin and Sub Admin pages on a 390 px phone: no overflow and no axe violations (12 pages) | PASS |  |

18 of 18 passed. Run on 2026-12-11.
