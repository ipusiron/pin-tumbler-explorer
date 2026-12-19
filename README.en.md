English · [日本語](README.md)

# Pin Tumbler Explorer - Simulate how a lock works and how it is opened

![GitHub Repo stars](https://img.shields.io/github/stars/ipusiron/pin-tumbler-explorer?style=social)
![GitHub forks](https://img.shields.io/github/forks/ipusiron/pin-tumbler-explorer?style=social)
![GitHub last commit](https://img.shields.io/github/last-commit/ipusiron/pin-tumbler-explorer)
![GitHub license](https://img.shields.io/github/license/ipusiron/pin-tumbler-explorer)
[![GitHub Pages](https://img.shields.io/badge/demo-GitHub%20Pages-blue?logo=github)](https://ipusiron.github.io/pin-tumbler-explorer/)

**Day133 - 200 Security Tools with Generative AI**

Pin Tumbler Explorer is a simulator with moving diagrams of how a pin tumbler lock works and how it is opened by picking, a pick gun, and bumping. This kind of lock is widely used on house doors and elsewhere.
Move the key and the pick (a thin rod that pushes the pins up) in the diagrams yourself to see why the lock opens with the right key and why it can open with no key.
Switch to a pick gun (a tool whose needle strikes the pins when you pull the trigger) to strike all five pins at once, to an electric pick gun (a tool whose needle keeps shaking while it is switched on and repeats the strike by itself) to make the driver pins jump, or to a bump key (a key with every cut at the lowest height) to strike.
With the pick, one driver pin can be replaced by an anti-picking pin with a narrow waist (a spool pin or a mushroom pin), to see the false set, where the plug turns a tiny bit, and the counter-rotation, where the plug is pushed back.
You can also compare a key that differs at just one cut, read twenty-seven illustrated cards, and answer twenty-two questions.

## 🌐 Demo

👉 **[https://ipusiron.github.io/pin-tumbler-explorer/](https://ipusiron.github.io/pin-tumbler-explorer/)**

Try it directly in your browser.
For local use, open [index.html](index.html) from this folder in your browser.

## 📸 Screenshots

![The "Open with a key" tab with key B all the way in and all five pins lined up](assets/en/screenshot1.png)

*The "Open with a key" tab: with key B all the way in, the break between the driver pin and the key pin lines up with the shear line on all five pins.*

![The "Open with tools" tab after a Strong shot of the pick gun, with all five driver pins staying up](assets/en/screenshot2.png)

*The "Open with tools" tab: with tension applied, a Strong shot of the pick gun carries all five driver pins past the shear line at once, and they stay up.*

## ✨ Features

| Tab | What you can do and learn |
|---|---|
| Open with a key | Insert keys A, B, and C and watch the pins rise and fall along the cuts. When all five pins are lined up, turn the plug with a button. Change the cut heights to make your own key |
| Open with tools | Apply tension (a turning force) and push the pins up one at a time with a pick. A top view shows why just one pin gets pinched first. Choose Pick gun under Tool to strike all five pins at once and compare the strengths Weak, Normal, and Strong. Choose Electric to watch a shaking needle strike the key pins again and again, throwing the driver pins up, until all five pass the shear line together and stay up. Choose Bump key to strike the head of a bump key whose shoulder and tip are filed down a little, with a thin rubber ring on its shoulder, and open the lock by turning the key lightly (the minimal-movement method). Card 13 in Learn explains the tools of the bump key, card 14 the two ways to strike, cards 15 and 16 the principle and the method, and card 17 the other method of pulling the key back one pin. With the pick, choose Spool or Mushroom under Pin, and driver pin 2 becomes an anti-picking pin, so you can see the false set and the counter-rotation. Cards 18 to 21 in Learn explain the shapes of the pins, the false set, the counter-rotation, and how a spool pin and a mushroom pin differ, and card 22 how they relate to the tools that strike the pins |
| Compare keys | Change just one cut and compare the key with the matching key side by side. Try the changed key in the "Open with a key" tab |
| Learn | Twenty-seven illustrated cards (five on how the lock opens, seventeen on opening with tools, five on words for the shape of a key). A list of words to check comes before the cards on the shape of a key |
| Quiz | Twenty-two questions with three choices each (four on the names of the parts, four on how the lock opens, eleven on opening with tools, three on words for the shape of a key). A wrong answer does not show the answer; it links to the card to read |

- Controls inside the diagrams: drag the key left and right, drag the pick in any direction, select the numbered circles 1 to 5, press the pick gun (its trigger), drag the electric pick gun in any direction and press its red knob (the switch), and drag the bump key left and right and press the head of the key or the bump hammer (strike)
- Few buttons: the "Open with a key" tab has two, Insert key / Pull key out and Turn the plug / Turn back. While something is moving, the button you pressed becomes Stop
- Status text: right under the diagram, it says what just happened and what to do next, with the reason added in an “Aha” note of one or two sentences
- Folded sections: a key position slider, speed (slow, normal, fast), cut editing, pick height, turning direction and hole offsets, and the speed of the pick gun, the electric pick gun, and the bump key, the colors and marks in the diagrams of "Open with a key," "Open with tools," and "Compare keys" (“Legend (colors and marks)”), and how to operate each tool and what this model simplifies (“How to operate, and what this model simplifies”)
- Tabs on a narrow screen: below 360px wide, the tabs show short names, Key, Tools, Compare, Learn, and Quiz. Screen readers still read the full names
- Japanese and English, light and dark modes
- Keyboard operation, with support for the operating system's reduced-motion setting

## 📖 How to use

### Insert and turn the matching key

1. Go to the "Open with a key" tab. Key B is selected at first.
2. Drag the key in the diagram to the right, or press Insert key.
3. The key stops when it is all the way in, and the status text reads “Lined-up pins: 5/5.”
4. Press Turn the plug. The plug, the key, and the key pins turn 35 degrees, and the status reads “Unlocked.”
5. Press Turn back, then press Pull key out or drag the key to the left.

The plug does not turn by itself when the key is all the way in.
The key moves only left and right, and it stays where you stop dragging.
The key cannot come out while the plug is turned, so turn the plug back first.
On a wide screen, the side view and the front view sit next to each other.
On a narrow screen, switch between them with Side | Front at the upper right of the diagram.
Pressing Turn the plug switches to the front view, and the side view returns once the plug is back.
Select a numbered circle in the diagram to switch to a view of that pin from the front.
When you press Turn the plug, the view shows the pin you chose last (pin 3 at first).
Open “Key position and speed” for a key position slider, the speed setting, and Start over.

### Compare a key that does not fit

Key A is too low at cut 3, and key C is too high at cut 3.
With either key all the way in, the plug cannot turn: the driver pin stays across the shear line with key A, and the key pin is pushed across it with key C.
A red-brown × marks the pin that stops the plug.
The second line on each key button reads “Not tried yet” before you try that key.
Once the key is all the way in, it changes to the result: “Fits,” “Low at pin 3,” or “High at pin 3.”

Open “Make your own key” to change the heights of cuts 1 to 5 with the numbers 1 to 5.
The shape of the key now appears above the numbers.
Changing a number moves the key back outside the lock.

In the Compare keys tab, choose a number and press Lower the cut or Raise the cut, then compare the key with the matching key side by side.
Only one cut can be changed at a time, and choosing another number puts the earlier change back.
Press Try this key in the lock to try the changed key in the "Open with a key" tab.
The status text in the "Open with a key" tab says which cut was changed and by how many steps.

### Open the lock with a pick and tension

1. Go to the "Open with tools" tab. No tension (turning force) is applied at first.
2. Select a numbered circle in the diagram. The tip of the pick goes under that pin.
3. Drag the pick up to push the pin up, then let go. The pick and the pin drop.
4. Turn on the Apply tension switch above the diagram to apply tension (a turning force). A purple tension wrench appears in the diagram.
5. Push the pinched pin up until the break between the driver pin and the key pin reaches the shear line, then let go. The driver pin turns green and stays up, and another pin gets pinched.
6. When all five driver pins stay up, press Turn the plug.

With the initial settings, the pins are pinched in the order 3, 5, 2, 1, 4.
At first, the tool does not show which pin is pinched. Turn on the Hint switch at the right end of the row above the diagram, and the pin pinched right now gets a red-brown arrow and marks, and the status text names it. With no tension, no pin is pinched, so it marks none. Turning it off does not change the pins or the plug.
Once the break reaches the shear line, the pick rests at that height even if your finger moves a little farther.
If you go well past that height, the key pin crosses the shear line and the status reads “Lifted too far.”
Switch the tension off and every pin drops back.
When Turn back brings the plug back to where it started, the tension goes off and all five driver pins drop.

Open “Why is only one pin pinched? (top view)” to see the hole offsets from above.
Change the turning direction or the hole offsets below that diagram, and the pins get pinched in a different order.
Open “Move it with a slider” for a pick height slider, Lower the pick, and Take the pick out and start over.
A pick raised with the slider stays up when you let go.
A slider moved with a finger or a mouse also rests at the height where the driver pin stays up.
Open “Legend (colors and marks)” below Turn the plug to see what the colors and marks in the diagram mean.
Open “How to operate, and what this model simplifies” at the bottom to read how to operate the tool you have chosen and what this model simplifies.
Both are closed at first.

### Push up an anti-picking pin with the pick

1. In the "Open with tools" tab, choose Pick under Tool, then choose Spool or Mushroom under Pin, above the diagram. Driver pin 2 becomes an anti-picking pin with a narrow waist.
2. Turn on the Apply tension switch, and push up the pins in the order they get pinched. With the initial settings, pin 2 is pinched after pins 3 and 5.
3. Push pin 2 up. The waist reaches the shear line before the break does. The plug turns a tiny bit (a false set), and driver pin 2 stays caught across the shear line. Pin 1 is pinched next.
4. Leave pins 1 and 4 up, and pin 2 is pinched again. Four driver pins are staying up, and the plug cannot turn. The front view shows the plug turned 6°.
5. Push pin 2 further up. The wide part below the waist reaches the shear line and pushes the plug back (counter-rotation). As the plug goes back, driver pins 1 and 4 drop.
6. When the break of pin 2 reaches the shear line, it stays up like a standard pin. Leave pins 1 and 4 up again, and Turn the plug opens the lock.

With the spool, the part below the waist is a step, so the plug goes back all at once when the step reaches the shear line.
With the mushroom, the part below the waist is a slope, so the plug goes back little by little as the pin is pushed up, and driver pins drop as it goes back.
In the side view, the edge of the plug reaching into the waist (triangle marks) shows where the pin is caught. In the top view, driver pin 2, cut at the height of the shear line, is drawn narrower where its waist is.
Pin can be chosen only with the pick. The pick gun, the electric pick gun, the bump key, and the "Open with a key" tab use a lock with standard pins.
Changing Pin takes the pick out and drops every driver pin that stayed up. The tension switch stays as it was.
Take the pick out and start over keeps the pin you chose.

### Open the lock with a pick gun and tension

1. In the "Open with tools" tab, choose Pick gun under Tool above the diagram. The pick in the diagram is replaced by the pick gun and a flat rod (the needle) under the key pins.
2. Turn on the Apply tension switch to its right.
3. Under Strength, choose Weak, Normal, or Strong, and press Pull the trigger. Pressing the body of the pick gun in the diagram (the grip and the trigger) does the same. The needle strikes all five key pins from below, and only the driver pins jump up.
4. If all five driver pins pass the shear line at the same moment, they turn green and stay up. Press Turn the plug to open the lock.

With Weak, driver pins 2 and 4 fall short of the shear line; with Normal, driver pin 2 does.
A driver pin that falls short stays across the plug and the housing, so the plug cannot turn, and the driver pins that did pass do not stay up either: all five drop back.
A red-brown × marks the numbers that fell short.
Pulling the trigger with no tension makes the driver pins jump, but the springs push them back down.
You can pull the trigger as many times as you like.
Switching the tension off, changing the strength, switching to another tool, or Start over drops every driver pin that stayed up.
Open “Speed and start over” for the speed setting and Start over.
Slow makes it easier to see the driver pins pause for a moment at the top of the jump.

### Open the lock with an electric pick gun and tension

1. In the "Open with tools" tab, choose Electric (Electric pick gun on a wide screen) under Tool above the diagram. The pick in the diagram is replaced by an electric pick gun lying on its side and its needle.
2. Drag the electric pick gun in the diagram to the right, or press Put the needle in, to put its tip in the lock.
3. Turn on the Apply tension switch to its right.
4. Press Switch on, or the red knob in the diagram. Each shake of the needle throws the driver pins up, and when all five pass the shear line together, they stay up.
5. Drag the electric pick gun up and down to change the height of the needle. When all five driver pins stay up, press Turn the plug.

Press Switch off to stop the needle, and Take the needle out to take its tip out of the lock.
With the initial settings, at needle height 0 driver pin 2 falls short of the shear line, so the five never pass together and none stays up. At a needle height of 0.5 or more, all five stay up together.
Above a needle height of 2, key pin 3 crosses the shear line and the status reads “Lifted too far.”
While its tip is outside the lock, a shaking needle will not go in.
Once the tip is in even a little, it can move in, out, up, and down while it shakes.
Usually the tip goes in first and then the gun is switched on.
Shaking with no tension makes the driver pins jump, but they do not stay up.
Switching it off or taking the needle out leaves the driver pins that stayed up where they are.
Switching the tension off, changing the tool, or Start over drops them.
The speed in “Speed and start over” changes the time between shakes.
With the operating system's reduced-motion setting enabled, the diagram does not shake; short lines by the needle show that it is shaking.

### Open the lock with a bump key

1. In the "Open with tools" tab, choose Bump (Bump key on a wide screen) under Tool above the diagram. The diagram shows a bump key, a thin rubber ring on its shoulder, and a bump hammer. The bump key has the same head as the key in "Open with a key," and every cut is at the deepest depth (every cut height is the lowest). Between neighbouring cuts a pointed part, the peak, is left, with a slope on each side, the ramp. The shoulder and the tip are also filed down a little.
2. Drag the key in the diagram to the right, or press Insert key. The key goes all the way in, and the springs push it back a little. The rubber ring sits between the shoulder and the face of the lock, and every key pin rests a little way up the ramp of its own cut.
3. Turn on the Turn the key lightly switch to its right. With a bump key, the key itself applies the turning force, instead of a tension wrench.
4. Under Strength, choose Weak, Normal, or Strong, and press Strike. Pressing the head of the key or the bump hammer in the diagram does the same. The ring is squeezed a little and the key moves in a little; the ramps strike all five key pins at once, and only the driver pins jump up. Afterward, the ring pushes the key back to where it was, so it can be struck again.
5. If all five driver pins pass the shear line at the same moment, they stay up. Press Turn the plug to open the lock.

The driver pins that fall short are the same as with the pick gun: pins 2 and 4 with Weak, and pin 2 with Normal.
Striking without turning the key makes the driver pins jump, but the springs push them back down.
Striking a key that is not in the lock does nothing.
Pulling the key out also takes away the turning force, so the driver pins that stayed up drop back.
Changing the strength, switching off Turn the key lightly, switching to another tool, or Start over drops them too.
A bump key can also be used another way: with an unfiled shoulder, pushed all the way in, pulled back one pin, and then struck. This model lets you move only the minimal-movement method; card 17 in Learn explains the method of pulling back one pin.

#### Compare the filing and the ring

Under Key, switch between three keys to compare them. Switching takes the key out of the lock.

| Key | Put in | Struck | Driver pins staying up (turning force on, Strong) |
|---|---|---|---|
| Filed key (default) | Goes all the way in; the key pins rest on the ramps | Moves in a little; the key pins climb the ramps | 5 |
| Thick ring | The thick ring stops it before it is in as far as a normal key; the key pins stay on the bottoms of the cuts | Moves in only as far as the ring squeezes; the key pins do not leave the bottoms | 0 |
| Unfiled tip | The tip hits the back of the plug, where a normal key stops | Cannot move in, because the tip is against the back | 0 |

How the keys with a thick ring and with an unfiled tip move is worked out from the shape of this model, following what the sources say: choose a ring that squeezes by less than 1 mm, and file both the shoulder and the tip.

### Display and keyboard controls

Use EN (JA on the English screen) at the upper right to switch languages, and the moon or sun icon to switch between light and dark.
Press ? to open the help.
Press × or the dimmed page around the help to close it.
Tab moves to the next control, and Enter or Space presses a button.
Space toggles the tension switch and the Hint switch, and arrow keys move a slider.

| Target | Keys |
|---|---|
| Row of tabs | Left and Right move to the next tab; Home and End move to the first and last tab |
| Key in the diagram | Left and Right move it 5% at a time; Home and End move it to either end |
| Numbered circles in the "Open with a key" tab | Enter or Space shows that pin from the front |
| Numbered circles in the "Open with tools" tab | Enter or Space puts the tip of the pick under that pin; Up and Down raise and lower the pick |
| The Tool, Pin, Key, and Strength rows | Left and Right move to the next choice |
| Electric pick gun in the diagram | Left and Right move it in and out; Up and Down change the needle height; Enter or Space works the switch |
| Bump key in the diagram | Left and Right move it out and in; Enter or Space strikes it |
| Hint switch (with the pick only) | Space turns it on and off. It is off at first |
| Help | Esc closes it |

A pick raised with the arrow keys keeps its height until you move it again.

## 🎯 Use cases

Ways of using this tool in particular

To think about how a lock defends itself, you need to know how it can be defeated.
In Japan, the [Act on Prohibition of Possession of Special Unlocking Tools](https://laws.e-gov.go.jp/law/415AC0000000065/) forbids carrying lock picks and similar tools without a legitimate reason, so few people can try them on a real lock.
This tool lets you see, on a fictional lock in your browser, how a pick, a pick gun, an electric pick gun and a bump key are used, how each one moves the pins, and why the lock opens.

- Show a system that needs every condition: a teacher compares keys A and B, using 4/5 versus 5/5 to explain that one pin out of line stops the whole thing. This can illustrate an AND condition in authentication, but it does not rate a lock's resistance to attack.
- Practice changing one thing at a time: a student of experiments or test design raises and lowers only cut 3 in Compare keys, then observes whether the driver pin or the key pin stops the plug. The example makes the purpose of leaving the other four cuts unchanged visible.
- Distinguish measurement references: a student of making or technical drawing compares cards 25 and 26 to separate the cut height measured from the back from the cut depth measured from the original top edge. Values 1–5 are teaching values, not machining dimensions.
- Separate a supported pin from one that stayed up: an author preparing a mechanism explanation lowers the pick with tension off and on, comparing both pins dropping back against only the driver pin staying up. This does not calculate real friction or force.
- Predict an order under changed conditions: a puzzle or lesson designer predicts the next pinched pin for the four combinations of hole offset patterns A and B and turning direction, then checks the diagram. The order comes from the hole offsets defined for this model; it does not predict the order in a real lock.

The tool can also show the inside of a lock to a study group, help explain a familiar household mechanism, or accompany a book's terminology with moving diagrams.

## 🔬 Teaching model and limits

This is a fictional lock with five pairs of pins.
Values have no units and do not correspond to a particular product's dimensions, cut codes, or manufacturing tolerances.
The display stops when the plug has turned; it does not show a door, latch, or bolt moving.

### Cut height and when the plug turns

The shear line is the boundary between the plug and the housing, and it exists even with no key.
Adding a key pin's length to the height its tip rests at gives the height of the break between the driver pin and the key pin.
The model uses a shear-line height of `10` and key-pin lengths of `[7, 5, 8, 6, 7]`, in order from pin 1.
With the matching key, the cut height plus the key-pin length is 10 at all five positions.

| Key | Cut heights (cut 1 to 5) | Break heights with the key all the way in | Lined-up pins | Part that stops the plug |
|---|---|---|---|---|
| Key A | `[3, 5, 1, 4, 3]` | `[10, 10, 9, 10, 10]` | 4/5 | Driver pin 3 |
| Key B | `[3, 5, 2, 4, 3]` | `[10, 10, 10, 10, 10]` | 5/5 | None |
| Key C | `[3, 5, 3, 4, 3]` | `[10, 10, 11, 10, 10]` | 4/5 | Key pin 3 |

Cut heights 1–5 are teaching values.
They are neither physical measurements from the key's back nor commercial cut codes.
On the same blade, cutting deeper leaves a lower cut and lifts the key pin less.
While the key is going in, the model finds the height where each key-pin tip meets the outline of the key moved sideways.
It does not stretch or shrink pins, and it does not analyze contact across real surfaces.

The key in this model has 5×5×5×5×5 = 3,125 possible shapes.
That is how this model counts them; it is not a figure for how secure a real lock is.

In the "Open with a key" tab, Turn the plug can be pressed only when the key is all the way in and all five pins are lined up.
This is a teaching rule for a clear interaction, not a claim about how a partly inserted key behaves in every real lock.
The displayed rotation is limited to 35 degrees.
The front view shows the current angle; the side view shows the pin positions before the plug turned.

### Tension and driver pins that stay up

Tension is a force that tries to turn the plug.
The tool that applies it is called a tension wrench.
The model treats tension only as on or off, and it selects the one pin that touches the edge of its hole first from the offsets of the hole centers.
The screen calls this the “pinched” pin (in lock picking, this is called binding).
The top view replaces a tiny rotation of the cylinder with a movement on a flat plane.
The hole offsets and the order in which pins get pinched are defined for teaching, not measured from a real lock.

When the break of the pinched pin reaches the shear line, its driver pin stays up (in lock picking, this is called setting).
Lowering the pick then lets only the key pin drop, leaving a gap below the driver pin.
The model does not calculate falling time, gravitational acceleration, friction, or force magnitude.

Lifting a pinched pin, or a pin whose driver pin already stayed up, too far leaves its key pin across the shear line.
This is a rule of the simplified model.
Lowering the pick does not clear that state; switching the tension off does.
A pin that is not pinched drops back when the pick is lowered, even after being lifted too far.
Changing the tension, the turning direction, or the hole offsets drops every driver pin that stayed up and lowers the pick.
Pins with more than one break and the detailed shape inside the keyhole are not reproduced.
Anti-picking pins are covered only as described in the next section.

### Anti-picking pins and the pick

Choose Spool or Mushroom under Pin, and only driver pin 2 takes that shape.
It is `6` long like the other driver pins, and measured from its bottom it has this shape.

| Shape | Wide part below | Slope | Waist (half the width) | Wide part above |
|---|---|---|---|---|
| Spool | `0` to `1.5` | None | `1.5` to `3.5` | `3.5` to `6` |
| Mushroom | `0` to `0.5` | `0.5` to `1.5` | `1.5` to `3.5` | `3.5` to `6` |

Pin 2 must rise `5` to pass the shear line, so before the pick goes in, the wide part above is at the shear line.
Pushed up, the wide part above, the waist, the wide part below, and then the break reach the shear line in that order.

- When the waist reaches the shear line while pin 2 is pinched, pin 2 gets caught (a false set). The plug can then turn up to `0.8` further than where a standard driver pin would stop it (with the room between a hole and a driver pin taken as `1`). It turns only until the next pin to be pinched stops it.
- The front view draws the plug turned by 6° when it has turned the full `0.8`.
- A caught driver pin stays where its waist is at the shear line even when the pick is lowered, with its wide part above resting on the edge of the plug.
- When the wide part below the waist (the slope on the mushroom) reaches the shear line, it pushes the plug back by as much as its width (counter-rotation). The model takes the turning force to be small enough for the plug to go back. Driver pins that cannot stay up where the plug has gone back drop.
- When the break of pin 2 reaches the shear line, pin 2 stays up. It gets there at the top pick height, `5`, so pin 2 is never lifted too far.

| Step (initial settings, spool) | Driver pins staying up | Pin pinched |
|---|---|---|
| Leave pins 3 and 5 up | 3, 5 | 2 |
| The waist of pin 2 reaches the shear line (false set) | 3, 5 | 1 |
| Leave pins 1 and 4 up | 3, 5, 1, 4 | 2 (the plug at 6°) |
| The wide part below the waist of pin 2 reaches the shear line (counter-rotation) | 3, 5 | 2 |
| The break of pin 2 reaches the shear line | 3, 5, 2 | 1 |

With the mushroom, the plug goes back little by little while the slope passes the shear line, so pin 4 drops first and then pin 1.
That the waist lets the plug turn, that pushing further turns the plug back, that the pin passes only if the plug goes back a little, and that other pins can drop when it does, come from the sources.
The `0.8` and the 6°, the place and width of the waist, and the different ways the spool and the mushroom turn the plug back are rules worked out from the shapes in this model, following the sources.
Real anti-picking pins come in many shapes, are used as driver pins or key pins, and are combined in many ways. Other shapes, such as serrated pins with many grooves, are not covered.
Card 22 in Learn explains how these pins relate to the pick gun, the electric pick gun, and the bump key, with the position of each source kept apart.

### Driver pins that jump with a pick gun

The needle of the pick gun strikes all five key pins from below at the same time.
In this model the key pins do not move, and all five driver pins jump by the same height.
With no key, the bottoms of the driver pins are at `[7, 5, 8, 6, 7]` from pin 1, so to pass the shear line at `10` they must rise by `[3, 5, 2, 4, 3]`.
These are the same values as the cut heights of the matching key.

| Strength | Jump height | Driver pins that fall short | Result with tension | Result without tension |
|---|---|---|---|---|
| Weak | `3` | 2 and 4 | All five drop back | All five drop back |
| Normal | `4` | 2 | All five drop back | All five drop back |
| Strong | `6` | None | All five stay up | All five drop back |

When only some pass with tension applied, the model treats a driver pin that falls short as stopping the plug from across the plug and the housing, so the driver pins that did pass do not stay up either.
Once all five have stayed up, pulling the trigger again changes nothing, because there is a gap between the driver pins and the key pins.
The jump heights, the short pause shown at the top, and the rule for whether a pin gets there are rules of this teaching model.
In a real lock, how far the pins jump depends on their sizes and on how hard they are struck, so they do not always move the same way.

### Driver pins that jump with an electric pick gun

The needle of the electric pick gun goes under all five key pins and lifts them together by the needle height `h` (0 to 5).
While it is switched on, each shake works like one pull of the trigger of the pick gun. Each shake throws the driver pins that have not stayed up `4.5` higher than the key pins (the shake always has the same size and cannot be changed).
A driver pin passes the shear line when `n − 4.5 ≤ h`, where `n` is the height it must rise. As with the pick gun, when the driver pins that have not stayed up all pass in one shake with tension applied, the plug turns a tiny bit and they all stay up. If even one falls short, it stays across the shear line and stops the plug, so none stays up. With no tension, they drop back. The order in which pins get pinched does not matter.
In a real lock, the pins may also line up one or a few at a time, but this is thought to be rare, so this model does not show it.
If `h` is more than `n` for any key pin, that key pin is across the shear line, the plug stops, and no driver pin stays up.
When that key pin belongs to a pinched pin or a pin that already stayed up, it stays caught until tension is switched off (the same rule as lifting too far with the pick).

| Needle height | Driver pins that stay up with the initial settings |
|---|---|
| From 0 to under 0.5 | None (pin 2 falls short, so the five never pass together) |
| From 0.5 to 2 | All five, in one shake |
| Over 2 | Key pin 3 crosses the shear line and everything stops |

The size of the shake, the driver pins staying up only when all five pass together, and the rule for whether a pin gets there are rules of this teaching model.
In a real lock, this depends on the pin sizes and on how the needle shakes, so the pins do not always move the same way.

### Driver pins that jump with a bump key

The cut heights of the bump key are `1` at all five positions, the lowest value in this model.
With the key pins at the bottoms of the cuts, the break heights are `[8, 6, 9, 7, 8]`, and none reaches the shear line at `10`.
Between neighbouring cuts, and behind the fifth cut, there is a peak of height `3` (five peaks).
As on the other keys, the flat bottom of each cut runs `4` to each side of its middle.
The scale of the model takes one pin pitch, `24`, as about 4 mm (`1` is about 0.17 mm).
The shoulder and the tip are filed down by `8` (about 1.3 mm), so the key goes in further than a normal key. The key is `144` long (the other keys are `132`). With the bump key, the lock is drawn a little longer for that reason.
Put in the lock, the springs push the key back so that it rests `4.5` past where a normal key is all the way in. The rubber ring between the shoulder and the face of the lock is then `3.5` thick (about 0.6 mm).
Every key pin then rests just past the flat bottom, a little way up the shoulder-side ramp of its own cut, at a height of about `1.13`.
A strike squeezes the ring by `3` (about 0.5 mm) and drives the key in by as much; all five key pins climb their ramps at the same moment (to about `1.88`), and only then do the driver pins jump. Afterward, the ring pushes the key back.
The filing and the thickness of the ring are larger than on a real key, so that they can be seen.
The jump heights and the rule for staying up are the same as for the pick gun, but each driver pin jumps from the top of its key pin at the moment of the strike (the key pin length plus about `1.88`). Because the key pins rest on the key, the driver pins reach the shear line more easily than with the pick gun.

| Strength | Jump height | Driver pins that fall short | Result with tension |
|---|---|---|---|
| Weak | `3` | 2 (`5+1.875+3=9.875`) | All five drop back |
| Normal | `4` | None | All five stay up |
| Strong | `6` | None | All five stay up |

Striking a key that is not in the lock does nothing.
Turning the key lightly is treated the same as tension (only on or off). While the key is out of the lock, there is nothing to turn, so there is no turning force and the switch cannot be used.
The two keys to compare have their shoulders filed by as much. With Thick ring, the ring where the key rests is `10` thick (about 1.7 mm), and the key stops `2` short of where a normal key is all the way in. Squeezed by `3`, it goes only `1` past that, and the key pins do not leave the flat bottoms of the cuts (`4` to each side of the middle).
With Unfiled tip, the tip keeps its length before filing, `152`, and hits the back of the plug where a normal key is all the way in. The key goes no further, and a strike cannot move it.
In both, the key pins are not pushed up, so the driver pins do not jump (`bumpStrike` returns `nopush`).
These are rules of this teaching model.
In a real lock, this depends on the shape of the key and on how hard it is struck, so the pins do not always move the same way.

## 🔒 Data handling and safeguards

Interaction and calculation run in the browser without an input-submission API, analytics, or external runtime libraries.
Opening the page loads static files from its host; reference links open through explicit user actions.

- Saved settings: only language, theme, and speed are stored in localStorage.
- Unsaved state: the key you made, the key position, the plug angle, the state of the pick and the driver pins, the lock chosen for the pick, the tool in use (pick, pick gun, electric pick gun, or bump key), the strength of the pick gun and the bump key, the position and switch of the electric pick gun, the position of the bump key, open or folded sections, and quiz answers start over on reload.
- Rendering: control values are validated, and changing descriptions use textContent. HTML strings come from fixed interface structure and validated values.
- Delivery: a meta CSP restricts scripts and styles to the same origin and prohibits connection requests. Referrer-Policy is no-referrer.
- External links: links opened in a new tab use noopener and noreferrer.

Page interactions remain available when browser storage is restricted.

## ❓ FAQ

### Why does the matching key not turn after insertion?

The key stops when it is all the way in so you can look at the lined-up pins.
Press Turn the plug.
When Turn the plug cannot be pressed, the reason appears under the button.
The status text names the pins that are not lined up and says which pin is across the shear line.

### Does a higher cut mean a deeper cut?

On the same blade, the relationship is the reverse.
The smaller the cut depth, the higher the cut that remains.
Card 25 shows the height from the back to the bottom of the cut; card 26 shows the depth from the original top edge to the bottom of the cut.
References measure depth from different places, so the word alone is not sufficient.

### Why does a pin remain up after the pick is lowered?

While tension is applied, a driver pin whose break reached the shear line stays up.
A key pin lifted too far across the shear line also remains, so tell “Driver pins staying up” from “Lifted too far” in the status text.
Switching the tension off drops both.
A pick raised with the slider does not drop, so lower it with Lower the pick.

### Can this calculate real key cuts or assess a lock's performance?

It does not model physical dimensions, manufacturers' cut systems, real friction, or strength, so it cannot perform those calculations.
It is a teaching aid for explaining the mechanism and comparing changed conditions.
It also has no facility for importing photographs or cut codes from real keys.

## 🧪 Tests

Use Node.js 22 or later. No dependency installation is required.

```sh
npm test
```

Tests cover how the key and pins touch and the baseline examples, the pinched pin and driver pins that stay up under tension, lifting too far, the false set and counter-rotation of anti-picking pins, each strength of the pick gun with and without tension, driver pins that jump and stay up with the shake of the electric pick gun, striking a bump key and its results, the controls and text on the screen, bilingual README examples, and publication files.
GitHub Actions runs the same tests.
Unit tests do not establish real-world physical accuracy or guarantee rendering in every browser.

For browser checks, exercise matching and non-matching keys, turning the plug, dragging, tabs, and help in both languages and themes.
In addition to opening `index.html` directly, you can serve it over local HTTP:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Open `http://127.0.0.1:8000/` in the browser.
With Python, Playwright, and Chromium already available, the included script can recapture four screenshots of the local app.
It does not automatically install packages or browsers.

```sh
python scripts/capture-screenshots.py --out assets
```

## 🔗 References

- [Yale: The Yale Pin-tumbler invention](https://www.yaledws.co.uk/uk/en/about-us/history-of-yale/the-yale-pin-tumbler-invention): basic operation of the plug, pin pairs, and springs.
- [Kwikset: How a Pin and Tumbler Lock Works (PDF)](https://s7d5.scene7.com/is/content/BDHHI/reykey%20instruction/pin-tumber-locks.pdf): diagrams comparing a correct key, no key, and an incorrect key.
- [LIST Council: The Professional Locksmith Dictionary](https://www.listcouncil.org/wp-content/uploads/2022/12/LIST-Dictionary-UPDATED_12-25-22.html): terms including root depth and bitting depth.
- [TOOOL: Wooden lock; Binding order demo](https://blackbag.toool.nl/?p=3402): a teaching model showing that differences between holes and pins decide the order in which pins get pinched.
- IPUSIRON, 『ハッカーの学校 鍵開けの教科書』, section 「鍵の部分名称」: Japanese explanations of key cuts, their height, and pitch.
- [LockWiki: Security pin](https://lockwiki.com/index.php/Security_pin): the shapes of spool, mushroom, and serrated pins, and how a waist or a groove catches at the shear line.
- [Matt Blaze: Notes on Picking Pin Tumbler Locks](https://www.mattblaze.org/papers/notes/picking/): a lock that seems picked but turns only a few degrees, and pushing the pin up while reducing torque so the plug can go back a little.
- [LockLab: Anti-picking design](https://locklab.com/locklab-university/anti-picking-design/): the plug turning slightly in a false set, and the name counter-rotation.
- [MIT Guide to Lock Picking, chapter 9](https://lysator.liu.se/mit-guide/chapter9.html): mushroom driver pins tending to bring the plug back to the locked position.
- [Wikipedia: Lock picking](https://en.wikipedia.org/wiki/Lock_picking): adjusting a security pin can reset other pins.
- [Wikipedia: Pin tumbler lock](https://en.wikipedia.org/wiki/Pin_tumbler_lock), [Wikipedia: Lock bumping](https://en.wikipedia.org/wiki/Lock_bumping), [LockWiki: Pick gun](https://lockwiki.com/index.php/Pick_gun), [Deviant Ollam (Black Hat Europe 2008 white paper, PDF)](https://blackhat.com/presentations/bh-europe-08/Deviant_Ollam/Whitepaper/bh-eu-08-deviant_ollam-WP.pdf), [Matt Blaze: Notes on Mul-T-Lock Locks](https://www.mattblaze.org/photos/misc/mul-t-lock/): how security pins relate to the methods that strike the pins, such as a pick gun or a bump key. The sources take different positions.

The diagrams and program were created for this tool.
They do not reproduce source illustrations or code, and the references do not imply that a manufacturer or source author has validated this model.

## 📁 Directory structure

```text
pin-tumbler-explorer/            # Project root
├── index.html                   # Page entry point and CSP
├── app.js                       # UI state, controls, and animation
├── core.js                      # Key-contact and tension calculations
├── diagrams.js                  # SVG lock diagrams, keys, and lesson diagrams
├── content.js                   # Bilingual lessons, questions, and help
├── style.css                    # Responsive layout and themes
├── favicon.svg                  # Browser icon
├── package.json                 # Node.js test commands
├── README.md                    # Japanese documentation
├── README.en.md                 # English documentation
├── LICENSE                      # MIT license
├── CLAUDE.md                    # Development invariants and checks
├── .gitignore                   # Git exclusions for generated files
├── .gitattributes               # Text line-ending rules
├── .nojekyll                    # Static GitHub Pages delivery
├── .github/                     # GitHub configuration
│   └── workflows/               # Automated verification workflows
│       └── test.yml             # GitHub Actions tests
├── tests/                       # Node.js built-in tests
│   ├── core.test.cjs            # Contact and baseline cases
│   ├── tension.test.cjs         # Pinched pins and driver pins that stay up
│   ├── pickgun.test.cjs         # Driver pins that jump with a pick gun
│   ├── electric.test.cjs        # Driver pins that stay up with the shake of an electric pick gun
│   ├── bump.test.cjs            # The shape of the bump key (cuts, peaks, the filed shoulder and tip) and the results of striking it
│   ├── security.test.cjs        # The shapes of anti-picking pins and pushing them up with the pick
│   ├── ui.test.cjs              # Controls, interactions, and text on the screen
│   └── publication.test.cjs     # README and publication checks
├── scripts/                     # Maintenance scripts
│   └── capture-screenshots.py   # Local screenshot capture
└── assets/                      # Japanese screenshots
    ├── screenshot1.png          # "Open with a key" tab
    ├── screenshot2.png          # "Open with tools" tab (pick gun)
    └── en/                      # English screenshots
        ├── screenshot1.png      # "Open with a key" tab
        └── screenshot2.png      # "Open with tools" tab (pick gun)
```

## 💻 Requirements

- A browser with JavaScript, SVG, Pointer Events, and dialog support
- A mouse, touch input, or keyboard
- Plain HTML, CSS, and JavaScript with no build step; normal use requires neither Node.js nor Python
- Node.js 22 or later for tests; Python, Playwright, and Chromium for screenshot capture

On a narrow screen, switch between the side view and the front view.
Printing from dark mode uses the light colors.
With an operating system contrast theme (forced colors), the selected tab and buttons and the switched-on switch are shown in system colors.
With the operating system's reduced-motion setting enabled, the tool skips the movement and shows the state after it.

## 📄 License

Released under the MIT license.
See [LICENSE](LICENSE) for details.
The app uses no external runtime libraries.
Development tools such as Playwright retain their own licenses.

## 🛠️ About this tool

This tool is part of the 200 Security Tools with Generative AI project.
The project uses AI assistance to create and publish a variety of security-related tools over 100 days.

For project details and other tools, visit:

🔗 [https://akademeia.info/?page_id=44607](https://akademeia.info/?page_id=44607)

You can mark your progress with this tool on [its card at Hacking Lab Online](https://hackinglab.online/?lang=en#day133).
