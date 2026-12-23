# LifeOS PROGRESS

Read this first in any new chat. Status words: VERIFIED (seen in code or output), INFERRED (likely, not confirmed), UNKNOWN (ask the owner).

## 1. Project
- LifeOS: personal life app. Pixel style, plain HTML/CSS/JS, no framework, data in localStorage.
- Live: https://sirawitkor68-netizen.github.io/LifeOS/ (GitHub Pages). Folder on Mac: ~/LifeOS.
- Owner is a beginner. Works in Terminal, TextEdit, Safari. UI text is English. Currency baht.
- Timezone: Store.todayKey() always uses the fixed Asia/Bangkok constant. settings.timezone is stored but never read for dates (VERIFIED).

## 2. How we work (rules)
1. Reply in English, warm and direct, no padding.
2. Never guess file contents. Ask for read-only commands (cat, grep, ls). Give COMPLETE files, or patch scripts where every edit matches exactly once and prints ALL PATCHES OK or FAILED.
3. Every step: safety git commit, files or patch, node --check on every JS file touched, test checklist (Mac localhost:8080 with Cmd+Shift+R twice, and iPhone), git commit, push and deploy steps, then WAIT for OK.
4. Say where to paste: Terminal for shell, Safari console only for JavaScript. Say "don't run twice" for patch scripts.
5. Any app file added or changed: bump CACHE_VERSION in sw.js and add new files to the CORE list. Export a backup on the phone before deploying.
6. Warn about wrong or confusing logic. Mark VERIFIED, INFERRED, UNKNOWN.
7. No code unless the owner asks for the step. Do not start the next phase until OK.
8. Wording warm and neutral: no guilt, no red alarms for lateness or overspending.
9. Never delete data or features. Hide instead.
10. Keep files small (older rule: under about 300 lines each).

## 3. File map (about 8,500 lines, about 60 files)
- index.html, sw.js, manifest.json, icon-generator.html
- css/: base, components, themes, fonts, today, tasks, quests, focus, checkin, buddy, island, pick, money, charts
- js/store.js: the ONLY file allowed to touch localStorage
- js/app.js: hash router, tab bar, + button, More screen
- js/ui.js: shared UI helpers. UI.h, UI.card, UI.button, UI.pageHeader and others
- js/today.js, days.js, plan.js, checkin.js: Today screen, daily record, plan my day, evening check-in
- js/tasks*.js, focus*.js: tasks and focus timer
- js/quests*.js, quest-*.js, pick.js: quests
- js/buddy*.js, sprites.js, island*.js: buddy and island
- js/money*.js, pie.js: money (spending, income, budgets, bills, safe to spend, debts, wallet, stats)
- js/life-stats*.js: whole-app My stats
- js/settings.js, settings-look.js: settings, backup, Look screen
- js/quick-timer.js: UNUSED leftover (VERIFIED nothing loads it). Kept, not in sw.js.
- fonts/: DepartureMono (default UI), PressStart2P (big titles), VT323, DotGothic16, PixelifySans

## 4. Storage (store.js)
- Key prefix "lifeos:". One meta record: schemaVersion, createdAt, lastExportAt, lastChangeAt. (VERIFIED)
- SCHEMA_VERSION = 2. Migration loop exists. A step must THROW if it fails. (VERIFIED)
- Store has collections (arrays of records with id, createdAt, updatedAt) and settings. No single-object storage. (VERIFIED)
- Collections in use: quests, days, money, debts, bills, tasks, focus. money and bills share code: a paid bill is a normal money expense with billId and billMonth. (VERIFIED names; "days" contents INFERRED: check-in and main item)
- Export loops over ALL lifeos: keys except meta, so new data is included automatically. Import accepts any object or array section and rolls back on failure. (VERIFIED)
- New keys with safe defaults need NO schemaVersion bump. Avoid bumping: an older app refuses newer backups.
- Settings keys seen in code: theme, pixelFont, pixelFace, timezone, currency, moneySavings, moneyOpening, moneyDebtsInSafe, moneyBudgets, moneyCats, lastDebtDir, lastTaskType, lastMoneyCat, lastIncomeSource, lastBedtime, lastFocus, focusRun, checkinHour, questsSeeded, buddy, buddyStage, buddySnooze, buddyAsked, buddyAskDone, buddyAsk.
- Defaults: theme sunset, timezone Asia/Bangkok, currency THB.

