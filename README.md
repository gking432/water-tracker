# Water Tracker

A mobile-first water intake tracker. Tap one button to log your bottle, watch your daily progress toward 1 gallon, and review history by day, week, and month.

## Features

- One-tap logging (default 24 oz per bottle)
- Daily goal: 1 gallon (128 oz) with progress bar
- Pace indicator — are you on track to finish by 9 PM?
- Weekly goal tracking (default 7 gallons)
- History: days, weeks, and months in Settings
- Data saved locally on your phone (localStorage)
- Add to iPhone Home Screen as a standalone app

## Deploy to GitHub Pages

1. Create a new GitHub repo (e.g. `water-tracker`)
2. Push this folder:

   ```bash
   git init
   git add .
   git commit -m "Initial water tracker app"
   git branch -M main
   git remote add origin https://github.com/gking432/water-tracker.git
   git push -u origin main
   ```

3. In the repo: **Settings → Pages → Source**: deploy from `main` branch, `/ (root)`
4. Your app will be live at `https://gking432.github.io/water-tracker/`

## Add to iPhone Home Screen

1. Open the GitHub Pages URL in **Safari**
2. Tap the **Share** button
3. Tap **Add to Home Screen**
4. Tap **Add**

## Settings

Tap the sun/gear icon (top right) to change:

- Bottle size (oz)
- Daily goal (oz)
- Target time for pace tracking
- Weekly goal (gallons)

Scroll down in Settings for **Days**, **Weeks**, and **Months** history.
