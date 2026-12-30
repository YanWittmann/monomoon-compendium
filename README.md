<a href="https://yanwittmann.github.io/monomoon-compendium"><img alt="MONOMOON Compendium banner" src="src/web/public/banner.png"/></a>

> Live on [https://yanwittmann.github.io/monomoon-compendium](https://yanwittmann.github.io/monomoon-compendium)

While playing [MONOMOON](https://www.gentlegiantgames.com/) for the first time, I thought about how awesome it would be to see all the map screens in a single png file.
So, after completing all endings myself, I went on to capture screenshots of every screen.
However, it was a lot of effort capturing all screens and removing the player character, and the particles / fog being different on every screen looked weird.
After finding various (clearly ai-assisted) interactive maps out there, I kinda gave up, because I didn't see any benefit in me adding another map on top.

But then I found out that MONOMOON is in fact a Godot game.
I have plenty of experience with Godot games, and so it wasn't hard to figure out how to inject my own code into the game.
This way, I could easily hide nodes responsible for showing the player, various effects, and even stop time from progressing to e.g. get the water wheel consistent on all four screens it covers.

I got what I wanted, a huge 30MB PNG with all screens.
Thinking further, I could now capture different world states easily and extract pixels that differ from the base, like toggling on or off all blocks, activating the repel stones, having the blue or crimson elements visible, and so on.
This got me back on track for creating the browser-based "interactive" map of the game, and so I did that too using leaflet.

Because I was already capturing so much data, I also captured all book pages with the blue/crimson too, and solved/unsolved states.

You can also download the full map PNGs here:

|            | Solved                                                                                       | Unsolved                                                                                       |
|------------|----------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|
| Everything | [Download](https://yanwittmann.github.io/monomoon-compendium/maps/stitched/solved_full.png)  | [Download](https://yanwittmann.github.io/monomoon-compendium/maps/stitched/unsolved_full.png)  |
| Empty      | [Download](https://yanwittmann.github.io/monomoon-compendium/maps/stitched/solved_empty.png) | [Download](https://yanwittmann.github.io/monomoon-compendium/maps/stitched/unsolved_empty.png) |

## Disclaimer

This is an unofficial, non-commercial fan project and is not affiliated with or endorsed by Gentle Giant Games.
MONOMOON and all of its art, characters and assets are property of [Gentle Giant Games](https://www.gentlegiantgames.com/).
The map and book images were captured from the game for this project ([Gentle Giant Content Policy](https://www.gentlegiantgames.com/content-policy)).
If you are from Gentle Giant and want anything changed or removed, please open an issue or contact me.

---

Can you get the repel stone on the main menu to activate?
