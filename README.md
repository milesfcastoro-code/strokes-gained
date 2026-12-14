# Strokes gained

A phone app for logging a round of golf and seeing where the strokes went, measured against the PGA Tour average. It's free, with nothing to install.

**Open it: https://milesfcastoro-code.github.io/strokes-gained/**

On an iPhone, open that in Safari, tap Share, then Add to Home Screen.

## What it does

- Logs every shot in a few taps: the lie, the distance, and you're done. The buttons are big enough for a glove in the sun.
- Works out strokes gained for every shot and hole, split into off the tee, approach, around the green and putting.
- Works with no signal. If the phone closes the app mid-hole, it reopens on the same spot.
- Asks about likely mistakes before a round is saved, like a missing penalty or a distance with a digit left out.
- Finds your course online and fills in every hole, the rating and the slope, then estimates your handicap.
- Keeps your rounds on your phone. There are no accounts, ads or tracking. Finding a course sends only what you search for, never where you are.
- Can back up every saved round to your own Google Sheet, through a small script in the Sheet. A round saved with no signal goes later, and each version of a round is added exactly once, even when the signal drops mid-send.

## How it's built

Plain JavaScript, HTML and CSS, with no frameworks and no server. All the scoring lives in one place, `engine/`, and on every hole the strokes gained must add up to the Tour's expected strokes from the tee minus the strokes taken. It's checked by automated tests that tap through the app in a real browser.

## Course data

From [OpenGolfAPI](https://opengolfapi.org) and © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/).

## Authors

- **Miles C**: the idea, the rules it follows and the design direction
- **Claude**, Anthropic's AI: the code

The Tour baseline comes from Mark Broadie, "Assessing Golfer Performance on the PGA TOUR," *Interfaces* 42(2), 2012. This project isn't connected to the PGA Tour.
