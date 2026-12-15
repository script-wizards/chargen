# Minimal ASCII Character Generator for BX and OSE

If you're like me then you generate a lot of level 1 characters because they keep dying.

`chargen` is a Character Generator for BX/OSE that outputs the result in a one page print-friendly character sheet. I wanted to capture a similar look as the old-school character sheets made using a typewriter.

The inventory is randomly generated using rules from Necrotic Gnome's Carcass Crawler #2.

The class is randomly picked while optimizing for the highest prime requisite XP bonus.

`web/` is the current version: a static page that rolls the character in the browser, served at [scriptwizards.org/chargen](https://scriptwizards.org/chargen/). Every character has a six-character code in its link, and the same code always rebuilds the same character. The Go server below is the original and no longer runs.
