# Nik's Health Estimate

![Foundry v14](https://img.shields.io/badge/Foundry-v14-orange)
[![Latest Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-health-estimate/latest/module.zip?label=latest%20downloads)](https://github.com/nschoenwald/niks-health-estimate/releases/latest)
[![Total Downloads](https://img.shields.io/github/downloads/nschoenwald/niks-health-estimate/module.zip?label=total%20downloads)](https://github.com/nschoenwald/niks-health-estimate/releases)

**Nik's Health Estimate** shows how healthy a token looks, for example "Barely Injured" or "Near Death", without
revealing its hit points. The GM decides on the texts, the colors, who sees them and when.

Based on [Health Estimate](https://github.com/mclemente/healthEstimate) by mclemente and Shylight (MIT license), with
bug fixes and better performance. See [What's different from Health Estimate](#whats-different-from-health-estimate).

---

## Compatibility

- **Foundry VTT**: V14 (14.371 or newer)
- **Systems**: more than 50, with their own rules for hit points, vehicles or conditions, among them D&D 5e, Pathfinder
  1 and 2, Starfinder 1 and 2, Savage Worlds, Daggerheart, Draw Steel and Cyberpunk RED. Other systems work if they store
  current and maximum hit points: if the estimates aren't right, enter the data path in the module settings, for
  example `attributes.hp`. You get a warning if no token on the scene has hit points there.
- **Languages**: English and German, plus the community's translations of Health Estimate into eleven other languages.
  Texts which aren't translated are shown in English.
- **Health Estimate**: don't run both. Nik's Health Estimate turns itself off while Health Estimate is active.

---

## Switching from Health Estimate

Deactivate Health Estimate and activate Nik's Health Estimate. When a GM logs in, the world settings and the hidden or
dead marks on tokens and actors in the world are copied over once. Each user's display setting and changed keybindings
are copied when they log in. Health Estimate's data stays untouched, so you can switch back. Actors and scenes in
compendiums aren't changed.

---

## Features

### Display (each user)

| Display Estimates | What it does |
|---|---|
| **On Mouse Hover** | Shows the estimate of the token under the mouse, or of all tokens while they are highlighted (Alt). |
| **Always Display** | Shows the estimates of all tokens you can see. |
| **Color Names** | Colors the tokens' names instead of showing a text. For the GM, names of tokens with hidden estimates get an asterisk (*). |
| **Never Display** | Turns the estimates off for you. |

### Behavior Settings (GM)

- Show the estimates to everyone, only GMs or only players, for all tokens, player characters or NPCs.
- Show them only in combat.
- Show dead tokens with their own text: NPCs at 0 hit points, and tokens marked as defeated. Vehicles and objects never
  count as dead.

### Estimation Settings (GM)

Edit the texts and the percentages they stand for. Add more tables for certain actor types, status effects and, in some
systems, creature types. A table with several of these conditions applies only to tokens that meet all of them, e.g.
undead that are bloodied. Within one list, a single match is enough. If several tables fit a token, the last one wins:
move a table down to increase its priority. Tables with **Ignore Color** replace only the text and keep the color of the
other table.

### Style Settings (GM)

With **Smooth Gradient**, the color shows the exact health. Without it, each estimate has one color: the one of the
gradient, or your own, which you pick next to the text in the Estimation Settings.

Choose the color gradient, outline, font, size and position. Estimates can scale with the grid, the token or the zoom.

### Single tokens

Assign keys under **Configure Controls**. They work on all selected tokens and have no default:

| Key | What it does |
|---|---|
| **Mark as Dead** | Shows the tokens as dead, whatever their hit points are. |
| **Don't Mark as Dead** | NPCs at 0 hit points keep their normal estimate. |
| **Hide Estimates from Players** | Only the GM still sees the estimates, with an asterisk (*). |

The last two are also in the token configuration, in the tab **Estimates**.

---

## What's different from Health Estimate

- **Better performance.** Estimates are calculated only when something changed, not on every step of a moving token.
  Zooming with "Scale Estimates to Zoom" no longer draws every text again.
- **Estimates disappear when they should**, for example when you hide one, and don't stay until the token is touched
  again.
- **Your display setting is yours.** Changing it no longer affects other users.
- **D&D 5e:** tables for creature types work, and temporary hit points count for characters and NPCs.
- **Editing estimates** no longer loses what you typed when you add, delete or move something.
- **Other systems:** fixes for A5E, AGE, Alien RPG, Daggerheart, Draw Steel, Rêve de Dragon, Simple Worldbuilding, Star
  Wars FFG, Warhammer Fantasy and more.
- Complete German translation.

The [changelog](CHANGELOG.md) has the full list.

---

## Installation

In Foundry's **Add-on Modules** tab, click **Install Module** and paste this manifest URL:

```
https://github.com/nschoenwald/niks-health-estimate/releases/latest/download/module.json
```

---

## For developers

Other modules can add or replace the support for a game system:

```js
Hooks.once("niks-health-estimate.registerProviders", (api) => {
  api.registerProvider("my-system", class extends api.EstimationProvider {
    fraction(token) {
      const { value, max } = token.actor.system.health;
      return value / max;
    }
  });
});
```

`fraction` returns the health between 0 and 1. Everything else is optional and described in
[Base.js](scripts/providers/templates/Base.js). After Foundry's `setup` hook, `game.modules.get("niks-health-estimate").api`
also has `getEstimation(token)` and `getLabel(token)`.

---

## Credits and license

MIT license, see [LICENSE](LICENSE). Health Estimate was created by Shylight and is maintained by
[mclemente](https://github.com/mclemente/healthEstimate), with many contributors and translators.

Included libraries: [chroma.js](https://github.com/gka/chroma.js) (BSD 3-Clause) and
[Grapick](https://github.com/artf/grapick) by Artur Arseniev (MIT, with a small change).

---

All modules by Nik, with what they do: **[nschoenwald.github.io](https://nschoenwald.github.io/)**
