# 1Oak Portal v2: changelog

Updated December 13, 2026. A working demo of the next version of the 1Oak Tracker. All data is fictional example data, and changes reset when the page reloads. The live portal has not been touched.

## Getting in
- **One sign-in screen, four views.** Pick **User** (the 1Oak team), **Partner** (capital sources), **Client** (borrowers) or **Affiliate** (CRE brokers, CLO brokers, lending institutions), then click whoever's view you want to see. There are no passwords in the demo.
- **Team roles:** Charlie Thomas and Jeff Thomas (Managing Partners), Devin Hunter (Managing Director), Eric Thomas (Director of Originations), Griffin Hillier and Richie Guerra (Originations).

## New UI and calendar
- **Rebuilt interface** in 1Oak's colors, with a left sidebar (Overview, Calendar, NPL Pipeline, Leads inbox, Prospecting, Partners, Clients, Affiliates, Tasks), light and dark mode, and REcap-style deal cards.
- **Calendar:** month, week and agenda views for each person or the whole team, with deliverables, follow-ups, call blocks, meetings, site visits and deadlines. Task due dates, closings, loan payments, draws, maturities and partner distributions appear on it automatically, so each user sees what's due that day.
- **Deadlines on deals:** assign a deliverable such as "Soft Quote / Term Sheet" to Charlie and Devin and it shows on both of their calendars. The deal card reads "Term Sheet needed by Dec 17", and the card gets hotter as the date gets closer: gold, then orange, then red when it's due or late.
- **Full deal records,** matching the original portal: Overview, Data Room, Valuation & Underwriting (comps, map, P&L, valuation, loan sizing), Soft Quote and Term Sheet with PDF download, Escrow Checklist and Capital Stack.

## Prospecting (internal)
- **Where ET sources Fund B candidates.** It works like a CRM: prospect lists from uploaded sheets, Form D filings, website inquiries, calls and emails logged in the app, outreach blocks, script and template banks, and follow-ups booked straight onto the calendar.
- **Analytics are credited to the three associates** (Eric, Griffin and Richie), so targeted outreach campaigns can be tracked per person.
- **Hiring signals removed,** so Prospecting stays focused on capital sources.

## Partners
- **Internal view:** open any partner to manage their positions, payments due from 1Oak, statements, processing fees and investment criteria (ticket size, asset types, markets). Choose which deals go into each partner's opportunity stream.
- **External portal:** click "View their portal", or sign in as a Partner. Partners see the opportunities we choose to share and can indicate interest. They also see their positions, scheduled payments and distributions, and statements.
- **Deal analytics for partners:** each shared deal has a deal memo with a synopsis, key metrics (LTV, DSCR, debt yield, NOI, comps), a stress test, the strengths and risks, and the partner's own coupon and income. It also has a strength and confidence rating across six factors. The ratings rise as documents land in the Data Room. The team can preview the memo from a deal's Capital Stack tab before sharing it.

## Clients
- **Internal view:** after Escrow, each deal becomes a client loan file, with documents, servicing, payments, draw schedules, maturities and timelines in one place. A deal moves through the portal from Intake to Qualified to Submitted to Escrow, and ends here as a funded client loan.
- **External portal:** click "View their portal", or sign in as a Client. Clients see their loan's payment schedule, draws, documents and servicing, and can submit a new deal.

## Affiliates
- **External portal:** sign in as an Affiliate, or click "View their portal" on any affiliate in the Affiliates tab. Brokers see their packages, where each one stands (Received, Under review, Intake, Underwriting, Credit, Escrow, Funded), what 1Oak lends on, and their fee terms.
- **Submit a deal, as a full package,** in five steps: borrower and property; loan request and narrative; a dedicated **Sources & Uses** that must balance; a **pre data room** for a desktop underwriting (rent roll, T-12, tax bill, insurance, PFS, REO schedule, entity docs, PSA, payoff, budget, valuation, photos); then review and submit. Documents aren't required, but every empty item needs a reason, and "Other" needs a written explanation.
- **Lands in the Leads inbox,** tagged to the affiliate and assigned to their relationship lead, with a package summary (core docs, items explained, S&U balanced) and a full package review.
- **Carries into the deal:** converting the lead opens an Intake deal with the package files in its Data Room (marked "Affiliate package"), the Sources & Uses on the deal Overview (editable there), and a comment listing what's missing and why. Files the broker adds later go straight to the deal's Data Room.
- **Internal view:** the Affiliates tab shows each affiliate's packages and where they stand.

