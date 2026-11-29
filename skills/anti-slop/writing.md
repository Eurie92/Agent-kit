# Writing slop checklist

For README files, docs, UI copy, commit and pull request text, and client updates. Rule ids in brackets are the ones `tools/slop-scan.mjs` reports. The owner's brand voice wins over this list; a project can change the word list in `.slop.json`.

## Fix or explain
- **Stock words**: delve, tapestry, testament, seamless, robust, leverage, elevate, unlock, empower, cutting-edge, game-changer, realm, pivotal, vibrant, embark, foster [stock-word]. Use the plain word: "use", not "leverage"; "look at", not "delve into".
- **"Not just X, it's Y"** contrasts [contrast-cliche]. Say what it is.
- **Chat leftovers**: "Great question", "Certainly!", "I hope this helps", "Let me know if", "As an AI" [chat-leftover].
- **Em-dash overuse**: more than two on one line [em-dash-overuse]. Use a period or a comma.
- **Puffed-up importance**: "plays a pivotal role", "a testament to", "stands as". Say what it does.
- **Vague sources**: "experts say", "studies show" with no link.
- **Stacked hedges**: "may potentially help to somewhat improve".
- **Lists of three by reflex**, and dramatic one-line closers.
- **Format tells**: a bold label on every bullet, emoji bullets, a closing summary that repeats the text above it.

## Polish
- Long sentences that would read better split; passive voice where the actor matters; jargon a new reader would not know.

## Good writing in one line
Short sentences, common words, the actor up front, numbers and names instead of adjectives, and a link for every claim that needs one.

## Sources
en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing; github.com/blader/humanizer; github.com/sam-paech/antislop-sampler (over-used word lists); eqbench.com (slop score); vale.sh (style linting).
