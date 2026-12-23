# Changelog

All notable changes to this project will be documented in this file.

## [14.2.0] - 2026-12-23

### Added
- **Your own color for each estimate:** turn off "Smooth Gradient" in the Style Settings, then pick the colors next to the texts in the Estimation Settings. Estimates without their own color keep the one of the gradient.

## [14.1.0] - 2026-12-23

Requires Foundry 14.371 or newer.

### Added
- **Starfinder 2e:** stamina, tables for creature traits, and hiding hazards and vehicles, like in Pathfinder 2e.
- **Color Names:** the GM sees an asterisk (*) after the names of tokens whose estimates are hidden from players.
- **Data path to the hit points:** you get a warning if no token on the scene has hit points there. Short paths like `attributes.hp` now also work in PbtA and Custom System Builder.
- Other modules can add support for more game systems, see the README.

### Changed
- **Tables with several conditions** now apply only to tokens that meet all of them, e.g. undead that are bloodied. Before, a matching creature type, trait, keyword or condition could be enough. Check your tables if you combined conditions, and split those that should apply to either one.
- **Style Settings** are saved as one setting. Your current style is taken over when a GM logs in.

### Fixed
- **Dead NPCs** are shown as dead in many more systems, e.g. Shadowdark and Mörk Borg, and "Mark as Dead" works there.
- **NPCs Just Die** also works with tables that don't start at 0%, e.g. in Splittermond. Creatures with thousands of hit points no longer count as dead with their last few.
- **Estimation Settings:** the buttons for increasing and decreasing the priority of a table were swapped.
- **Color gradient:** the positions of the first and last color now count.
- **Death Marker:** in systems without their own "dead" condition, tokens with this icon are now shown as dead, as the setting says.
- **Coriolis:** "Hide Estimates on Tokens" works.
- **3D Canvas:** changing the style frees the memory of the old texts.

## [14.0.0] - 2026-12-12

First release of Nik's Health Estimate, a fork of Health Estimate 36.2.3 by mclemente and Shylight.

### Added
- **Switching from Health Estimate:** settings, changed keys, and the hidden or dead marks on tokens and actors are copied over once. Health Estimate's own data stays as it was.
- **Hide Estimates from Players** tells you the result for all selected tokens in one message.
- Complete German translation.

### Changed
- **Better performance:** estimates are only calculated when something changed, not on every step of a moving token or every change of vision. "Scale Estimates to Zoom" no longer draws all texts again while zooming.
- **Keys** that mark or hide tokens update all selected tokens at once.
- **Style Settings** use your browser's color picker for the gradient.

### Fixed
- **Display Estimates:** changing your setting no longer affects other users.
- **Estimates that stayed visible:** hiding an estimate, ending a combat or changing a setting now takes effect right away for everyone.
- **Special tables** with "Ignore Color" no longer turn their text into "Dead" for other tokens.
- **Dead marks:** removing the death marker from one creature no longer removes the mark from other tokens.
- **Color Names** colors names without hovering, uses the outline color, and restores the names when you switch it off.
- **Scale Estimates to Zoom** can be turned off without a reload.
- **Colors** are right for tables with more or fewer estimates than the default one when "Smooth Gradient" is off.
- **Estimation Settings:** adding, deleting or moving tables and estimates no longer loses what you typed, and moving a table keeps it selected.
- **Style Settings:** the preview animation works without "Smooth Gradient", and the outline of dead tokens follows your settings.
- **Dragging a token** no longer mixes up its estimate with that of the preview.
- **Status effects** are listed only once in the Estimation Settings.
- **D&D 5e:** tables for creature types and custom creature types work. "Add Temporary Health" counts temporary hit points for characters and NPCs. Factions show no estimate.
- **Draw Steel:** "Hide Objects' Estimates" works.
- **Daggerheart:** the tables for unconscious and dead characters work.
- **Simple Worldbuilding:** the estimation rule works again.
- **Alien RPG, Star Wars FFG, AGE, Warhammer Fantasy, A5E, Twodsix, Rêve de Dragon, Forbidden Lands and Custom System Builder:** fixed errors, and estimates that were missing or should have been hidden.