## Deal memo and comps (Dec 19)
- **Example card from the live portal:** Palmara Capital Partners LLC, 751 & 755 S Clark St (Chicago) is copied in from portal.1oaklending.com with its deal fields, full underwriting (rent roll, 15 sale comps, 23 rent comps, P&L, valuation, debt, notes), term sheet, comments, deal chat, tasks and stage history. The data room was not copied. This is the one deal in the demo that is real, not example data.
- **Comps split by type:** in Comps analytics, sale comps filter by asset type (Multifamily vs Retail...) and rent comps by asset and unit type (Studio vs 3 Bed / 2.5 Bath...). Charts, tiles and the subject comparison follow the filter. Two "by type" tables compare every type at once. Apartments and hotel keys also compare rent per unit per month; commercial space compares $/SF.
- **Internal Deal Memo tab** on every deal: the partner deal memo exactly as partners see it, then the full underwriting: borrower and request, sources and uses, rent roll, operating statement, valuation and cap-rate sensitivity, loan sizing and returns, comps by type with every comp listed, LOI terms, file history, and the underwriting notes and comments. **Print / save PDF** prints the memo on its own.
- **Memo fixes:** a building with commercial space counts only its apartments as units, and is priced per SF rather than per unit.

## Spacing and finishing touches (Dec 19)
- **More room:** a slightly smaller type base (15px), with the same pixel spacing, more padding inside cards (24px), wider gaps between them (20px), and more page margin and header height.
- **From the 21st.dev blueprint template:** a drafting-grid backdrop on the sign-in panel and the Overview greeting, where the cell under the pointer lights up. Also live Denver and New York times in the top bar, cards that ease into place as a page opens or scrolls, a gold sweep across table rows on hover, and a selection frame on metric tiles. All of it honors reduced-motion settings.

## Underwriting layout (Dec 19)
- **Live portal fonts:** Barlow for text and figures, Barlow Condensed for titles and headline KPIs, as on portal.1oaklending.com. To return to Satoshi, remove `class="fonts-live"` from the `<html>` tag in `index.html`.
- **Pricing map:** under the sale comps, a scatter of every sale comp's $/SF against its cap rate, coloured by asset type, with the subject (purchase $/SF at our underwritten cap) and the comp average marked. Hover a dot for its address, price and cap. The rent comp chart lists up to 20 comps beside it, so both columns run level.
- **Asset Type & Mix, compact:** the same width and type size as the comp tables, so the whole mix fits on screen. Every column stays in the row, lease start and end included; the figure columns are cut to what their numbers need.
- **Deal Memo tab** now sits right after Valuation & Underwriting.
- **Comps by type, in their columns:** the sale-by-type table sits under the pricing map and the rent-by-type table under the rent comps, so each side reads top to bottom on its own.
- **Welcome name:** on every view's home page (team, partner, client, affiliate) the signed-in person's full name is set in the 1Oak wordmark serif, italic and deep gold, at the heading's size. It resolves like a quote board, each letter rolling through figures before locking in, and a hairline gold scan then sweeps beneath it and fades.
- **Vacant spaces:** type **V** in a row's current rent to mark it vacant. It collects no in-place rent (the P&L and value update), keeps its pro forma rent, and shows as Vacant in the memo and the PDF.

## Still to do
- **Hosting:** live on GitHub Pages (public). The Palmara deal is real data and is public there now; it can be swapped for an example deal or the repo made private before wider sharing.
- **File storage:** uploads in the demo (Data Room and affiliate packages) are listed by name but not stored. A hosted version needs real, secure file storage.