## 5. Router (app.js)
- Routes: today, plan, checkin, focus, buddy, island, tasks, quests, money, more, settings, look, stats. Each has tab, sec, fab, render. Unknown hash falls back to Today. Old #/quests/trophies goes to island. (VERIFIED)
- Tabs today: Today, Tasks, Quests, Money, More. The + button is a floating button that opens Add Task, shown only on Today and Tasks.
- More has a disabled "Habits and health" row (placeholder).
- Step 2 note: when tabs move into More, those routes must use tab: 'more' so a tab shows as active.

## 6. Money rules (verified in earlier chat)
- Cash = starting balance + income + cash borrowed + cash received back - spent (bills included) - cash lent - cash paid back.
- A debt with cash:false is "on account": moves no cash until a payment is made. Payments always move cash.
- Net worth = cash + owed to me - I owe. Debts never count as spending.
- Safe to Spend = (income + cash debts in - cash debts out - debts I owe due this month - bills still to pay - savings goal - spent) / days left. Switch settings.moneyDebtsInSafe, default on.
- Wallet and Stats store nothing; they are calculated.
- UNKNOWN: owner once saw cash move on an on-account debt. Probably Safe to Spend (debts due this month) or a cash-saved debt. Ask if it still happens.

## 7. Done / deployed state
- Built: Today, Tasks, Quests, Focus timer, Buddy and Island, Money, My stats, 5 themes, Look screen, Export/Import backup, Departure Mono font update.
- sw.js CACHE_VERSION = v23 (local). Font update tested OK by owner.
- GitHub origin/main is at 6c47d8b ("S1: whole-app stats"). 4 local commits are NOT pushed: Wallet link, My stats on More, before fonts, fonts (v23). Plan: push once after Step 1a is tested. Export a phone backup first.
- sw.js check done: every CORE file exists. No missing fonts.

## 8. Not existing yet (VERIFIED by search)
- Habits, wake-up, calories, weight: no code.
- Mood and energy (1 to 5) exist in the evening check-in (checkin.js) and are charted in My stats. Step 4 can reuse them.

## 9. Plan: SIMPLE MODE
Goal: useful in 30 seconds a day. 1 to 2 taps, no required typing on Today. Keep pixel style and themes. Departure Mono for numbers.
- Step 0: PROGRESS.md (this file).
- Step 1 is split:
  - 1a Wake-up card
  - 1b Habits card
  - 1c Calories card (setup, presets, bar)
  - 1d Weight check-in
  - 1e Spending card and shortcut row
  New cards go in a new file (js/today-cards.js) ABOVE the old Today content. today.js stays almost untouched. Old content moves to More in Step 2.
- Step 2: tabs become Today | + | More. + opens a menu of quick actions (proposed: Add spending, Add task, Log a meal, Weigh in, Start focus, Evening check-in). Settings toggles "Show buddy & island" and "Simple Money". Check nothing becomes unreachable and old links work.
- Step 3: Money fixes. Exclude borrowed cash from Safe to Spend (conflicts with the formula above; warn first). Add "this was a purchase" for on-account debts.
- Step 4: Progress Board (display only): monthly habit grid, daily %, per-habit bars, mood/energy lines (reuse check-in data), month switcher, summary stats. Turns on the "Habits and health" row.

## 10. Decisions so far
- Wake-up: one tap "I'm up" stamps the time, editable afterwards. Start target 10:30, goal 07:00, moves 15 min earlier after 5 of last 7 days hit, counting only days since the last move. Unlogged days are not hits and never shown red. "Pause this week" switch: target never moves while paused. Target only moves earlier, stops at 07:00.
- Habits: Gym, Read, Ate healthy, Main Quest. Plain ticks (Main Quest not linked yet). Stored by ID so renaming keeps history. Tapping a past dot toggles that day.
- Calories: Mifflin-St Jeor. Suggested target = maintenance - 400 but never below estimated BMR. Note: estimate, not medical advice. No deficit suggestion under 18. Sex options: Male / Female / Prefer not to say (average). Over-target uses neutral colour and wording. NO seeded meal presets: owner adds meals manually; "Add a meal" must be easy to find.
- Weight trend: weigh in any time; the line averages entries from the last 7 days; gentle weekly nudge, never a "missed" message.
- Spending card: reuse the money collection. Lean: show only entries WITHOUT billId (INFERRED, owner can change). Preset chips (for example 20, 50, 100) plus a number field.
- New data: collections for logs (habit ticks, meals, weights, wake-ups); nested settings for small config. No store.js edit. Dates via Store.todayKey().

