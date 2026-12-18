# Night Monsoon: phone game

This folder is the whole game plus a small server that connects friends. One website does both jobs.

## Quick test on your phone (about 2 minutes, driving alone)

1. On your computer, open app.netlify.com/drop
2. Drag the `public` folder onto that page. You get an https link. No account is needed, but without one the link is deleted within an hour.
3. Open the link on your phone, press **Race**, hold the phone sideways and turn it like a steering wheel.

Racing with friends needs step 1 below, because it needs the small server.

## 1. Put it online (free to start)

1. Make an account on github.com. Create a new **private** repository and upload everything in this folder: `server.js`, `package.json`, `render.yaml` and the `public` folder.
2. Make an account on render.com with the same GitHub login.
3. Choose **New > Web Service**, pick your repository, and check these settings:
   - Language: Node
   - Build command: leave it as `npm install`
   - Start command: `npm start`
   - Instance type: Free
4. Press **Deploy**. After a few minutes you get a link such as `https://night-monsoon.onrender.com`.

On the free plan the server goes to sleep after 15 minutes without players. The first person to open it then waits about a minute.

## 2. Install it on a phone

- **Android:** open the link in Chrome, then menu > **Add to Home screen** > Install.
- **iPhone:** open the link in Safari, then Share > **Add to Home Screen**. The first time you press Race or Friends, allow motion access. Tilt steering needs it.

The link must start with `https://`. Phones block the tilt sensor on other pages.

## 3. Race with friends

1. Everyone opens the same link and presses **Friends**.
2. One player presses **Make a room** and sends the 5-letter code to the others.
3. The others type the code and press **Join**. Up to 8 can race.
4. The host picks the map, laps, time and weather, then presses **Start race**.

## 4. Google Play (later, if you want)

1. Open pwabuilder.com, paste your link, and choose the Android package. It gives you an app file.
2. Make a Google Play developer account (25 US dollars, paid once).
3. A new personal account must first run a closed test: at least 12 testers for 14 days in a row. After that you can ask to publish.

## Try it on your own computer first

Install Node 18 or newer, open a terminal in this folder, and run `node server.js`. Then open http://localhost:8080.
