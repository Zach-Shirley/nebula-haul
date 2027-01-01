# Space Cargo Trader

**Status: v2.2 with daily trips, crews and Career mode (January 2027).** Playable on desktop and phones, installable, plays offline.

A space trading game. You fly a little cargo ship between eight ports, buying goods where they are cheap and selling them where they are wanted. Prices move with supply and demand, galaxy news and your own trading. Pirates and ion storms lurk on the space lanes, your starting loan grows every day, and the run ends after a set number of days. Finish with as many credits as you can.

You trade whole freight crates, from 120-credit crates of Meteor Gum up to 45,000-credit Alien Relics. Everything is fictional: Moon Melons, Comet Ice, Fusion Cores and the rest. There is no real money, real stocks or crypto anywhere in it.

**Play:** https://zach-shirley.github.io/nebula-haul/ · also in the [Foundry Arcade](https://foundry-arcade.vercel.app)

![Space Cargo Trader: the Nova Dock market](docs/screenshot.png)

## Career mode (v2.0)

A Career has no last day. You start in a 20-crate Shuttle at Nova Dock and build up from there:

- **Reputation.** Profitable sales (bigger deals count more), delivered contracts, answered distress calls and beaten pirates raise it; expired or dropped contracts lower it. Seven tiers, from Unknown to Legend.
- **The frontier.** Each tier opens something: **Ember Gate** (Plasma Tea), **Vela Outpost** (Star Silk), **Quasar Spire** (Quantum Chips) and **Brine Deep** (Void Pearls, 90,000 a crate). The four frontier goods go on sale everywhere once Ember Gate opens.
- **Ship classes.** Seven hulls from the Shuttle to the 1,500-crate Leviathan, sold at shipyards for a 50% trade-in on your old one. A hull sets your hold and can be faster, slower or armored.
- **Haulers.** Hire a Skiff, Barge or Titan at any bank and give it a bulk route (food, ice or tea). It earns that route's margin, minus wages, every day. While you are away it keeps going: each real hour counts as one day of hauling, up to 12, and the game shows what they earned when you come back. Each hauler keeps a two-week history of its route (bars, 7-day total, average per day). Game days do not pass while you are away. Your reputation sets how many you can run.
- **Frontier events.** Once a frontier system is open, a **Trade Fair** can lift every price at a frontier port for a few days (a great place to sell), and a **Guild Convoy** doubles what haulers earn on routes to or from it.
- **Pirate bounties.** From Trusted reputation, bank bounty boards post wanted pirate captains, each one tougher than ordinary pirates. They lurk on the lanes to and from one port for 12 days. Beat one in a fight for a big reward and a burst of reputation; let the poster lapse and nothing is lost. Paying a wanted captain off costs credits, never more than 40% of their bounty, and the hunt goes on. In a Career, repairs after a lost fight are capped at 120,000 credits.
- **Blockades.** A port can be blockaded for a few days: nobody can fly there, its haulers earn nothing, and what it makes costs more everywhere else.
- **Contracts** pay more and you can hold more of them as your name grows. Loan interest is capped at 2,000 a day, and Space Rescue comes back every 30 days.
- **Station modules.** Once you own Nova Dock, build three modules onto it at the Nova bank, three levels each: a **Docking Ring** that pays rent every day (also while you are away), a **Hangar Bay** with room for more haulers, and a **Patrol Wing** that keeps pirates off the lanes. Your crown and the station's gold ring show on the map, and your haulers' routes show as gold lanes.
- **30 goals,** from your first profit to buying Nova Dock station for 2 billion (its owners only sell to a Legend), then building it into a full star port. Landlord (1 billion in rent) and Ten Billion are stretch goals for after that.

Measured by `scripts/arc.ts` (a greedy bot that follows the best trade and takes fitting contracts, against a bot that trades at random, same rules and shop policy, 6 seeds, up to 1,400 days):

