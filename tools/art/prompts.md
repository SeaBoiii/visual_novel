# The prompts behind the painted art

Every prompt starts with this line, and goes to `codex exec` as CLAUDE.md describes. Attach pictures with `-i`.

> $imagegen Make exactly one image with the built-in image generation tool, by editing the attached pictures, then stop. Don't write code, don't edit files, don't make variations.

## The cast

`sheets/cast.webp`. All five were painted in one picture, because five separate pictures never matched. It's the reference for everything else.

> A cast line-up for one visual novel: five adult women standing side by side in one picture, all drawn by the same artist, on the same day, with the same pens and the same paints. The attached pictures show who they are. They were drawn separately and don't match; make them match.
>
> Left to right:
> 1. Dasha: long wavy dark-brown hair, hazel-green eyes, freckles, olive hooded parka over a rust-red cable jumper, rucksack on one shoulder, teasing smile.
> 2. Kira: East Asian, long sleek deep wine-red hair with a side parting, white open-collared shirt, navy blazer, small gold hoops, arms loosely folded with a slim red pen, composed knowing gaze.
> 3. Xin Yi: Chinese Singaporean, long chestnut hair with a wispy fringe, beauty mark under one eye, silver hoops, burnt-orange fine-knit jumper, one hand lightly near her chin, playful half-smile.
> 4. Suhaila: Malay, ivory-white hijab covering all her hair, ears and neck, teal nurse's tunic with a silver fob watch and pens, hands folded, serene small smile.
> 5. Jannah: Malay, dusty-rose hijab covering all her hair, ears and neck, silver butterfly brooch, cornflower-blue blouse, honey-yellow apron with a cream star pocket, hands clasped, warm bright smile.
>
> What must be identical for all five:
> - Drawing: elegant modern webtoon and otome-game illustration. The same thin, clean, dark-brown linework of the same weight on every face, hand and garment. The same way of drawing eyes, lashes, noses and lips. The same two-step soft cel shading. The same amount of detail in every fabric, and the same crisp highlight shapes on hair and cloth.
> - Proportions: every head exactly the same size, the same head-to-shoulder ratio, eyes at nearly the same height, natural adult proportions. Kira is a touch taller, Jannah a touch shorter.
> - Light: one soft warm light from the upper left on everybody, the same gentle shadow colour (muted plum) on everybody, and the same thin, pale warm-white rim light down the right side of everybody. No coloured rim lights, no halos.
> - Colour: one shared, slightly muted, warm palette, so that no one is more saturated or brighter than the others.
> - Camera: straight on at eye height, heads upright or only slightly tilted, each seen from the head to the hips.
>
> Each woman keeps her own face, features, skin tone, clothes and character. They stand close but don't overlap each other's faces.
>
> Landscape 3:2. Plain, even, light warm-grey background. No text, no labels, no border. Tasteful, fully dressed, clearly adults in their thirties.

## One woman

`sheets/<id>.webp`. Attach the cast, and a crop of her from it. This one is Kira's. Dasha and Suhaila have a magenta background, the others green.

> The first picture is the approved cast of a visual novel, five fictional women drawn by one artist. The second is a close crop of one of them: the second woman from the left, East Asian, with the long deep wine-red hair, navy blazer and red pen.
>
> Draw her alone, exactly as she is in the cast picture, as if the others had stepped out of it: the same face, features, skin tone, expression, tilt of the head, hair or hijab, clothes, pose and hands. Keep the same thin dark-brown linework, the same soft two-step cel shading, the same muted warm palette, the same soft warm light from the upper left with muted plum shadows, and the same thin pale warm-white rim light down her right side. Don't add any other coloured light, extra gloss or extra contrast. Finish her hair and sleeves where the others stood in front of them.
>
> Portrait 2:3, one woman, centred. The top of her head is about a tenth of the way down the picture, her head (crown to chin) is about a quarter of the picture's height, and the bottom edge crops her at the hips. Background: one completely even pure flat chroma green (#00FF00), with no gradient, shadow, glow or particles, and none of that colour on her. No text, no border.

## Her expressions

`sheets/<id>-faces-1.webp` to `-3`. Six expressions are painted at once, so the face stays the same. Attach the grid that `faces.py grid` makes from her sheet. The first sheet:

