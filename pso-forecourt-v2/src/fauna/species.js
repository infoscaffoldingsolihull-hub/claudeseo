// SPECIES AND BREEDS — body specs for the procedural rig, behaviour profiles
// for the pure brain (src/sim/animal.js), foods (welfare rule §1.7), vocal
// names for the audio workstream and short, modest info-card facts.
import { makeProfile } from '../sim/animal.js';

const DOG_PROFILE = { foods: ['treat'], trustBase: 0.6, trustNeeded: 0.15, trustToPet: 0.2, flightDist: 2.2, droneDist: 9, social: 0.8, playful: 0.8, grooming: 0.2, affection: 0.9, tolerance: 6, pet: ['tailWag', 'leanIn', 'tailWag'], hungerRate: 1 / 700, maxFeedsPer10Min: 3, full: 0.8 };
const CAT_PROFILE = { foods: [], trustBase: 0.45, trustNeeded: 1.1, trustToPet: 0.35, flightDist: 2.5, droneDist: 10, social: 0.2, playful: 0.3, grooming: 1.2, affection: 0.7, tolerance: 4, pet: ['purr', 'leanIn', 'purr'], diurnal: 'cathemeral', sleepHours: [1, 5] };
const HORSE_PROFILE = { foods: ['carrot', 'hay'], grazer: true, trustBase: 0.55, trustNeeded: 0.15, trustToPet: 0.25, flightDist: 3, droneDist: 18, social: 0.6, playful: 0.15, grooming: 0.2, affection: 0.8, tolerance: 6, pet: ['nuzzle', 'leanIn'], maxFeedsPer10Min: 4 };
const DEER_PROFILE = { foods: ['pellets'], grazer: true, trustBase: 0.15, trustNeeded: 0.35, trustToPet: 0.55, flightDist: 6, droneDist: 20, social: 0.9, playful: 0.1, grooming: 0.3, affection: 0.4, tolerance: 2, pet: ['leanIn'], diurnal: true };
const GOAT_PROFILE = { foods: ['carrot', 'hay', 'greens'], grazer: true, trustBase: 0.6, trustNeeded: 0.1, trustToPet: 0.2, flightDist: 1.8, droneDist: 12, social: 0.6, playful: 0.6, affection: 0.8, tolerance: 5, pet: ['leanIn', 'nuzzle'] };
const SMALL_PROFILE = { foods: ['carrot', 'hay', 'greens'], grazer: true, trustBase: 0.35, trustNeeded: 0.25, trustToPet: 0.35, flightDist: 1.6, droneDist: 10, social: 0.7, playful: 0.4, grooming: 0.8, affection: 0.6, tolerance: 3, pet: ['leanIn'] };

/** Shared quadruped shapes, then breeds override. */
const dog = (o) => ({ kind: 'dog', species: 'dog', cdR: 0.5, neckUp: 0.85, ear: 'erect', tail: 'thin', tailAngle: 0.1, eyeShine: 0x3a8a6a, vocal: 'bark', profile: DOG_PROFILE, rough: 0.8, ...o });
const cat = (o) => ({ kind: 'cat', species: 'cat', sh: 0.25, len: 0.42, cdR: 0.46, neckUp: 0.7, neckLen: 0.09, headLen: 0.11, headW: 0.1, headH: 0.085, snout: 0.03, snoutW: 0.045, ear: 'small', earLen: 0.045, earW: 0.04, earX: 0.28, earY: 0.4, tail: 'thin', tailLen: 0.3, tailR: 0.012, tailAngle: 0.5, tailCurl: 0.2, eyeR: 0.012, eyeShine: 0x7ab84a, eyeCol: 0x9a8a20, vocal: 'meow', profile: CAT_PROFILE, ...o });
const horse = (o) => ({ kind: 'horse', species: 'horse', cdR: 0.44, neckUp: 0.95, ear: 'erect', tail: 'horse', mane: true, hoof: 0.05, saddle: true, headBob: 1.5, grazeBend: 1.25, vocal: 'whinny', profile: HORSE_PROFILE, eyeCol: 0x1c120a, rough: 0.6, lieDepth: 0.6, ...o });