## 11. Open items
- UNKNOWN: quest rules (limits, idea waiting days, inactive check, wishlist wait).
- UNKNOWN: whether pixel fonts have the baht sign. Test at the Spending card.
- UNKNOWN: contents of today.js, days.js, today.css, ui.js. Ask at Step 1a.
- Known weak spots: no automated tests, manual backup, iPhone Safari can clear storage if not on the Home Screen, 31 daily bars narrow on iPhone, Copy reminder uses the clipboard, original SPEC.md lost.
- DotGothic16-Regular.ttf (2 MB) is in fonts/ but not pre-cached. The Latin woff2 is used.

## 12. Change log
- Step 0: PROGRESS.md created. No app files changed.
- Step 1b: Habits card on Today (v25), under the Wake-up card. New files: js/habits.js (logic), js/habits-ui.js (card). Added habit styles at the end of css/today-cards.css and one line in today.js (HabitsUI.card()). Data: collection "habits", one record per date { date, done: [ids] }. Fixed habits: gym, read, healthy, main. Main Quest is a plain tick, not linked to the real Main Quest card (owner chose option A). Renaming or adding habits is skipped for now. Tapping any past square toggles that day. Future days cannot be toggled. Tag before-1b marks the state before this step. Step 1a (v24) was confirmed deployed by the owner.
- Step 1b confirmed tested and deployed by the owner (v25).
- PLAN CHANGE (owner request): eating is its own tab, "Eat" (6th tab, next to Today; Step 2 later trims the bar). Today keeps a small Eat card with quick chips. Tracks kcal plus protein, fat and carbs (grams). Over-target is intentionally urgent for calories only: danger-coloured number, bar and banner "OVER by X kcal", amber within 100 kcal. This overrides the earlier "no red" rule for calories (rule 8 still applies elsewhere). A "recent average" line shows the previous 7 logged days so one big day is not a failure. The old unreleased calories 1c was shelved with git stash (stash message "old 1c calories (not released)").
- Step 1c (new): files js/eat.js (maths and log), js/eat-setup.js (target pop-up), js/eat-ui.js (Eat screen + todayCard), css/eat.css. Patched index.html (tab, css, scripts), sw.js (v26), app.js (route eat, tab 'eat', sec 'health'), today.js (EatUI.todayCard()). Data: collection "food" {date, kcal, protein, fat, carbs, note}; nested setting "eat" {sex, age, height, weight, activity, bmr, maintenance, target, protein, fat, carbs, source}. Target = maintenance - 400, never below BMR, rounded to 10 (Mifflin-St Jeor: male +5, female -161, prefer-not +(-78); activity 1.2, 1.375, 1.55, 1.725). Default macros: protein 1.8 g/kg (rounded to 5), fat 25% of kcal, carbs the rest. Entry kcal 1 to 3000, grams 0 to 500, blank kcal = 4P + 4C + 9F. Target 800 to 6000. Under 18: no suggestion. No store.js edit, no schema bump. Tag before-1c-eat marks the state before this step.
- Order from here: 1c-2 saved meals with macros; 1d weight and body fat check-ins; 1c-3 fat-loss planner (body fat now and goal, pace choice, 7,700 kcal per kg rule of thumb, deficit capped at 25% of maintenance and never below BMR, reads latest weigh-in); then Step 2 (tabs and + menu), Step 3 (money fixes), Step 4 (Progress Board).
- Step 1c (Eat tab, v26) confirmed tested and deployed by the owner.
- Step 1c-2 (v27): saved meals and fat/carbs warnings. New files: js/meals.js (logic), js/eat-meals-ui.js (My meals card and Today chips). Patched index.html, sw.js, js/eat-ui.js; styles appended to css/eat.css. Data: collection "meals" {name, kcal, protein, fat, carbs, uses, lastUsedAt}. Logging a meal copies its numbers into a normal food entry (note = meal name), so editing or removing a meal never changes old entries. Meals sorted by uses, then name; Today shows the top 3. "Save as meal" button on each entry. Blank kcal is worked out from the macros. Owner request: fat and carbs over their gram target show a red line, red bar and a red banner ("FAT OVER by X g", "CARBS OVER by X g"), also on the Today card. Protein is never flagged. These follow the saved macro targets, so the later fat-loss planner needs no change here. OPEN: owner said "carb/sugar"; there is no separate sugar number yet. Ask whether to add an optional sugar field with a limit (WHO guidance: free sugars under 10% of calories). Tag before-1c2 marks the state before this step.
- Step 1c-2 (v27) confirmed tested and deployed by the owner.
- SUGAR: owner paused it. Do not add a sugar field or limit unless the owner asks for it later. (Idea if asked: optional "Sugar (g)" on entries and meals, limit about 10% of calories.)
- Step 1d (v28): Body card on the Eat screen, under My target. New files: js/body.js (data and trend maths), js/body-ui.js (card, form, Today nudge). Patched index.html, sw.js, js/eat-ui.js (BodyUI.card() at the end of render, BodyUI.nudge() on the Today card), js/eat-setup.js (weight box prefilled from the latest weigh-in); styles appended to css/eat.css. Data: collection "body" {date, weight, fat, method}, one entry per date (a second save on the same date edits it). Weight 25 to 300 kg, body fat 3 to 60%, one decimal, comma accepted. Method tag: scale, calipers, scan, estimate (optional). Headline = 7-day average (last 7 days including today); also change vs the week before, and change since the first entry. Body fat trend only compares readings with the same method as the most recent reading. Nudge on Today only when the last weigh-in is 7 or more days old. Weigh-ins never change the calorie target on their own; only Change target reads the latest weigh-in, and nothing saves until Use this target. Kg and percent only: owner decided NO lbs. No chart yet (Progress Board, Step 4). No store.js edit, no schema bump. Tag before-1d marks the state before this step.
- NEXT: 1c-3 fat-loss planner. Reads Body.latest() / Body.fatTrend() for weight and body fat. Inputs: body fat now, goal body fat, pace (gentle 0.25 to 0.5%, steady 0.5 to 0.75%, faster up to 1% of body weight per week). Maths: fat mass = weight x fat%; goal weight = lean mass / (1 - goal%); 1 kg fat about 7,700 kcal; deficit = kg per week x 7,700 / 7. Guardrails: deficit at most 25% of maintenance, target never below BMR, no suggestion under 18, soft "check with a professional" note for a very low goal body fat, say plainly that body fat readings can be off by several points.
- Step 1d (v28) confirmed tested and deployed by the owner.
- Step 1c-3 (v29): fat-loss planner. New files: js/fatloss.js (maths and plan storage), js/fatloss-ui.js (card and pop-up). Patched index.html, sw.js, js/eat-ui.js (FatLossUI.card() between My target and Body). No new CSS. Data: nested setting "fatloss" {active, goal, pace, startDate, startWeight, startFat}. Inputs: weight, body fat now, goal body fat (5 to 50, at least 1 point below now), pace. Paces (percent of body weight per week): gentle 0.4, steady 0.6, faster 0.8. Maths: goal weight = lean / (1 - goal); fat to lose = weight - goal weight; deficit = kg per week x 7,700 / 7, capped at 25% of maintenance; target rounded to 10 and never below BMR (BMR + 0.5, rounded up to 10); weeks = ceil(fat to lose / realised kg per week). Maintenance is recalculated from the weight entered in the planner using the saved profile (Eat.estimate); the saved target is untouched until the owner presses Start plan. Start plan sets target and macros (protein 1.8 g/kg, fat 25%, carbs the rest) and source 'plan', with rollback of the Eat settings if saving the plan fails. Stop plan leaves the target alone. No plan for under 18s or without a profile. Soft notes for a very low goal (below 10%, or below 18% if Female), a pace limited by the 25% cap or the BMR floor, and a plan over 78 weeks. Active card shows goal, week number, latest body fat progress, weight change, and a refresh hint when weight moved 2 kg or more since the start. Owner was not asked the planner questions; recommended defaults were used and are easy to change. Tag before-1c3 marks the state before this step.
- NEXT: Step 2 (tabs and + menu; Today gets shorter; the 6-tab bar is trimmed), then Step 3 (money fixes), then Step 4 (Progress Board with charts for weight, body fat, calories, habits and wake-up).
- Step 1e (v30): Eat summary card reformatted to match the owner's reference picture ("Today's Nutrition": kcal / target line, one bar, three columns Protein / Fat / Carbs with grams and x / y g). Theme unchanged. New file js/eat-summary.js (EatSummary.card); eat-ui.js render now calls it (old summaryCard left unused). Fat or carbs over target: number turns red and "OVER by X g" shows under that column; protein never flagged. kcal line is green / amber (within 100) / red (over) with the banner kept. The small Eat card on Today still uses the FAT OVER / CARBS OVER banners. Styles appended to css/eat.css. No data change. Tag before-1e marks the state before this step.
- NOT DONE (owner pasted a long GPT brief): a full food database with USDA FoodData Central / Open Food Facts / Thai FCD integration, search, per-100g records, serving calculator, templates, copy previous day. Reasons: LifeOS is a static GitHub Pages app with no backend, so an API key cannot be kept secret; Thai FCD has no public API. Existing features already cover saved meals, recent entries and history in part. If wanted, do it as separate small steps. "Additional nutrients" (fiber, sugar, sodium) from the picture is also pending the owner's answer; sugar was paused earlier.
- Step 1e (v30) confirmed tested and deployed by the owner. Owner decisions: fiber, sugar and sodium skipped for now. Food database: owner will type foods in by hand for now; come back later to consider USDA / Open Food Facts / Thai FCD (static site, no backend, so keys cannot be hidden; Thai FCD has no API). If revisited: start with a local food list, Thai and English search, grams calculator, reusing saved meals.
- Step 2 (v31): tab bar is now Today | Eat | Money | More. Tasks and Quests tabs removed from index.html; their routes now use tab 'more' and are reached from big rows at the top of More. The existing floating + button (#fab) now opens AddMenu (new js/add-menu.js): I'm up (only if not logged today), Add a task (TasksUI.openAdd), Log food (quick +100/+250/+500 or Open Eat), Log weight (BodyUI.openForm), Money (opens #/money; Money's own add form not wired because money code not seen). The + shows on today, tasks, eat routes. Exports added: WakeUI.imUp, BodyUI.openForm. Four-tab label size restored in css/eat.css. Plan changed from the earlier idea of a + in the middle of the bar: the existing floating + is reused. Old links still work. Tag before-2 marks the state before this step.
- NEXT: Step 2b: shorten Today (needs js/today.js and css/today.css). Planned order: Wake-up, Habits, Eat, Main Quest, Side Quests, Evening check-in; buddy strip, active quests, focus, What now? and My stats move to More or lower. Then Step 3 (money fixes; needs js/money*.js to wire + > Money entry), Step 4 (Progress Board).
- Step 2 (v31) confirmed tested by the owner (assumed from the owner's message; verify if unsure).
- Step 2b (v32): Today shortened and reordered by replacing render() in js/today.js only (card functions untouched). Order: running Focus card (only when running), evening check-in (only when due and not done), Wake-up, Habits, Eat, buddy question card, Plan-my-day offer, Main Quest, Side Quests, money safe card, evening check-in (if not due-first), Tools card, buddy strip. New Tools card: What now?, Start focus (hidden while a timer runs), Active quests (N) which opens #/quests. Removed from Today: My stats button (still in More), Active quests list (activeCard/questRow left in the file, unused), idle Focus card. No data or CSS change. Tag before-2b marks the state before this step.
- NEXT: Step 3 (money fixes; needs js/money*.js and css/money*.css to wire + > Money entry), then Step 4 (Progress Board with charts).
- Step 2b (v32) confirmed tested and committed by the owner (not yet pushed when 3a started; pushed together with 3a).
- MONEY PLAN (owner request, in Thai): biggest need is a clear "can still spend" number. Money comes from ONE credit card (limit 40,000) and irregular income (some months none); mostly spends on the card; occasional bank transfers. Wants: headline "Can still spend" with small lines for bank left and card left; stock pot as optional section at the bottom (Assets total), with move bank->pot (pot value typed by hand); everything synced so nothing is entered twice; split bills like Khun Thong (paid with bank or card; "shared bill" button; bill total + people; equal OR custom amounts; others' shares go to People owe me; Settled puts money into the bank); subscriptions removed completely (owner types monthly costs by hand). Owner answers: headline = bank + card left with card owed shown small; one card; one pot with Move to pot / Move back; owner included in split by default; remembered people; subscriptions GONE completely (not just hidden); one-time setup of balances. All UI stays in English.
- Step 3a (v33): accounts and Can still spend. New files js/money-card.js (logic), js/money-card-ui.js (headline card, My accounts setup, Pay card). Patched index.html, sw.js, money.js (clean() keeps optional acct 'card'|'bank'), money-form.js (Paid with chips; remembers settings.lastMoneyAcct), money-ledger.js (card expenses: delta 0 with memo and card flag; cardpay entries kind 'cardpay' delta negative; flows.cardpaid included in out; position().card and equity subtracts card owed), money-wallet-ui.js (card row text, cardpay opens MoneyCardUI.openPay, Money out line, Owed on the card line), money-ui.js (MoneyCardUI.headlineParts() under the page header). Data: collection "cardpay" {date, amount}; setting "moneyCard" {limit (default 40000), owed0, set}; expenses may carry acct. Card owed = owed0 + card expenses - card payments. Can still spend = bank cash (MoneyLedger.balance) + max(0, limit - owed). Pay card is a transfer, not spending. Setup asks bank now, limit, card owed now and works out the starting values from existing entries (rejects results below 0). Old expenses without acct count as bank. Wallet flows "spent" is now cash only (card expenses excluded); Money > Spending and Safe to Spend still count card expenses via Money.sum. Tag before-3a marks the state before this step.
- NEXT: 3b stock pot (Move to pot / Move back, pot value typed by hand, Assets section at the bottom); 3c split bills + settle (needs money-debts*.js, money-pick.js, money-plan.js, money-bills-ui.js pasted); 3d remove subscriptions completely (needs money-bills-ui.js and wherever bills/subscriptions are linked, including Safe to Spend and Wallet) and wire + > Money to MoneyForm.open; then Step 4 Progress Board.
- Step 3a (v33) confirmed tested and committed by the owner.
- Step 3b (v34): stock pot and My assets. New files js/money-pot.js (logic), js/money-pot-ui.js (assets card, move form, pot value form). Patched index.html, sw.js, money-ledger.js (pot moves are ledger entries kind 'potin' / 'potout': delta negative when moving in, positive when moving out; flows.potin / potout feed out / in; position().pot included in assets and equity), money-wallet-ui.js (open pot move, Money in/out lines, Stock pot line), money-ui.js (MoneyPotUI.assetsParts() at the very bottom of Money). Data: collection "potmoves" {date, amount, dir 'in'|'out'}; setting "moneyPot" {gain, set}. Pot value = net moved in - out + gain. Typing the pot value sets gain = typed - net moved, so editing or deleting moves keeps everything consistent. Moves cannot take the pot below 0 (including edits and deletes). Pot is NOT part of Can still spend; moving to the pot lowers it. My assets = bank + pot, plus lines for card owed and "after card owed". Wallet's Total assets still includes receivable (people owe me); Money's My assets card is bank + pot only. Safe to Spend (income based) ignores pot moves. Tag before-3b marks the state before this step.
- NEXT: 3c split bills and settle (needs js/money-debts-ui.js pasted; money-debts.js, money-debts-people.js, money-pick.js, money-plan.js already seen), 3d remove subscriptions completely (needs js/money-bills-ui.js pasted) and wire + > Money to MoneyForm.open; then Step 4 Progress Board.
- Step 3b (v34) confirmed tested and committed by the owner.
- Step 3c (v35): split bills. New files js/money-split.js (logic: compute, create, summary, remove), js/money-split-ui.js (Split a bill form, bill pop-up with Paid in full / Part, Shared bills card). Patched index.html, sw.js, money-card.js (spentOnCard also adds debts with acct 'card'), money-form.js (expense with splitId opens MoneySplitUI.openSplit instead of the plain form), money-ui.js (Split a bill button; listParts above the assets card), money-debts-ui.js (Split a bill button). Data: collection "splits" {date, total, acct, cat, note, mode, includeMe, mine}; expense for MY share carries splitId (and acct); one "owed" debt per friend carries splitId and acct. Bank-paid: debts are cash debts (cash true), so bank drops by the full bill. Card-paid: debts are on account (cash false) with acct 'card', counted in card owed, so bank unchanged and card owed rises by the full bill. Friend pays: normal debt payment adds cash to the bank (settle = Paid in full; Part opens MoneyDebtsUI.openDebt). Equal split works in satang; odd satang go to me first, then the others in order. Custom: others typed, my share = remainder, or amounts must equal the bill when I am not in the split. Delete split is allowed only if nobody has paid; no edit (delete and redo). Own share expense = the only part that counts as spending. Known limits: editing a split debt's amount or cash flag in Debts can put it out of step with the bill; Safe to Spend counts bank-split cash debts as money lent out (if debts are on) but not card-split shares. Tag before-3c marks the state before this step.
- NEXT: 3d remove subscriptions completely (needs js/money-bills-ui.js pasted; also check money-plan.js bills used by Safe to Spend and Wallet "Coming up") and wire + > Money to MoneyForm.open; then Step 4 Progress Board.
