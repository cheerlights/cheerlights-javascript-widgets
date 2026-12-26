# CheerLights JavaScript Widgets
CheerLights JavaScript Widgets are a collection of embeddable widgets that display the current CheerLights color on web pages. They leverage the CheerLights JavaScript library to fetch the current color and display it. You can find the CheerLights JavaScript library on [GitHub](https://github.com/cheerlights/cheerlights-javascript).

## Solid Color Background
This widget displays the background color set to the latest CheerLights color.

> [Solid Color Background CheerLights Widget](https://widgets.cheerlights.com/color.html)

## CheerLights Logo
This widget displays the CheerLights logo with a background color that changes to the current CheerLights color.

> [CheerLights Logo CheerLights Widget](https://widgets.cheerlights.com/logo.html)

## FearLights Logo
This widget displays the FearLights logo with a background color that changes to the current CheerLights color. This is a Halloween-themed widget.

> [FearLights Logo CheerLights Widget](https://widgets.cheerlights.com/fearlights.html)

## Snow
This widget displays falling snowflakes using the CheerLights JavaScript library.

> [Snow CheerLights Widget](https://widgets.cheerlights.com/snow.html)

## Lanterns
This widget displays lanterns using the CheerLights JavaScript library.

> [Lanterns CheerLights Widget](https://widgets.cheerlights.com/lanterns.html)

## Leaves
This widget displays falling leaves using the CheerLights JavaScript library.

> [Leaves CheerLights Widget](https://widgets.cheerlights.com/leaves.html)

## Aurora
This widget displays a dynamic aurora inspired by the current CheerLights color.

> [Aurora CheerLights Widget](https://widgets.cheerlights.com/aurora.html)

## Particle
This widget displays a particle effect inspired by the current CheerLights color. Move your mouse over the widget to interact with it.

> [Particle CheerLights Widget](https://widgets.cheerlights.com/particle.html)

## Digital Clock
This widget displays a 7-segment digital clock with a background color that changes to the current CheerLights color.

> [Digital Clock CheerLights Widget](https://widgets.cheerlights.com/clock.html)

## Pixel String
This widget draws a string of lights in LED dots with the [CheerLights Pixel font](https://cheerlights.github.io/pixel-font/), lit in the current CheerLights color. The bulbs twinkle, and a new color runs down the string bulb by bulb. Add `?history` to light each bulb in one of the recent colors, newest first; a new color slides the string along.

> [Pixel String CheerLights Widget](https://widgets.cheerlights.com/pixel-string.html), and with the recent colors: [pixel-string.html?history](https://widgets.cheerlights.com/pixel-string.html?history)

## Pixel Marquee
This widget is an LED sign that scrolls "CheerLights is Red" in the CheerLights Pixel font, lit in the current color. Set your own words with `?text=`, where `{color}` becomes the color's name, for example `?text=Merry%20Christmas%20in%20{color}`.

> [Pixel Marquee CheerLights Widget](https://widgets.cheerlights.com/marquee.html)

## Fireflies
This widget shows fireflies at dusk, each glowing in the current CheerLights color on its own slow rhythm.

> [Fireflies CheerLights Widget](https://widgets.cheerlights.com/fireflies.html)

## Holiday Village
This widget draws a snowy village at night in flat shapes.
Snow falls and a train crosses the hills.
Every light in town shows the current CheerLights color.
A new color arrives at the radio tower on the hill.
It then starts at the tree in the square and runs outward, house by house.
With `?history`, the tree shows the current color and each house farther out shows the color before it.

The town is a CheerLights town.
The Radio Hut, a radio store, has televisions tuned to the color.
A cinema has a sign that names the color.
One building has windows that are an 8 by 8 pixel display.
The town also has a lo-fi cafe, a bookshop, a makerspace, and a town hall with a clock that shows the visitor's own time.
The CheerLights bulb is the monument on the square.
The signs are set in the [CheerLights Pixel font](https://cheerlights.github.io/pixel-font/).
Each home has its own display: bulbs on the roof, icicle lights, a candle in each window, a symbol in LEDs on the gable, lights in the bushes, or colored light washing up the wall.
Each display runs one effect: steady, twinkle, breathe, sparkle, or a ripple along the string.

The town fills any frame.
A wide, short frame works as a page header (it fits a banner 96 px tall).
A wider frame shows more of the street.
The picture holds still when the system asks for reduced motion.
Options: `?history`, `?color=green` to hold one color, and `?zoom=1.3` to draw the town larger.

To put the village in a page without an iframe, give an element a height and mount it:

```html
<div id="town" style="height: 220px"></div>
<script src="https://widgets.cheerlights.com/assets/js/cheerlights-pixel.js"></script>
<script src="https://widgets.cheerlights.com/assets/js/cheerlights-village.js"></script>
<script>CheerLightsVillage.mount(document.getElementById('town'));</script>
```

> [Holiday Village CheerLights Widget](https://widgets.cheerlights.com/village.html), and with the recent colors: [village.html?history](https://widgets.cheerlights.com/village.html?history)

The Winter Village is the same town after the holidays: the square is a skating rink under strings of lights, the current color shines on the ice, and the skaters wear scarves in it.
Mount it with `{ season: 'winter' }`; it takes the same options.

> [Winter Village CheerLights Widget](https://widgets.cheerlights.com/village-winter.html)

The Pixel String, Pixel Marquee, Fireflies, Holiday Village, and Winter Village widgets get each new color the moment it changes from [CheerLights Live](https://github.com/cheerlights/cheerlights-live), and hold still when the system asks for reduced motion.

## Color Mixer
A color mixer for learning how light mixes. Drag the red, green, and blue sliders from 0 to 255, and the three lights add up to the color. The eleven CheerLights colors are presets, so tapping one shows its three numbers. Start on another CheerLights color with `?color=`, for example `?color=pink`. It fills its frame, from 380 px tall (480 px in a frame under 560 px wide), and the [Learn page](https://cheerlights.com/learn/) shows it.

> [CheerLights Color Mixer](https://widgets.cheerlights.com/mixer.html)

## LED Matrix
An 8 by 8 LED matrix, like the Waveshare ESP32-S3-Matrix running the [CheerLights firmware](https://github.com/cheerlights/cheerlights-firmware), with the firmware's own effects (Solid, Breathe, Sparkle, Ripple, Rainbow) and scrolling words in the CheerLights Pixel font. It starts on the current color, and LED numbers show the wiring order in rows or zigzag (serpentine). Options: `?effect=ripple`, `?color=green`, `?text=off` or `?text=<words>`, `?board` for the board alone, and `?cell=<px>` for the LED size. It fits a frame 420 px tall, 720 px on a phone, and the [Build page](https://cheerlights.com/build/) shows it.

> [CheerLights LED Matrix](https://widgets.cheerlights.com/matrix.html)

## Right Now
The CheerLights color right now: a bulb in the current color, its name and HEX value, how long ago it changed, and the colors before it, newest first. It changes the moment anyone sets a new color, from CheerLights Live. It fits a frame 260 px tall, 340 px on a phone, and the [Change the Color page](https://cheerlights.com/control/) shows it.

> [CheerLights Right Now](https://widgets.cheerlights.com/now.html)

## Embed CheerLights Widgets on a Home Assistant Dashboard

To embed CheerLights widgets on a Home Assistant dashboard, follow these steps:

1. **Open Home Assistant:**
   Open your Home Assistant instance in a web browser.

2. **Navigate to the Dashboard:**
   Go to the dashboard where you want to add the CheerLights widget.

3. **Edit the Dashboard:**
   Click on the three dots menu in the top right corner and select "Edit Dashboard".

4. **Add a New Card:**
   Click on the "Add Card" button to add a new card to your dashboard.

5. **Select the "Webpage" Card:**
   Scroll down and select the "Webpage" card option. This allows you to embed a webpage.

6. **Enter the Widget URL:**
   Enter the URL of the CheerLights widget you want to embed (e.g. https://widgets.cheerlights.com/snow.html).

7. **Save the Card:**
   Click on the "Save" button to save the new card to your dashboard.

![Home Assistant Dashboard](screenshots/home-assistant-snow.png)

## Embed CheerLights Widgets on a WordPress Site

To embed CheerLights widgets on a WordPress site, follow these steps:

1. Add a new block
2. Search for “Shortcode”
3. Copy iframe code and adjust the src, width, and height as needed

