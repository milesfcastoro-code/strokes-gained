# Strokes gained

A phone app for logging a round of golf and seeing where the strokes went, measured against the PGA Tour average. It's free, with nothing to install.

**Open it on your phone: https://strokefolio.com/**

Used it at the old address, milesfcastoro-code.github.io? That one still works, and your rounds are still there. Open it and tap "The app has moved" to see how to bring them over.

## First time

1. Put it on your home screen, and open it from there each time, so your rounds are kept in one place.
   - iPhone: open the link in Safari, tap Share, then Add to Home Screen.
   - Android: open the link in Chrome, tap the three dots, then Add to Home screen (or Install app).
2. A short walk-through opens the first time. It covers measuring your pace, finding your course, logging a shot and Simplified mode (fewer taps). You can skip it, and open it again from Settings, under How it works.
3. Strokes gained is measured against the PGA Tour average, so minus numbers are normal. Settings has other levels.
4. If something goes wrong, close the app and open it again. Your saved rounds are kept. If it comes back, take a screenshot and report it at [strokefolio.com/report](https://strokefolio.com/report), which goes to this page's Issues tab.

## What it does

- Logs every shot in a few taps: the lie, the distance, and you're done. The buttons are big enough for a glove in the sun.
- Works out strokes gained for every shot and hole, split into off the tee, approach, around the green and putting.
- Works with no signal. If the phone closes the app mid-hole, it reopens on the same spot.
- Asks about likely mistakes before a round is saved, like a missing penalty or a distance with a digit left out.
- Finds your course online and fills in every hole, the rating and the slope, then estimates your handicap.
- Keeps your rounds on your phone. There are no accounts, ads or tracking. Finding a course sends only what you search for, never where you are, and the page tells the browser to refuse contact with anywhere but its own address, the course search and Google Sheets.
- Shows every stat on a computer too, on the [stats website](https://strokefolio.com/stats/), below.
- Advanced: can back up every saved round to your own Google Sheet, through a small script you set up in the Sheet. Export does the same job by hand. A round saved with no signal goes later, and each version of a round is added exactly once, even when the signal drops mid-send.

## More on a computer

**Open it on your computer: https://strokefolio.com/** (or [strokefolio.com/stats](https://strokefolio.com/stats/) anywhere)

The same rounds in full: where the strokes go, every part of the game, trends, a weekly practice plan, a handicap estimate and some golf history. There's a made-up golfer to look around with first.

1. In the phone app, tap Export and send the file to your computer.
2. Open the website and drop the file in.
3. Next time, export again and drop the new file in. Only what's new is added, and nothing is replaced.

The file is read in your browser and kept only there. Nothing about your rounds is sent anywhere, and the page tells the browser to refuse if it ever tried. Some browsers clear a site's data if you don't visit for a while, so it can save a backup file with everything in it, and clear itself when you ask.

## How it's built

Plain JavaScript, HTML and CSS, with no frameworks and no server. All the scoring lives in one place, `engine/`, and on every hole the strokes gained must add up to the Tour's expected strokes from the tee minus the strokes taken. It's checked by automated tests that tap through the app in a real browser.

## Course data

From [OpenGolfAPI](https://opengolfapi.org) and © OpenStreetMap contributors, under the [ODbL](https://opendatacommons.org/licenses/odbl/).

## Authors

- **Miles C**: the idea, the rules it follows and the design direction
- **Claude**, Anthropic's AI: the code

The Tour baseline comes from Mark Broadie, "Assessing Golfer Performance on the PGA TOUR," *Interfaces* 42(2), 2012. The handicap levels are our own estimates, worked out from his "Assessing Golfer Performance Using Golfmetrics" (2008) and the USGA's course rating formulas. This project isn't connected with him, the USGA or the PGA Tour.