| | Greedy trader (median) | Random trader |
|---|---|---|
| Worth 1M | day 37, trip 16 | never |
| Trusted reputation | day 60 | day 566 |
| First bounty | day 150, trip 91 | never |
| Worth 100M | day 194, trip 133 | never |
| Renowned reputation | day 199 | never |
| Worth 1B | day 443, trip 272 | never |
| Legend reputation | day 556, trip 372 | never |
| Buys Nova Dock | day 562, trip 378 (6 of 6) | never |
| First station module | day 562 | never |
| Every module at level 3 | day 853, trip 585 (6 of 6) | never |
| Worth on day 200 | 116M | −0.4M |

A bot takes the best trade instantly; a person spends more time per trip, so the full arc is several hours of play, with haulers adding to it between sessions.

## Three trips a day (v2.2)

Every port puts up three trips each day. Tap one and the game loads the named cargo and flies there. The first is the best plain haul. The other two pay less for the cargo but add something:

- **Passenger:** pays a set amount when you land. **Buyer:** adds money for each crate of one good.
- **Wreck:** a derelict ship with a known sum inside, if boarding goes well.
- **Tail wind:** a day faster. **Voucher:** 40% off one upgrade at that port's shipyard.

Extras count however you fly there, so you can still pick your own goods and use the star map. **Sell all** sells everything except contract goods. The board comes from the run's seed, the day and the port, and uses none of the run's random numbers.

Measured on 40 seeds each of Quick and Classic, with random crew: taking a random card ends about level with always flying the best plain haul (255k against 275k, and 1.26M against 1.28M). Choosing by pay per day ends about 50% ahead (412k and 1.91M), and passes over the plain haul on about half of its trips. The Career table above was measured before this.

## Your crew (v2.1)

Before your first launch you pick one of three crew mates, and more seats open as you fly: after 2 and 5 trips in any run, and after 15 and 35 in a Career. They stay to the end, and each one changes how you trade:

