import fs from "node:fs";
import path from "node:path";

/** One-off curation: keeps the strong, unique topics from data/archive-topics.json and adds extra well-known ones. */
type Idea = { title: string; angle: string };
const topicsPath = path.join(process.cwd(), "data/archive-topics.json");
const rawPath = path.join(process.cwd(), "data/archive-topics.raw.json");
if (!fs.existsSync(rawPath)) fs.copyFileSync(topicsPath, rawPath);
const raw: Record<string, Idea[]> = JSON.parse(fs.readFileSync(rawPath, "utf8"));
const fallback = raw;

const curation: Record<string, { keep: number[]; override?: Record<number, Idea>; extras: Idea[] }> = {
  science: {
    keep: [0, 1, 4, 5, 7, 8, 10, 12, 14, 15, 17, 19, 20, 23],
    override: { 5: { title: "Eratosthenes Measured the Earth with a Stick", angle: "How an ancient Greek librarian used shadows, a well, and simple geometry to estimate the size of the whole planet." } },
    extras: [
      { title: "Why Ice Is Slippery", angle: "A thin, strange layer of water on frozen surfaces, and the physics that makes skating possible." },
      { title: "Why Soap Bubbles Shine with Rainbow Colours", angle: "Thin-film interference: how light bouncing off two surfaces paints a bubble with shifting colour." },
      { title: "Why Popcorn Pops", angle: "A sealed kernel, a little water, and a burst of steam: the surprising physics of a cinema snack." },
      { title: "Why Leaves Change Colour in Autumn", angle: "Chlorophyll fades and hidden pigments appear. The quiet chemistry behind a season of colour." },
      { title: "How a Thermos Keeps Drinks Hot", angle: "Vacuum, silver mirrors, and a clever design that blocks heat from moving anywhere." },
      { title: "The Strange Mystery of Ball Lightning", angle: "For centuries, people have reported glowing spheres in thunderstorms. Scientists still disagree about what they are." },
      { title: "Why the Ocean Is Salty", angle: "Rain, rocks, rivers, and millions of years: how the sea slowly collected its salt." },
      { title: "How a Compass Finds North", angle: "Earth as a giant magnet, and why the compass needle quietly drifts over time." },
    ],
  },
  nature: {
    keep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 22, 24, 25],
    override: { 7: { title: "The Bird That Remembers Thousands of Hiding Places", angle: "The Clark's nutcracker hides seeds across a mountainside, then finds them again months later." } },
    extras: [{ title: "Why Octopuses Have Three Hearts and Blue Blood", angle: "Cuprum-based blood, two hearts that pump through the gills, and a body built for a very different life." }],
  },
  technology: {
    keep: [0, 2, 3, 4, 5, 7, 8, 9, 11, 12, 13, 14, 16, 17, 18, 22, 23],
    override: {
      2: { title: "The Internet Archive and the Race to Save Deleted Pages", angle: "A digital library in San Francisco stores billions of web pages so that the internet's past does not vanish." },
      3: { title: "The Strange Voices of Cold War Numbers Stations", angle: "Unmarked radio broadcasts of numbers and music once sent secret messages to spies." },
      13: { title: "Vanguard 1: The Oldest Satellite Still in Orbit", angle: "A small metal sphere launched in 1958 is still circling Earth, a quiet relic of the space age." },
    },
    extras: [
      { title: "How Noise-Cancelling Headphones Work", angle: "A tiny microphone, a clever chip, and a wave that cancels its twin." },
      { title: "How a Microwave Oven Heats Food", angle: "Water molecules, invisible waves, and why some plates stay cool." },
      { title: "How QR Codes Work", angle: "Those little black squares hide a surprisingly clever system of patterns and error correction." },
      { title: "How Fibre Optics Carry the Internet as Light", angle: "Tiny glass threads, total internal reflection, and beams of light carrying messages across oceans." },
      { title: "Why Lithium-Ion Batteries Sometimes Catch Fire", angle: "Inside the chemistry of a rechargeable battery, and the safety puzzle engineers are still solving." },
      { title: "How Old Video Games Still Run on New Machines", angle: "Emulation: how a modern computer pretends to be the hardware of the past." },
    ],
  },
  life: {
    keep: [0, 1, 2, 5, 9, 11, 12, 14, 15, 22, 23],
    override: { 1: { title: "Tsundoku: The Art of Buying Books You Never Read", angle: "Why many book lovers keep buying new books while old ones wait patiently on the shelf." } },
    extras: [
      { title: "Why Names Are Easy to Forget", angle: "What attention and memory research say about the moment a new name disappears." },
      { title: "The Quiet Power of a Routine", angle: "How small repeated rituals make busy days feel calmer and more manageable." },
      { title: "How to Listen Better", angle: "Everyday habits that help other people feel truly heard." },
      { title: "The Art of Small Talk", angle: "Why strangers talk about the weather, and how a tiny conversation can open a door." },
      { title: "Why We Love Making Lists", angle: "A list calms a busy mind and makes a plan feel real. Here is what happens when we put things in order." },
      { title: "The Power of Saying No", angle: "A small word that protects your time, your energy, and your friendships." },
      { title: "How to Keep a Friendship Alive", angle: "Research on connection: why small messages matter more than grand gestures." },
      { title: "Why We Feel Calmer Near Water", angle: "The science of 'blue space' and what a walk beside a river does to your mood." },
      { title: "The Value of Boredom", angle: "When the mind has nothing to do, it starts to wander, and sometimes it finds something wonderful." },
      { title: "The Comfort of a Familiar Meal", angle: "Food, memory, and why one taste can carry you straight back to childhood." },
      { title: "Why We Keep Things We Never Use", angle: "The quiet psychology of the clutter we hold on to, and how to let it go kindly." },
      { title: "The Joy of Getting Lost on Purpose", angle: "Why wandering without a map can wake up your attention and your curiosity." },
    ],
  },
  art: {
    keep: [0, 3, 4, 7, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 24],
    extras: [
      { title: "Why Museums Put Some Paintings in the Dark", angle: "Light can destroy colour. Inside the careful science of caring for art." },
      { title: "The Art of the Book Cover", angle: "How a few square centimetres of design persuade us to pick up a book." },
      { title: "What Makes a Photograph Memorable", angle: "Light, timing, and framing: the quiet choices behind a picture that stays with us." },
      { title: "The Quiet World of Japanese Ink Painting", angle: "A brush, black ink, and white paper: how sumi-e captures a whole landscape in a few strokes." },
      { title: "How Stained Glass Tells a Story", angle: "Coloured glass, lead, and daylight: the medieval art form that turned churches into picture books." },
    ],
  },
  history: {
    keep: [0, 1, 2, 3, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 17, 18, 19, 21, 22],
    extras: [
      { title: "How Public Libraries Began", angle: "From subscription rooms to free shelves for everyone: the long road to the modern library." },
      { title: "The First Weather Forecasts", angle: "Before satellites, a storm in the Atlantic could arrive with no warning. Then came the telegraph." },
      { title: "Why Weeks Have Seven Days", angle: "How an ancient rhythm of rest and work travelled across calendars and empires." },
      { title: "The Rosetta Stone and the Race to Decode Hieroglyphs", angle: "A slab of rock, three scripts, and the brilliant breakthrough that unlocked ancient Egypt." },
    ],
  },
  philosophy: {
    keep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 18, 23, 29],
    override: {
      18: { title: "The Clock of the Long Now: Designing for 10,000 Years", angle: "A giant clock in a Texas mountain asks a deep question: what does it mean to think beyond our own lifetime?" },
    },
    extras: [
      { title: "The Ship That Was Rebuilt Forever", angle: "Theseus' paradox, and what a very old thought experiment still teaches us about identity and change." },
      { title: "The Paradox of Tolerance", angle: "Karl Popper's famous argument about free speech, and why open societies cannot stay open by staying silent." },
      { title: "Why Stoics Practised Imagining the Worst", angle: "An ancient Roman exercise in calm: how premeditating loss can sharpen gratitude and courage." },
      { title: "The Experience Machine: Would You Plug In?", angle: "Robert Nozick's thought experiment asks whether a perfectly happy virtual life is really as good as the real thing." },
      { title: "Descartes' Evil Demon: Could Your Whole World Be a Trick?", angle: "A radical doubt that led to one of philosophy's simplest and strongest ideas: I think, therefore I am." },
      { title: "The Problem of Evil: Why Do Bad Things Happen?", angle: "An ancient puzzle about suffering, power, and goodness that still keeps thinkers awake." },
      { title: "Sartre and the Burden of Being Free", angle: "Being free, Sartre argued, is not just a gift. It is a responsibility we cannot escape." },
      { title: "The Sorites Paradox: When Does a Pile Stop Being a Pile?", angle: "Remove one grain of sand at a time. At what exact point does the pile disappear?" },
      { title: "The Liar Paradox: This Sentence Is False", angle: "A tiny sentence that breaks logic, and the long search for a way around it." },
      { title: "How Do You Know Other Minds Are Real?", angle: "You can only see other people from the outside. Philosophy's 'problem of other minds' asks what that means." },
      { title: "The Gettier Problem: When True Belief Is Not Knowledge", angle: "A lucky guess can be true and believed, yet still not count as knowing. A short paper in 1963 changed epistemology." },
      { title: "Confucius and the Ethics of Everyday Manners", angle: "How small rituals of respect, at the table and in the family, became a deep philosophy of how to live." },
    ],
  },
  psychology: {
    keep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31],
    override: {
      4: { title: "The Misinformation Effect: How Memory Rewrites the Past", angle: "Small details in a question can reshape what we remember. A look at Elizabeth Loftus's famous memory studies." },
      21: { title: "The Mystery of Savant Syndrome", angle: "Rare cases where a person with serious challenges shows extraordinary skill in music, numbers, or memory." },
      23: { title: "Why Time Seems to Slow Down in Danger", angle: "A falling cup, a sudden skid: why a scary moment stretches out, and whether the brain really speeds up." },
      25: { title: "Why Twins Sometimes Invent Their Own Language", angle: "The private words of twins, and what they reveal about how children learn to speak." },
      28: { title: "The Fresh Start Effect: Why Mondays Feel Like New Beginnings", angle: "New years, birthdays, Mondays: why a fresh calendar page makes it easier to change a habit." },
    },
    extras: [
      { title: "Why Time Feels Faster as You Age", angle: "Novelty, memory, and attention: why a childhood summer seems endless and adult years blur together." },
      { title: "The Curious Magic of the Zeigarnik Effect", angle: "Why unfinished tasks stay in your head, and how a small psychological discovery explains the itch of a cliffhanger." },
    ],
  },
  space: {
    keep: [0, 1, 3, 4, 6, 7, 8, 9, 10, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 27, 28, 29, 30, 31, 32],
    override: {
      0: { title: "Rogue Planets: Worlds Adrift Without a Star", angle: "Imagine a planet wandering through space with no sun. Astronomers think they are more common than we once believed." },
      15: { title: "Fast Radio Bursts: The Universe's Brightest Flashes", angle: "For milliseconds, a distant source blazes brighter than millions of suns. Then it vanishes." },
      30: { title: "Tabby's Star: The Star That Keeps Dimming", angle: "Its strange dips in brightness once made people wonder about giant alien structures. The real answer is still fascinating." },
    },
    extras: [
      { title: "Why Mars Is Red", angle: "Rust, ancient water, and the dusty iron minerals that gave the Red Planet its colour." },
      { title: "The Spacecraft That Took the Pale Blue Dot", angle: "Voyager 1's famous last look back at Earth, and how a tiny camera changed how we see ourselves." },
    ],
  },
};

const out: Record<string, Idea[]> = {};
for (const [category, cfg] of Object.entries(curation)) {
  const source = fallback[category] ?? raw[category] ?? [];
  const items: Idea[] = [];
  for (const index of cfg.keep) {
    const item = cfg.override?.[index] ?? source[index];
    if (!item) continue;
    items.push({ title: item.title, angle: item.angle });
  }
  for (const extra of cfg.extras) items.push(extra);
  out[category] = items;
}

fs.writeFileSync(path.join(process.cwd(), "data/archive-topics.json"), JSON.stringify(out, null, 2));
for (const [category, items] of Object.entries(out)) console.log(`${category}: ${items.length}`);
console.log(`Total: ${Object.values(out).reduce((n, items) => n + items.length, 0)}`);
