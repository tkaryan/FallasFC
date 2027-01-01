# Compact layout: design and plan

Approved on 2026-12-31. Not committed: the repository asks for authorization first.

## Intent

Every module of a match and a team should be usable with almost no page scrolling, on desktop and
on a phone. No change to business rules, permissions, colors, or dependencies.

## Approaches

- **Side-by-side panels on desktop, two views on phones, dialogs for forms (chosen).** The pitch
  stays in sight and forms take no room until they are needed.
- Collapsible sections: the page still grows when they open.
- Separate pages: the pitch is lost from view.

## Design

- **Shared components:** `Modal` (native `<dialog>`), `ActionMenu` (`⋯`, native popover),
  `ViewSwitch` (two views below `lg`), and a small button size (44 px on touch screens).
- **Squad:** pitch height follows the window. Desktop: tools, bench and players on its right, the
  list scrolls inside. Phone: `Cancha | Jugadores`, bench in a column next to the pitch.
  The dragged player is drawn above everything, so the bench can scroll without clipping it.
- **Players:** one row each, attendance as two toggles (pressing the active one clears it), the rest
  in `⋯`. Guest and invitation link open dialogs.
- **Payments:** summary strip; debts and movements side by side, or two views on phones; payments
  under review first; forms, receipts and history open dialogs.
- **Rest:** lower headers, two columns in Match and Goals, full-width Team with compact members.

## Plan

1. Shared components and small button.
2. Squad: `MatchPlayers`, `MatchLineup`, `ParticipantList`, `InviteLink`, `GuestForm`.
3. Payments: `reviewFirst` (tested), `MatchPayments`, `PaymentItem`, `Receipts`, `PaymentForm`,
   `FinancialSummary`.
4. Headers, `MatchPanel`, `MatchGoals`, `MatchMvp`, team page.
5. Check at 1280×720, 1440×900 and 375×812 with long names, 22 players and every role; then lint,
   tests, typecheck and build.