- **Cook, Robot Builder, Jeweller:** their kinds of goods sell for 10% more everywhere.
- **Navigator:** trips of 3 days or more take a day less, and storms never cost cargo. **Packer:** 25% more hold. **Mechanic:** shipyards cost 30% less.
- **Banker:** the loan stops growing. **Mail Carrier:** pays at every port you haven't docked at for 6 days. **Job Finder:** contracts pay 25% more, plus one extra slot. **Reporter:** news moves prices half as much again.
- **Ex-Pirate:** pirates let you pass and share their loot (wanted captains don't). **Gunner:** 30% more fights won, double loot.

Who applies depends only on the run's seed, so a Daily Run offers everyone the same people. Runs saved before crews get their open seats when they load. The rules are in `src/crew.ts`, the portraits (drawn in code) in `src/crewArt.ts`.

## How to play in 30 seconds

1. Pick a run: **Quick Haul** (15 days), **Classic** (30), **Marathon** (50) or the **Daily Run** (20 days in a galaxy that's the same for everyone that day: same prices, news and encounter rolls).
2. Pick one of the three trips: it loads the cargo and flies. Or **Buy** something cheap yourself.
3. To go anywhere else, press **Travel**. The star map shows what every port pays today and your profit per crate; the best load you can afford and fit has a ⭐. Launch.
4. Survive the trip (pay off pirates, run, or fight), then **Sell** for a profit.
5. Grow: a bigger hold lets you carry pricier goods, a hired Bulk Freighter hauls hundreds of food and ice crates, and contracts get bigger as you get richer. Pay off your loan and repeat until the days run out.

## The rules

- **Eight ports.** Mossmoon grows melons and noodles, Cinder Forge builds robot parts and is desperate for ice, Frostbite Ring has ice and wants noodles, Glitter Reef has crystals and pays a lot for melons, Nova Dock is the fair middle, Halo Gardens is a sky resort with cheap ice that loves crystals, Zapton Relay sells cheap maps and gum and wants melons and parts, and Rustbucket Rift has cheap star maps, wild prices and the most pirates.
- **Prices are set once a day.** Every port posts today's prices, and they hold still all day unless you buy or sell a big pile (then they move a few percent and settle back over a few days). Overnight they drift a little, more at Rustbucket Rift. Shops always buy back for less than they sell, so profit comes from selling somewhere else.
- **Nine goods in three tiers.** Food and ice (Meteor Gum, Moon Melons, Comet Ice, Space Noodles) are cheap with big percentage swings between ports; Robot Parts, Glow Crystals and Star Maps sit in the middle; Fusion Cores and Alien Relics cost a fortune and earn the most per crate.
- **News.** Every item says what it means for you. Shortages, gluts and galaxy-wide crazes change prices for a few days; a market can be **sold out** (you can't buy there, but it pays extra) or have **no buyers** (you can't sell there). Pirate raids make a port's lanes dangerous; Space Patrol makes them safe. Rumors announce events a day or two ahead.
- **Travel** takes 1 to 4 days. Something may happen on the way: pirates, an ion storm, an asteroid field full of glowing ore, a derelict ship to board (or not), a distress call, a space whale, a floating crate or a wandering trader with a bargain. Dangerous ports make pirates more likely (paying them off costs a fifth of your cargo); for the first six days they are rarer and weaker, so new captains get a fair start.
- **Upgrade tree** at Nova Dock, Cinder Forge, Frostbite Ring and Zapton Relay, in four branches:
  - Cargo: hold from 20 up to 120 crates.
  - Propulsion: engines shorten trips in whole days (Engines I: 3-day trips take 2; Engines II: 2-day trips take 1 and 4-day trips take 2; Engines III: about half), then an **Afterburner** after Engines II for better escapes and asteroid runs.
  - Defense: shields (better fights, fewer storm losses), then a **Laser Turret** and **Decoy Balloons** after Shields I.
  - Tech: a **Trade Scanner** (the map shows prices for the day you would arrive, counting the news), then a **Trade Computer** that marks the best haul to every port.
- **Your ship shows its upgrades.** The shipyard draws your ship: a bigger hold makes it longer, each engine tier has its own nozzles, and shields, turret, decoys, scanner, computer and a towed freighter all appear on it.
- **Bulk Freighter.** Hire a small, medium or large tanker (100, 250 or 500 crates) at any bank. It carries food and ice only, trails your ship, costs a fee every morning and draws a few more pirates.
- **Contracts.** Every port posts three delivery jobs a day, sized to how rich you are; food and ice jobs can be bulk orders. Accept up to four. Goods in your warehouse at the destination count.
- **Storage.** Rent a warehouse at any port for 200 crates: stock up when prices crash, sell when news makes them spike, or keep goods ready for contracts there.
- **Wait a day** to let a rumored price spike arrive, a pirate raid pass, or a price you pushed with a huge order settle back.
- **Bank.** You start with 15,000 credits and a 10,000 credit loan that grows 2% a day; borrowing to fill a bigger hold is a fair plan. Borrow more or repay at any port except Rustbucket Rift.
- **Stars.** Each run length has three net-worth goals (Quick 100k / 300k / 700k, Classic 300k / 1.2M / 3M, Marathon 1M / 5M / 15M, Daily 150k / 500k / 1.2M). A goal bar shows how close you are.
- **Broke?** Space Rescue tows you a one-time 5,000 credit loan. Scores below zero don't go on the board.
- **Score screen.** Stars, a net-worth-by-day chart against the star goals, and nine badges (Debt Free, Explorer, Pirate Hunter, Lane Hero, Salvager, Big Deal, Master Builder, Mega Hold, Star Courier).
- **Score** = credits + cargo and stored goods (sold for you at the end) − debt. Your top five per mode are saved, and an unfinished run is saved automatically.

## Controls

Touch or mouse everywhere. Keyboard: **1–3** take a trip, **A** sell all, ↑↓ pick a good, **B** buy, **S** sell, **T** travel, **W** wait a day, **Y** shipyard, **L** bank, **H** storage, **J** jobs, **F** freighter, **Esc** menu. In the trade sheet ← → change the amount (Shift for 10), **M** max, **Enter** confirm. On the map the number keys pick a port and **Enter** launches. Encounters take **1–3**.

## Run it locally

```
npm install
npm run dev        # http://127.0.0.1:5737
npm test
npm run build      # base "/"
BASE_PATH=/play/nebula-haul/ npm run build   # or: npx vite build --base=/play/nebula-haul/
```

On Git Bash for Windows, set `MSYS_NO_PATHCONV=1` before passing `BASE_PATH`.

## How it works

Vite and TypeScript with no runtime dependencies apart from the bundled Outfit font. `src/engine.ts` holds all the rules as plain functions over a JSON state with a seeded random generator, apart from any drawing: prices, events, travel, encounters, upgrades, the bank, warehouses and scoring. `src/main.ts` is the interface, `src/shipArt.ts` draws the player's ship from its upgrade levels, `src/visual.css` holds the ship animations and the planet spin, `src/stars.ts` the warp-speed starfield, and `src/audio.ts` synthesises an original synthwave loop and all the sound effects with Web Audio, so there are no audio files. `build/pwa-plugin.ts` writes a service worker that precaches the build relative to its own scope, so the same build works at `/` or under any base path.

## Verification

- `npm test` (87 tests): every extra does what its card says and the trips use none of the run's random numbers; each crew mate does what the card says and none of them makes buying and selling straight back pay; pirates never take more than the share they promise, freighters carry food and ice only and charge daily, sold-out and no-buyer markets block trades, contracts fill from warehouses and grow with your worth, a bulk melon run pays, every engine tier shortens trips in whole days; a first-time player who borrows the max and always flies the map's ⭐ trade profits on most trips and usually earns a star; a normal order barely moves a price and other ports' prices hold still within a day; prices rise when you buy and fall when you sell, buying and selling straight back always loses money, quotes match real costs, the hold and cash limits, pressure fading, prices staying sane over 50 days, events, interest, the borrowing cap, shipyard and bank rules, warehouses, scoring, travel and the day limit, every encounter choice across 400 seeded trips, a greedy bot that makes money on every seed, raids and patrols, the scanner and decoys, rescue, and loading older saves, the upgrade tree locks, the Trade Computer, and history and badges.
- Headless Chromium (Playwright, `scripts/smoke.mjs`): title, new run, buy, map, travel, encounters, sell, bank, storage and the end screen at 1280×800 and at 375×740 with touch. No console errors and no sideways scroll at 375px.
- A separate AI agent (Sonnet) play-tested a full Quick run on desktop and a Classic run on a 375px phone. Its fixes: resuming a run saved mid-trip, a rescue for broke players, no negative high scores, a pirate tip, map layout, 44px tap targets and a softer best trade loop.
- v1.5 rebalance after founder play-testing: prices fixed per day with gentle trade impact, public prices for every port, milder news swings, fewer and cheaper pirate fights, 2% interest, clearer labels.
- v1.6 (after a second founder play-test): freight-scale prices with two top-tier goods, Bulk Freighters, scaled contracts, sold-out and no-buyer markets, news effect lines, whole-day engine tiers, a ship that shows its upgrades, and smoother planet spin. Saves and high scores from earlier versions are reset because the money scale changed.
- v2.0 Career mode: frontier systems and goods, reputation, ship classes, haulers that work while you are away, blockades, trade fairs, guild convoys, pirate bounties, hauler route history, station modules after Nova Dock and 30 career goals; the station needs Legend reputation. Timed runs keep their rules; old saves load.
- v1.6.1 quality pass: the credits bar stays on screen, phones show the market first, a four-step how-to, a clear travel screen, fair pirate losses, rewards that keep up with your worth, and no more two-port Glitter Reef and Rustbucket Rift loop. Full runs played through the real interface in headless Chromium at 375×812 (touch) and 1280×800.
- Not tested: real phones and how the music sounds on phone speakers.

All rights reserved; source is public to read.