export const BREEDS = {
  // ---------------- dogs
  golden: dog({ breed: 'Golden Retriever', sh: 0.57, len: 0.62, ear: 'flop', earLen: 0.11, earW: 0.08, tail: 'plume', tailLen: 0.36, tailAngle: -0.35, tailCurl: 0.08, coat: { base: '#c9923f', belly: '#e2b878' }, headLen: 0.2, snout: 0.1, vocalNote: 'deep friendly bark',
    facts: ['Bred in Scotland in the 1800s to retrieve game from water and land.', 'Water-repellent double coat; sheds a lot twice a year.', 'Known for a gentle, trainable temperament — common as guide and therapy dogs.'] }),
  husky: dog({ breed: 'Siberian Husky', sh: 0.55, len: 0.58, ear: 'erect', earLen: 0.09, earW: 0.07, tail: 'plume', tailLen: 0.34, tailAngle: 0.7, tailCurl: 0.45, coat: { base: '#e9e6e1', pattern: 'mask', a: '#3c3e44', b: '#f1efea' }, eyeCol: 0x2f6fb8, headLen: 0.19, snout: 0.09, vocal: 'howl',
    facts: ['A sled dog from north-east Siberia, bred by the Chukchi people.', 'Thick double coat for cold climates — in Sindh it needs shade, water and cool hours.', 'Often has blue or two-coloured eyes; tends to "talk" and howl more than bark.'] }),
  corgi: dog({ breed: 'Pembroke Welsh Corgi', sh: 0.27, len: 0.52, cdR: 0.66, ear: 'erect', earLen: 0.09, earW: 0.08, earX: 0.4, tail: 'thin', tailLen: 0.06, tailAngle: 0.3, coat: { base: '#c8742e', pattern: 'blaze', b: '#f4ede2' }, headLen: 0.17, snout: 0.08, legR: 0.016,
    facts: ['A herding dog from Pembrokeshire, Wales — short legs let it nip at cattle heels and duck the kicks.', 'Large upright ears and a fox-like face.', 'Active and clever: needs daily walks despite its size.'] }),
  pug: dog({ breed: 'Pug', sh: 0.3, len: 0.34, cdR: 0.6, ear: 'fold', earLen: 0.05, earW: 0.05, snout: 0.025, snoutW: 0.075, headLen: 0.13, headW: 0.12, headH: 0.11, tail: 'thin', tailLen: 0.1, tailAngle: 1.2, tailCurl: 0.9, coat: { base: '#d6b07a', pattern: 'blackMask', a: '#2a221c' }, neckUp: 0.6, vocal: 'snort',
    facts: ['An ancient breed from China, kept as a companion dog.', 'Its short muzzle makes breathing harder in heat — keep walks short and cool.', 'Curled tail and a wrinkled face; affectionate and calm.'] }),
  chow: dog({ breed: 'Chow Chow', sh: 0.48, len: 0.48, fluff: 1.28, ear: 'small', earLen: 0.05, earW: 0.05, snout: 0.06, snoutW: 0.07, headLen: 0.18, headW: 0.16, tail: 'plume', tailLen: 0.24, tailAngle: 1.2, tailCurl: 0.7, coat: { base: '#b8662c', belly: '#c98a4e' }, neckThick: 0.5, vocal: 'woof',
    facts: ['A very old spitz-type breed from northern China.', 'Famous for its lion-like ruff and blue-black tongue.', 'Often reserved with strangers — let it come to you.'] }),
  beagle: dog({ breed: 'Beagle', sh: 0.37, len: 0.44, ear: 'flop', earLen: 0.1, earW: 0.07, tail: 'thin', tailLen: 0.22, tailAngle: 1.0, tailTipCol: 0xf2ede4, coat: { base: '#b9783c', pattern: 'tricolor', a: '#262220', b: '#f2ede4' }, headLen: 0.16, snout: 0.08, vocal: 'bay',
    facts: ['A scent hound from Britain, bred to track hares.', 'Has an excellent nose and a melodious "bay".', 'Friendly with people and other dogs; loves to follow a smell.'] }),
  labrador: dog({ breed: 'Labrador Retriever', sh: 0.57, len: 0.62, ear: 'flop', earLen: 0.09, earW: 0.07, tail: 'thin', tailLen: 0.36, tailR: 0.024, tailAngle: 0.0, coat: { base: '#1f1c1a' }, headLen: 0.2, snout: 0.1,
    facts: ['Developed in Newfoundland and Britain as a water retriever.', 'Thick "otter" tail helps it steer when swimming.', 'One of the most popular family and assistance dogs.'] }),
  gsd: dog({ breed: 'German Shepherd', sh: 0.61, len: 0.7, ear: 'erect', earLen: 0.12, earW: 0.08, tail: 'plume', tailLen: 0.42, tailAngle: -0.85, tailCurl: 0.12, coat: { base: '#b3763a', pattern: 'saddle', a: '#25201c', muzzle: '#2a221c' }, headLen: 0.22, snout: 0.11,
    facts: ['A herding breed from Germany (1899), now a common working and police dog.', 'Intelligent and loyal; needs exercise and training.', 'Its sloping back is a breed trait — well-bred dogs move freely.'] }),
  // ---------------- cats
  ginger: cat({ breed: 'Ginger tabby', coat: { base: '#d98a3c', pattern: 'tabby', a: '#a5561e', b: '#f0d6a8' },
    facts: ['"Ginger" is a coat colour, not a breed; most ginger cats are male.', 'Tabby stripes come from the agouti and tabby genes.', 'Cats sleep 12–16 hours a day.'] }),
  siamese: cat({ breed: 'Siamese', coat: { base: '#ece0c6', pattern: 'points', a: '#3d2b20' }, eyeCol: 0x2f6fc8, len: 0.44, headLen: 0.12, vocal: 'meowLoud',
    facts: ['From Thailand (formerly Siam).', 'The dark "points" are temperature-sensitive: cooler body parts grow darker fur.', 'Very vocal and social.'] }),
  persian: cat({ breed: 'Persian', fluff: 1.35, snout: 0.012, snoutW: 0.05, coat: { base: '#f1ece3', belly: '#f6f2ea' }, eyeCol: 0xb5661a, tail: 'plume', tailLen: 0.24, tailR: 0.016, tailAngle: 0.1, tailCurl: 0.05,
    facts: ['A long-haired breed with a round face and short muzzle.', 'Needs daily brushing to stop the coat matting.', 'Calm and quiet; prefers gentle handling.'] }),
  black: cat({ breed: 'Black cat', coat: { base: '#18171a' }, eyeCol: 0xc8a018,
    facts: ['A black coat is found in many breeds; the colour comes from eumelanin.', 'In sunlight a black coat can show faint "rust" tabby markings.', 'Like all cats, sees well in low light thanks to a reflective tapetum.'] }),
  calico: cat({ breed: 'Calico', coat: { base: '#f2ece2', pattern: 'calico', a: '#c87830', b: '#26221f' },
    facts: ['Calico cats are almost always female: the orange/black pattern is X-linked.', 'Calico is a colour pattern, not a breed.', 'Patterns are unique to each cat.'] }),
  // ---------------- horses
  pony1: horse({ breed: 'Pony (bay)', sh: 1.12, len: 1.12, neckLen: 0.42, headLen: 0.42, headW: 0.18, headH: 0.2, snout: 0.22, snoutW: 0.15, earLen: 0.11, earW: 0.07, tailLen: 0.5, legR: 0.045, coat: { base: '#7a4526', belly: '#8c5532' }, lowerLegCol: 0x221812, maneCol: 0x1a120c, padCol: 0x9b1c22, name: 'Badal',
    facts: ['A pony is a horse under about 147 cm at the withers.', 'Ponies are hardy and often live 30+ years.', 'Rides here are walk-and-trot only, led by staff, for small riders.'] }),
  pony2: horse({ breed: 'Pony (chestnut pinto)', sh: 1.08, len: 1.1, neckLen: 0.4, headLen: 0.4, headW: 0.18, headH: 0.2, snout: 0.21, snoutW: 0.15, earLen: 0.11, earW: 0.07, tailLen: 0.48, legR: 0.044, coat: { base: '#a2582a', pattern: 'pinto', b: '#f2ede4' }, maneCol: 0xd8cfc0, padCol: 0x12509e,
    facts: ['"Pinto" describes large white and coloured patches.', 'Ponies need grazing, shade and their hooves trimmed every 6–8 weeks.', 'They are social animals and are kept with companions.'] }),
  marwari: horse({ breed: 'Marwari', sh: 1.55, len: 1.55, neckLen: 0.62, headLen: 0.58, headW: 0.22, headH: 0.25, snout: 0.3, snoutW: 0.18, ear: 'marwari', earLen: 0.17, earW: 0.08, earX: 0.24, tailLen: 0.7, legR: 0.05, coat: { base: '#4b2b18', belly: '#5a3520' }, lowerLegCol: 0x17100b, maneCol: 0x120c08, padCol: 0x7a1d4c,
    facts: ['A rare breed from Marwar (Jodhpur region) in Rajasthan, India.', 'Recognised by ear tips that curve inward until they touch or overlap.', 'Historically a cavalry horse; hardy in hot, dry country like Sindh.'] }),
  arabian: horse({ breed: 'Arabian (grey)', sh: 1.5, len: 1.48, neckLen: 0.6, neckUp: 1.05, headLen: 0.52, headW: 0.22, headH: 0.24, snout: 0.26, snoutW: 0.16, snoutDown: 0.28, earLen: 0.12, earW: 0.07, tailLen: 0.66, tailAngle: -0.2, legR: 0.046, coat: { base: '#d4d2ce', pattern: 'dapple', a: '#4a4446' }, maneCol: 0xe6e3de, padCol: 0x00a65a,
    facts: ['One of the oldest horse breeds, from the Arabian Peninsula.', 'A dished face, high tail carriage and great stamina.', 'Grey Arabians are born dark and lighten with age.'] }),
  // ---------------- deer
  chital: { kind: 'deer', species: 'deer', breed: 'Chital (spotted deer)', sh: 0.88, len: 0.95, cdR: 0.42, neckUp: 1.0, neckLen: 0.34, headLen: 0.26, headW: 0.12, headH: 0.13, snout: 0.13, snoutW: 0.08, ear: 'deer', earLen: 0.13, earW: 0.08, tail: 'thin', tailLen: 0.2, tailAngle: -0.5, tailR: 0.025, hoof: 0.035, legR: 0.028, eyeCol: 0x1a120a, coat: { base: '#b5662c', pattern: 'spots', b: '#f4eee2' }, vocal: 'call', profile: DEER_PROFILE, grazeBend: 1.3,
    facts: ['Native to South Asia; keeps its white spots all year.', 'Lives in herds and often follows langur monkeys to eat fallen fruit.', 'Gives a sharp alarm call. Only stags grow antlers, shed each year.'] },
  // ---------------- goats & small animals
  goat: { kind: 'goat', species: 'goat', breed: 'Goat', sh: 0.68, len: 0.72, cdR: 0.48, neckUp: 0.85, neckLen: 0.24, headLen: 0.22, headW: 0.11, headH: 0.12, snout: 0.1, snoutW: 0.08, ear: 'goat', earLen: 0.13, earW: 0.06, tail: 'thin', tailLen: 0.1, tailAngle: 0.9, hoof: 0.03, horns: 0.16, beard: 0.08, legR: 0.026, coat: { base: '#e8e3d8' }, vocal: 'bleat', profile: GOAT_PROFILE,
    facts: ['Goats are browsers: they prefer leaves and shrubs to grass.', 'Their pupils are horizontal rectangles, giving wide vision.', 'Curious and social; they are kept in pairs or more.'] },
  rabbit: { kind: 'rabbit', species: 'rabbit', breed: 'Rabbit', sh: 0.19, len: 0.3, cdR: 0.72, neckUp: 0.6, neckLen: 0.04, headLen: 0.09, headW: 0.075, headH: 0.07, snout: 0.035, snoutW: 0.045, ear: 'rabbit', earLen: 0.11, earW: 0.045, earX: 0.15, earY: 0.45, tail: 'puff', tailLen: 0.03, tailR: 0.016, legR: 0.012, legH: [0.42, 0.3, 0.28], pawW: 1.2, coat: { base: '#e9e5de', pattern: 'patches', a: '#6a625a' }, vocal: 'none', profile: SMALL_PROFILE,
    facts: ['Rabbits need hay as most of their diet, plus fresh greens.', 'Their teeth grow all their life and are worn down by chewing hay.', 'Thumping a hind foot is a warning signal.'] },
  guineapig: { kind: 'guineapig', species: 'guinea pig', breed: 'Guinea pig', sh: 0.1, len: 0.24, cdR: 0.85, neckUp: 0.3, neckLen: 0.02, headLen: 0.08, headW: 0.07, headH: 0.065, snout: 0.03, snoutW: 0.05, ear: 'small', earLen: 0.018, earW: 0.022, tail: 'none', legR: 0.009, coat: { base: '#e8dcc8', pattern: 'patches', a: '#8a4a22', b: '#2a2420' }, vocal: 'wheek', profile: { ...SMALL_PROFILE, foods: ['hay', 'greens', 'carrot'] },
    facts: ['From the Andes of South America; not related to pigs.', 'Cannot make their own vitamin C — they need fresh greens daily.', 'They "wheek" loudly when they expect food.'] },
  squirrel: { kind: 'squirrel', species: 'squirrel', breed: 'Indian palm squirrel', sh: 0.07, len: 0.15, cdR: 0.6, neckUp: 0.5, neckLen: 0.02, headLen: 0.05, headW: 0.035, headH: 0.035, snout: 0.02, snoutW: 0.02, ear: 'small', earLen: 0.012, earW: 0.012, tail: 'fluffy', tailLen: 0.16, tailR: 0.008, tailAngle: 1.0, tailCurl: 0.25, legR: 0.006, coat: { base: '#7d6a55', pattern: 'stripes3', b: '#e6dcc4', c: '#cdbb9a' }, vocal: 'chirp', profile: { ...SMALL_PROFILE, foods: [], flightDist: 3, trustNeeded: 2 },
    facts: ['Common across Pakistan and India; three pale stripes run down its back.', 'Eats seeds, fruit and flower nectar; important for pollination of some trees.', 'Makes a sharp "chip-chip" alarm call.'] },
  tortoise: { kind: 'tortoise', species: 'tortoise', breed: 'Indian star tortoise', sh: 0.13, len: 0.24, cdR: 0.8, bw: 0.18, neckUp: 0.25, neckLen: 0.05, headLen: 0.045, headW: 0.035, headH: 0.03, snout: 0.015, snoutW: 0.025, ear: 'none', tail: 'thin', tailLen: 0.03, tailR: 0.008, legR: 0.012, legX: 0.48, shell: true, coat: { base: '#b9a25a', pattern: 'star', a: '#2a2218', b: '#e8c75a' }, vocal: 'none', lieDepth: 0.3, profile: { ...SMALL_PROFILE, foods: ['greens'], flightDist: 0.5, trustNeeded: 0, trustToPet: 0.1, tolerance: 2 },
    facts: ['Found in dry scrub of India, Sri Lanka and south-east Pakistan.', 'Each shell plate has a yellow star pattern that breaks up its outline.', 'A protected species: never take one from the wild.'] },
};

/** Behaviour profile for a breed spec. */
export function profileFor(spec) { return makeProfile(spec.profile || {}); }

export const FOOD_FOR = {
  horse: ['carrot', 'hay'], rabbit: ['carrot', 'hay'], goat: ['carrot', 'hay'], 'guinea pig': ['hay', 'greens'],
  deer: ['pellets'], dog: ['treat'], duck: ['grain', 'lettuce'], swan: ['grain', 'lettuce'], parrot: ['seed'], tortoise: ['greens'],
};
export const FOOD_ICON = { carrot: '🥕', hay: '🌾', seed: '🌻', grain: '🌾', lettuce: '🥬', pellets: '🟤', treat: '🦴', greens: '🥬' };
