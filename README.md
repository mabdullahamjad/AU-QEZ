# AU Q-EZ

<p align="center">
  <img src="icons/icon128.png" alt="AU Q-EZ logo" width="100%">
</p>

A student-made Chrome extension for Air University's QEC feedback forms. Choose a rating and a comment once, then fill a course, teacher or online learning evaluation.

## Install

1. Download the ZIP and extract it.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`.
4. Open the [AU QEC portal](https://portals.au.edu.pk/qec/) or refresh it if it's already open.

No build step or dependencies are required.

## Use

Choose a rating and comment in the popup. To check answers first, turn off **Submit after filling a single form** before clicking **Fill this form**. A blank comment defaults to “Good”.

| Action | What it does |
| --- | --- |
| Fill this form | Applies your choices to the open evaluation. Single-form submission is on by default. |
| This proforma only | Fills and submits pending subjects in the current evaluation. |
| All 3 proformas | Fills and submits the available course, teacher and online learning evaluations. Start from the Proformas menu. |

Both batch actions **submit automatically**, even when single-form submission is off. Use **Stop** on the page or **Stop batch** in the popup to cancel pending actions. Previous submissions cannot be undone. Check the portal's remaining count to confirm acceptance.

Automatic filling on page load is off by default. If enabled, it runs once per evaluation URL in a tab. Ratings apply to every matching question. Random modes vary the answers by question. Review your choices so they reflect your experience.

## Scope and privacy

The extension runs on HTTPS QEC pages under `au.edu.pk`. It expects four ratings in A–D order, sometimes preceded by an unanswered option. If the page looks different, use manual review.

Rating, comment and toggle settings use Chrome's sync storage and may sync across your devices. Batch progress is kept in the tab's session storage. The extension has no analytics or external backend.

AU Q-EZ is an independent student project and is unaffiliated with Air University. [MIT license](LICENSE).
