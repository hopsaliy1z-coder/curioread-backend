import type { CategorySlug } from "../constants";

export interface SeedTopic {
  key: string;
  title: string;
  category: CategorySlug;
  angle: string;
  kind: "seed";
}

/** 50 launch articles: 8 each in Science, Nature, Technology and Life; 9 each in Art and History. */
export const SEED_TOPICS: SeedTopic[] = [
  // ---------- Science (8) ----------
  { key: "seed:why-we-dream", title: "Why Do We Dream?", category: "science", angle: "What happens in the brain at night, the leading theories of dreaming, and why scientists still disagree.", kind: "seed" },
  { key: "seed:living-science-sourdough", title: "The Living Science of Sourdough", category: "science", angle: "How wild yeast and bacteria turn flour and water into bread, and why every starter has its own personality.", kind: "seed" },
  { key: "seed:red-sky-sunset", title: "Why the Sky Turns Red at Sunset", category: "science", angle: "Light scattering, tiny air particles, and why a red sky can even help sailors predict weather.", kind: "seed" },
  { key: "seed:rain-makers", title: "The Tiny Organisms That Make Rain", category: "science", angle: "How bacteria, pollen, and dust help water droplets form in clouds, and how scientists study this invisible process.", kind: "seed" },
  { key: "seed:how-gps-works", title: "How GPS Knows Where You Are", category: "science", angle: "Clocks in orbit, the speed of light, and the clever correction that makes satellite navigation accurate.", kind: "seed" },
  { key: "seed:deja-vu", title: "The Strange Feeling of Déjà Vu", category: "science", angle: "Why familiar places can suddenly feel like a repeat, and what memory research suggests about this common sensation.", kind: "seed" },
  { key: "seed:chocolate-chemistry", title: "The Quiet Chemistry of Chocolate", category: "science", angle: "Cocoa, sugar, and crystals: how tempering gives chocolate its snap, shine, and melt-in-the-mouth texture.", kind: "seed" },
  { key: "seed:fossil-clock", title: "How Scientists Date a Fossil", category: "science", angle: "Radioactive atoms, layers of rock, and the careful detective work that puts fossils on a timeline.", kind: "seed" },

  // ---------- Nature (8) ----------
  { key: "seed:seagrass-meadows", title: "The Secret Life of Seagrass Meadows", category: "nature", angle: "Underwater lawns that feed turtles, shelter young fish, and store carbon in their roots.", kind: "seed" },
  { key: "seed:forest-internet", title: "How Trees Talk Through Fungi", category: "nature", angle: "The underground fungal networks that connect tree roots and move water, nutrients, and chemical signals.", kind: "seed" },
  { key: "seed:monarch-journey", title: "The Long Journey of the Monarch Butterfly", category: "nature", angle: "How a fragile insect finds its way thousands of kilometres to a forest it has never seen.", kind: "seed" },
  { key: "seed:living-light", title: "The Glowing World of Bioluminescence", category: "nature", angle: "Fireflies, deep-sea fish, and glowing waves: why living things make light and how the chemistry works.", kind: "seed" },
  { key: "seed:yellowstone-wolves", title: "When Wolves Returned to Yellowstone", category: "nature", angle: "What really happened to the park's food web after wolves came back, and why the story is more complex than it seems.", kind: "seed" },
  { key: "seed:iberian-lynx", title: "The Comeback of the Iberian Lynx", category: "nature", angle: "How breeding centres, protected land, and careful tracking pulled one of the world's rarest cats back from the edge.", kind: "seed" },
  { key: "seed:reef-night-shift", title: "Inside a Coral Reef's Night Shift", category: "nature", angle: "When the sun sets, the reef changes hands: hunting octopuses, snapping shrimp, and coral polyps that feed in the dark.", kind: "seed" },
  { key: "seed:moss-patience", title: "The Patient World of Moss", category: "nature", angle: "Tiny plants without roots or flowers that survive drought, build soil, and quietly green the oldest rocks.", kind: "seed" },

  // ---------- Technology (8) ----------
  { key: "seed:touchscreen", title: "How a Smartphone Knows You Tapped", category: "technology", angle: "A hidden grid of electric fields, a thin layer of glass, and the quick calculation behind every tap.", kind: "seed" },
  { key: "seed:heat-pumps", title: "The Quiet Rise of Heat Pumps", category: "technology", angle: "A fridge running in reverse: how heat pumps warm homes with less energy, and why installing them takes planning.", kind: "seed" },
  { key: "seed:password-strength", title: "Why Passwords Are Weaker Than You Think", category: "technology", angle: "How attackers guess passwords, what makes a passphrase strong, and the simple habits that protect accounts.", kind: "seed" },
  { key: "seed:solar-cells", title: "How Solar Panels Turn Light Into Power", category: "technology", angle: "Inside a solar cell: photons knock electrons loose, and a sandwich of special materials turns that motion into electricity.", kind: "seed" },
  { key: "seed:ai-chips", title: "The Tiny Chips That Power Modern AI", category: "technology", angle: "Why AI models need special processors, how they differ from ordinary computer chips, and what limits them.", kind: "seed" },
  { key: "seed:old-phones", title: "What Happens to Old Phones?", category: "technology", angle: "The journey of a discarded phone: repair shops, shredders, smelters, and the valuable metals inside.", kind: "seed" },
  { key: "seed:self-driving-eyes", title: "How Self-Driving Cars See the Road", category: "technology", angle: "Cameras, radar, and laser sensors work together to build a picture of the street, but bad weather still tests them.", kind: "seed" },
  { key: "seed:airship-return", title: "The Return of the Airship", category: "technology", angle: "Why engineers are looking again at huge, slow, floating aircraft for carrying cargo to hard-to-reach places.", kind: "seed" },

  // ---------- Life (8) ----------
  { key: "seed:good-apology", title: "The Art of a Good Apology", category: "life", angle: "What a real apology includes, why excuses weaken it, and how repair can rebuild trust.", kind: "seed" },
  { key: "seed:walking-thinking", title: "Why Walking Helps You Think", category: "life", angle: "How a simple walk changes attention, creativity, and mood, and how to use it when you feel stuck.", kind: "seed" },
  { key: "seed:habit-that-lasts", title: "How to Build a Habit That Lasts", category: "life", angle: "Small cues, easy first steps, and a kind response to missed days: the practical side of habit science.", kind: "seed" },
  { key: "seed:better-sleep", title: "The Science of Better Sleep", category: "life", angle: "Light, timing, and a wind-down routine: everyday choices that help your body rest well.", kind: "seed" },
  { key: "seed:lonely-in-a-crowd", title: "Why We Feel Lonely in a Crowded Room", category: "life", angle: "Loneliness is not the same as being alone. What it is, why it happens, and small ways to reconnect.", kind: "seed" },
  { key: "seed:adult-language", title: "The Joy of Learning a Language as an Adult", category: "life", angle: "Why adults can learn a new language well, how to practice without fear, and the pleasure of small wins.", kind: "seed" },
  { key: "seed:kindness-chain", title: "How Small Acts of Kindness Spread", category: "life", angle: "What research says about helping others, why small gestures matter, and how kindness travels between people.", kind: "seed" },
  { key: "seed:single-tasking", title: "The Power of Doing One Thing at a Time", category: "life", angle: "Why switching between tasks feels productive but costs attention, and how to make single-tasking easier.", kind: "seed" },

  // ---------- Art (9) ----------
  { key: "seed:frida-colors", title: "The Colors of Frida Kahlo", category: "art", angle: "How the Mexican painter used bold color, symbols, and her own life to tell stories on canvas.", kind: "seed" },
  { key: "seed:street-art", title: "How Street Art Changed City Walls", category: "art", angle: "From illegal tags to gallery walls: the rise of street art and its uneasy relationship with the cities it decorates.", kind: "seed" },
  { key: "seed:woodblock-prints", title: "The Quiet Genius of Japanese Woodblock Prints", category: "art", angle: "Carving, inking, and pressing by hand: how ukiyo-e prints captured waves, weather, and everyday city life.", kind: "seed" },
  { key: "seed:rethinking-frame", title: "Why Museums Are Rethinking the Frame", category: "art", angle: "A frame is never neutral. How the border around a painting changes the way we see it.", kind: "seed" },
  { key: "seed:birth-of-jazz", title: "The Birth of Jazz in New Orleans", category: "art", angle: "A port city, marching bands, blues, and improvisation: how a new American music took shape.", kind: "seed" },
  { key: "seed:animation-motion", title: "How Animation Learned to Move", category: "art", angle: "From hand-drawn frames to computer pixels: the tricks that make still pictures seem to breathe.", kind: "seed" },
  { key: "seed:illuminated-manuscripts", title: "The Lost Art of Illuminated Manuscripts", category: "art", angle: "Gold leaf, crushed minerals, and years of patient work: inside the medieval books made to glow.", kind: "seed" },
  { key: "seed:sculpture-light", title: "Sculpture That Plays With Light", category: "art", angle: "How artists use shadow, reflection, and empty space as materials in their work.", kind: "seed" },
  { key: "seed:vinyl-revival", title: "Why We Still Love Vinyl Records", category: "art", angle: "Crackles, cover art, and the ritual of dropping a needle: why an old format refuses to disappear.", kind: "seed" },

  // ---------- History (9) ----------
  { key: "seed:desert-library", title: "The Library That Survived the Desert", category: "history", angle: "The story of Chinguetti's ancient manuscripts and the families who protected them for generations.", kind: "seed" },
  { key: "seed:silk-road-ideas", title: "How the Silk Road Carried Ideas", category: "history", angle: "The Silk Road moved far more than silk: paper, faith, music, and technology travelled along with merchants.", kind: "seed" },
  { key: "seed:women-codebreakers", title: "The Women Who Cracked Secret Codes", category: "history", angle: "The codebreakers of Bletchley Park, the machines they used, and how their secret work helped end a war.", kind: "seed" },
  { key: "seed:coffee-changed-world", title: "When Coffee Changed the World", category: "history", angle: "From Ethiopian highlands to Ottoman coffee houses and European ports: how a bitter bean reshaped daily life.", kind: "seed" },
  { key: "seed:fire-rebuilt-london", title: "The Fire That Rebuilt London", category: "history", angle: "The Great Fire of 1666, the city that rose from the ashes, and the plans that were never built.", kind: "seed" },
  { key: "seed:map-changed-world", title: "The Map That Changed How We See the World", category: "history", angle: "How centuries of mapmaking turned a round planet into a flat picture, and what every map still leaves out.", kind: "seed" },
  { key: "seed:first-telegraph", title: "The First Message Sent by Telegraph", category: "history", angle: "A wire, a code, and a question from the Bible: the moment information began to travel faster than a person.", kind: "seed" },
  { key: "seed:bicycle-freedom", title: "How the Bicycle Gave Women Freedom", category: "history", angle: "The safety bicycle, simpler clothing, and a new kind of independence for women at the end of the 19th century.", kind: "seed" },
  { key: "seed:berlin-wall-fell", title: "The Night the Berlin Wall Fell", category: "history", angle: "A mistaken announcement, crowds at the checkpoints, and the night a divided city opened.", kind: "seed" },
];

export function seedTopicsByCategory(category: CategorySlug): SeedTopic[] {
  return SEED_TOPICS.filter((t) => t.category === category);
}