> The attached picture is an expression sheet for a visual novel, still to be filled in: six identical copies of the head of Kira, a composed East Asian vice-president of engineering in her early forties, a fictional character, in a grid of three columns and two rows.
>
> Change only the facial expression in each copy, using the brows, eyelids, eyes, cheeks and mouth:
> - top left: calm and at rest: relaxed brows, eyes open and looking straight at us, mouth closed and level.
> - top middle: a warm closed-mouth smile that reaches the eyes: lower lids lifted, cheeks slightly raised, a soft blush.
> - top right: laughing out loud: eyes squeezed into happy curves, open smiling mouth showing the upper teeth, a blush.
> - bottom left: amused: a lopsided closed-mouth smirk, one eyebrow raised, eyes glinting.
> - bottom middle: guarded: eyes narrowed and looking off to one side, brows slightly drawn together, lips pressed closed.
> - bottom right: hurt and trying not to cry: inner ends of the brows pulled up, eyes glassy and lowered, corners of the mouth turned down, lips closed.
>
> Make each expression clear at a glance and different from the others, but natural and beautiful, never a caricature.
>
> Everything else stays exactly as it is in the attached picture, in every copy: the same woman and features, the same size, position and tilt of the head, the same outline of the face, the same hair or hijab, earrings, clothes and hands, the same linework, colours, skin tone, light and flat background. The six copies stay lined up on the same grid, with no lines or gaps between them. No text, no labels, no extra marks.
>
> Landscape 3:2, 1536 by 1024.

The second sheet:

> - top left: tired: heavy half-lowered eyelids, faint shadows under the eyes, relaxed flat mouth.
> - top middle: serious and direct: level firm brows, steady eyes looking straight at us, mouth closed and firm, no smile.
> - top right: surprised: brows raised high, eyes wide open, lips parted in a small round shape.
> - bottom left: lost in thought: eyes clearly looking away to our left and slightly down, mouth closed and still.
> - bottom middle: tender: gentle eyes half-lidded, inner brows lifted a little, a very small closed-mouth smile, a soft blush.
> - bottom right: exactly the calm resting face, but with both eyes gently and completely closed, lashes down, brows relaxed, mouth closed and level.

The third replaces the calm ones, which had come out looking cross. It also says "Nobody is angry, cross or sulking in any of them."

> - top left: at ease and present: relaxed brows, eyes open and looking straight at us, the mouth closed with the faintest hint of friendliness at the corners.
> - top middle: polite but closed off, and not at all angry: smooth forehead with no frown lines, brows level and relaxed, eyes glancing away to one side, lips lightly pressed together.
> - top right: sincere and attentive, telling the truth, and not at all angry: smooth forehead with no frown lines, brows level and soft, eyes open and steady on us, mouth closed and calm.
> - bottom left: wistful, remembering something: smooth forehead, eyes clearly looking away to our left and slightly down, mouth closed and soft.
> - bottom middle: tender and fond: gentle eyes looking at us, relaxed brows, a small, warm, closed-mouth smile, a soft blush.
> - bottom right: amused and playful: a warm lopsided closed-mouth smile, one eyebrow slightly raised, eyes bright.

`faces.py` then turns her sheet, her expressions and her outfits into the files the game loads. The order of the expressions matters.

## Another outfit

`sheets/<id>-<outfit>.webp`. Attach her sheet. This one is Suhaila at home.

> The attached picture is Suhaila, a Malay nurse, a fictional character from a visual novel. Give her another outfit: what she wears on a quiet evening off. A soft lilac hijab, draped in just the same shape and folds as the white one, covering all of her hair, ears and neck, and a relaxed plum-purple long-sleeved linen tunic. No watch, no pens, no pockets and no uniform.
>
> Change only the clothes. Everything else stays exactly as it is: the same woman, face, expression, skin tone, size, position and tilt of the head, outline and folds of the hijab around her face, pose, arms and hands, framing, thin dark-brown linework, soft two-step cel shading, muted warm palette, soft warm light from the upper left with muted plum shadows, and thin pale warm-white rim light on the right. Her head must stay on exactly the same pixels as in the attached picture. Draw the new fabric with the same amount of detail as the old. Tasteful, elegant and fully dressed.
>
> Portrait 2:3. Background: the same completely even pure flat magenta (#FF00FF), with no gradient, shadow, glow or particles, and none of that colour on her. No text, no border.

## A place

Attach `assets/art/places/pass.webp` and the cast. Put the description where the dots are.

> The first picture is a finished background from a visual novel. The second is the cast of the same visual novel. Paint another background for it: …
>
> The artist who made the attached pictures clearly made this one too: elegant modern webtoon background art, thin clean dark-brown linework on the near things that fades to none in the distance, soft two-step cel shading with airbrushed atmosphere, muted plum shadows, a gentle key light from the upper left with thin pale warm-white edges on the right-hand sides, and a slightly muted, rich palette. Beautiful, atmospheric and lived-in, with true, specific details.
>
> Composition: eye-level camera, in natural perspective, as if two adults could stand in the middle of the picture, about three metres from us, seen from the waist up. Keep the middle and lower-middle calm and uncluttered, a little softer than the sides. Put the interest at the left and right sides and in the distance. The horizon or the back wall sits behind head height.
>
> No people at all, not even far away. Take only the drawing style from the attached pictures, not their contents. No readable text, letters, numbers or logos anywhere. Landscape 3:2, filling the frame, no border.

| Place | Description |
|---|---|
| `terraces` | rice terraces outside Sapa, northern Vietnam, at first light in November. Curving green-gold terraces step down a wide valley, their edges catching the light, with low bands of mist between them. Two dark wooden Hmong stilt houses at the sides, a line of conifers, and the long ridge of Fansipan behind with a pale sun just clearing it. Colours: coral and apricot sky, plum mountains, sage and gold terraces. |
| `guesthouse` | the inside of a small wooden guesthouse in Sapa on a foggy morning. A wide wooden window with two panes and russet curtains tied back looks out on pale mountains and mist. Warm timber walls, a low table at one side with a dark iron teapot and two cups, a woven Hmong indigo textile on the wall, a small brass lamp glowing at the right. Colours: chestnut, terracotta and rust against a cool misty view. |
| `bedroom` | a young professional's small flat in Bedok, Singapore, late at night with the lights low. A large window with violet curtains shows neighbouring HDB tower blocks with scattered yellow windows and a full moon. The end of an unmade bed at the left, a slim desk at the right with a closed laptop, a phone lying on it, and a small warm lamp. Colours: deep indigo and violet, with one pool of amber light. |
| `office` | the war room of a technology company on a high floor in Singapore, after hours. Floor-to-ceiling windows with the lit city at night. A wall of four big monitors shows simple glowing line charts in teal and blue with no writing on them. A long dark table along the back with two laptops, a white mug and a red pen on a stack of paper. Colours: midnight navy with cool teal screen light. |
| `preschool` | a preschool classroom in Tampines, Singapore, on a sunny afternoon. A big window with soft light, trees and a distant HDB block outside. A papier-mache Saturn and other planets hang from the ceiling, children's paintings of suns, hearts and houses are pegged on the wall, and a low wooden cubby along the back wall holds many pairs of tiny shoes. Small chairs and paint pots at the sides. Colours: honey yellow, cream and soft coral. |
| `hawker` | a Singapore hawker centre in the evening, nearly empty. A row of small food stalls with glowing plain signboards showing only pictures of food, steam rising from a satay grill, hanging lamps and slow ceiling fans under a high roof, white columns. Round tables with fixed stools at the sides, one with a plate of satay and two iced milk teas. Colours: deep teal and bottle green with warm golden stall light. |
| `kitchen` | the small kitchen of a Singapore flat at night. A window over the counter shows lit HDB blocks. One pendant lamp gives a warm circle of light. Terracotta walls, cream tiles, wooden shelves with plates and jars. On the counter at the sides: two mugs, a bunch of keys, a little cactus in a pot and a leafy plant. Colours: terracotta, cream and warm amber, with a navy window. |
| `hospital` | the corridor of a children's ward in a Singapore hospital, late in the evening and quiet. Pale mint walls with a handrail, soft ceiling panels, double doors with round-cornered windows at the far end, a red bench along the right-hand wall, a trolley with folded blankets at the left, and a few paper stars and animals stuck on the wall. Colours: mint, seafoam and pale teal, with one warm lamp at the nurses' station. |
| `haram` | the wide marble outer courtyard of the Grand Mosque in Mecca on a still, clear night in March, painted with reverence. Polished white marble floor with soft reflections, a long arcade of tall pointed arches glowing from within, elegant minarets lit warm white against a deep starry blue sky. The courtyard is empty and peaceful. Colours: midnight blue, ivory marble and soft gold. Don't show the Kaaba. |
| `corridor` | the open corridor of an HDB block in Singapore at sunset. On the left, a parapet with the glowing sky and neighbouring blocks beyond it, and laundry on bamboo poles. On the right, the wall of the flats with a teal metal gate in front of a wooden door, slatted windows, a shoe rack, and potted plants. Colours: peach, coral and warm sand, with the teal gate. |
| `gala` | a hotel ballroom dressed for a children's hospital charity dinner. A stage at the back with deep crimson curtains and a large blank cream backdrop decorated only with painted paper stars and flowers, a wooden lectern on one side, strings of small warm lights and paper lanterns overhead. At the sides, round tables with white cloths, candles and pink orchids. Colours: burgundy, crimson, cream and gold. |
| `airport` | a departure hall at Changi Airport, Singapore, at dusk, nearly empty. A great wall of glass looks out on the runway, a parked white airliner, a control tower and distant lights. Rows of dark seats at the sides, tall indoor plants, a smooth floor reflecting the sky. Colours: violet and plum dusk fading to rose at the horizon. |
| `waterfront` | East Coast Park in Singapore at night. A quiet seaside path with an empty wooden bench, one tall lamp with a warm halo at the right, drooping casuarina branches at the left, and a dark calm sea where dozens of cargo ships wait at anchor with their lights on. A thin crescent moon. Colours: deep navy and ink blue, with amber lamplight on the water. |
| `busstop` | a roadside bus stop in Singapore at night in the rain. A shelter with a glowing white ceiling light, a red-edged roof and an orange bench along the back. Rain trees on both sides, blurred city lights and HDB blocks behind, and a wet road with long coloured reflections. Colours: deep teal and green with warm light under the roof. Wet surfaces and reflections are welcome, but don't draw falling rain streaks: the game adds them. |
| `seoul` | a hillside lane in Seoul on a December evening after the first snow. Traditional tiled hanok roofs with snow along their curved edges at the left and right, a few modern shopfronts with plain glowing lanterns and lightboxes without writing, and at the end of the lane the city's lit towers with Namsan and its tower on the hill. Colours: violet and indigo evening, white snow, touches of pink and amber light. Snow lies on things, but don't draw falling snowflakes: the game adds them. |
| `almaty` | a residential street in Almaty, Kazakhstan, on a bright winter day. Warm ochre and rose Soviet-era apartment blocks with snowy balconies on both sides, a bare apple tree with a few red apples and snow on its branches at the right, a small blue metal postbox without writing at the left, and the high white Tian Shan mountains filling the end of the street. Colours: pale turquoise sky, snow white, ochre and rose. Snow lies on things, but don't draw falling snowflakes: the game adds them. |

The pass itself was painted first, from the drawing that the game used to have. `gala` was painted by day by mistake and then turned to night.

## The same place at another time

Attach the finished painting of the place. Put the description where the dots are.

> The attached picture is a background from a visual novel. Paint the same place again at another time: …
>
> It's the same place from exactly the same camera: keep every object, its position, the layout, the perspective, and the drawing style with its thin dark-brown linework and soft cel shading. Change only the light, the sky, the colours [and the mist]. No people. No readable text, letters, numbers or logos. Landscape 3:2, filling the frame, no border.

| Place | From | Description |
|---|---|---|
| `terraces_clear` | `terraces` | a little later on a perfectly clear morning. The mist has gone, the sun is higher and the air is crisp. Golden light, a peach and pale-gold sky, the terraces vivid green and gold, and the whole mountain ridge sharp to the horizon. |
| `pass_clear` | `pass` | the fog has lifted. A clear late afternoon with a clean turquoise sky, the green mountains sharp all the way to the horizon, a deep valley below, and warm sunlight across the road. Only a few thin wisps of cloud are left far below. |
| `bedroom_dawn` | `bedroom` | early morning. The sky outside is peach and rose, the blocks opposite catch the first sun, soft warm daylight falls across the bed and the floor, and the lamp is off. The room is mauve and apricot. |
| `office_alert` | `office` | in the middle of an emergency at two in the morning. The four monitors glow red, with sharply spiking line charts, and a red alert light washes over the walls, the table and the window frames. Deep maroon and near-black purple, tense. |
| `preschool_evening` | `preschool` | after everyone has gone home, at sunset. A deep orange and crimson sky in the window, long shadows, and rich coral and brick-red light over the walls and the floor. Most of the little shoes are gone from the cubby; three pairs are left. |
| `kitchen_day` | `kitchen` | a fresh weekend morning. Pale blue-green daylight in the window with the blocks opposite in the sun, the pendant lamp off, soft clean light on the tiles and the terracotta walls. |
| `corridor_night` | `corridor` | late at night. A deep violet and indigo sky, the blocks opposite dark with a few lit windows, and one white strip light on the corridor ceiling that throws a soft pool of light by the gate. Purple walls in shadow, the teal gate still clear. |
| `airport_dawn` | `airport` | very early in the morning. A soft pink, lilac and pale-gold sunrise beyond the glass, light mist on the runway, long gentle reflections on the floor, everything lighter and hopeful. |
| `waterfront_dawn` | `waterfront` | dawn. The sun is just coming up out of the sea between the waiting ships, which are now soft dark shapes. A rose, coral and lilac sky, golden light on the water, and the lamp is off. |
| `office_dawn` | `office` | early morning, just after sunrise: a pale peach and soft blue sky with a few thin clouds, the skyline and the bay in hazy light with no lit windows, gentle warm sunlight from the upper left across the floor, the ceiling lights and the lamp off, the furniture dark slate blue and warm grey. |
