// Which picture goes with which starter card. Files are in public/places, sources in CREDITS.txt.
// Every line here was checked by eye against the card. No line means the card shows no photo, which is better than a wrong one.
import type { CardType } from './types.ts'
const map = (t: string) => new Map(t.trim().split('\n').flatMap(l => { const [slug, keys] = l.split(': '); return keys!.split(', ').map(k => [k, slug!.trim()] as const) }))

/** "What is being reviewed": by the answer. Only shown once the answer is revealed. */
const ANSWER = map(`
campsite: pop-up tent, campsite
alarmclock: alarm clock
beach: the sea
headtorch: head torch
carousel: carousel
robotvacuum: robot vacuum
lighthouse: lighthouse
airbed: airbed
gnome: garden gnome
library: library
candle: scented candle
maze: hedge maze
washingmachine: washing machine
zoo: the zoo
satnav: sat nav
windchimes: wind chimes
eggtimer: egg timer
boat: canal boat trip
pool: swimming pool
bootcamp: boot camp
ruin: castle ruins
themepark: roller coaster, theme park ride
dentist: dentist
llama: llama farm
cat: stray cat
cinema: arthouse film
bowling: bowling alley
pier: seaside pier
busstop: bus stop
sandwich: funeral tea
escape: escape room
hottub: hot tub
robe: dressing gown
golf: crazy golf
mic: open mic night
icerink: ice rink
hair: hairdresser
spa: massage
supermarket: supermarket middle aisle
weddingcake: wedding venue
aquarium: aquarium
magic: magic show
cream: face cream
bouncy: bouncy castle
fortune: fortune teller
sofa: sofa showroom
nightclub: nightclub
dog: dog groomer
hamster: hamster
barstool: bar stool
cathedral: cathedral
plane: budget flight
kitten: kitten
scarecrow: scarecrow
quarry: quarry tour
toaster: toaster
origami: origami kit
wetsuit: wetsuit
parrot: parrot
yoga: yoga class
waterslide: water slide
cheese: cheese museum
aftershave: aftershave
donkey: beach donkey
tattoo: tattoo
rollerskates: roller skates
clarinet: clarinet
strawberry: strawberry picking
fence: electric fence
painter: portrait artist
tower: observation tower
jigsaw: charity shop jigsaw
garage: car garage`)

/** "Guess the real review": by the thing everyone writes about. */
const THING = map(`
bagpipes: A set of bagpipes
toothbrush: An electric toothbrush
stonehenge: Stonehenge
treadmill: A treadmill
trampoline: A trampoline
chilli: A jar of extra hot chilli sauce
parachute: A bargain parachute jump
cactus: A cactus
mic: A karaoke machine
dog: A spa day for dogs
motel: A budget hotel by the motorway
guesthouse: A seaside guest house
campsite: A campsite in a field
caravan: A holiday caravan
pub: A gastropub, A traditional English pub
restaurant: A very posh restaurant
cafe: A coffee shop full of laptops
chippy: A chip shop
kebab: A late night kebab shop
pizza: A pizza takeaway
burger: A gourmet burger bar
curry: A curry house
buffet: An all you can eat buffet
dumbbells: A gym in January
pool: A public swimming pool
spa: A luxury spa
barber: A barber shop
dentist: A dentist
zoo: A zoo in the rain
goat: A petting farm
aquarium: An aquarium
castle: A medieval castle
mower: A museum of lawnmowers
golf: A crazy golf course
bowling: A bowling alley
karaoke: A karaoke bar
themepark: A theme park in August
haunted: A haunted house attraction
maze: A hedge maze
pier: A seaside pier
beach: A pebble beach
carwash: An automatic car wash
bus: A rail replacement bus
train: A railway station
plane: A budget airline
taxi: A taxi firm
weddingcake: A wedding venue
library: A library
cinema: A cinema
checkout: A supermarket self checkout
garden: A garden centre
nightclub: A nightclub
lighthouse: A lighthouse tour
boat: A canal boat holiday
icerink: An ice rink
donkey: A donkey ride on the beach
bouncy: A bouncy castle for hire
tattoo: A tattoo studio
vet: A vet
garage: A car repair garage
sofa: A sofa showroom
cathedral: A cathedral
haggis: Butcher's own haggis
slippers: A pair of novelty slippers
wine: A home wine making kit
escape: An escape room
yoga: A yoga retreat
singingfish: A singing fish for the wall`)

/** Fill in the blank and Reply to the review: by the place under the review. */
const PLACE = map(`
hotel: A seaside hotel, A luxury hotel, A city hotel, A boutique hotel
motel: A budget hotel
guesthouse: A guest house, A bed and breakfast
steak: A steakhouse
restaurant: An Italian restaurant, A riverside restaurant, A bistro, A family restaurant, A restaurant
tapas: A tapas bar
taxi: A taxi firm
hair: A hair salon, A hairdresser
cafe: A cafe, A coffee shop
scone: A tea room
caravan: A holiday park
pub: A pub, A country pub
dentist: A dental surgery, A dentist
magic: A children's entertainer
pizza: A takeaway, A pizza place, A pizza delivery firm, A pizza takeaway
spa: A spa
yoga: A yoga studio
parcel: A courier company
pool: A swimming pool, A leisure centre
weddingcake: A bakery, A wedding DJ, A wedding venue
museum: A local museum
chippy: A chip shop, A fish and chip shop
kebab: A kebab shop
burger: A burger bar, A burger van
curry: A curry house
buffet: A buffet restaurant
dumbbells: A gym
barber: A barber shop
lion: A zoo, A safari park
goat: A petting farm
aquarium: An aquarium
castle: A castle
ruin: A ruined castle
golf: A crazy golf course
golfclub: A golf club
bowling: A bowling alley
karaoke: A karaoke bar
themepark: A theme park
haunted: A haunted house
maze: A hedge maze, A stately home
pier: A seaside pier
campsite: A campsite
carwash: A car wash
bus: A bus company
busstation: A bus station
train: A train company
plane: An airline
library: A library
cinema: A cinema
supermarket: A supermarket delivery
checkout: A supermarket
garden: A garden centre
giftshop: A gift shop
nightclub: A nightclub
lighthouse: A lighthouse
boat: A canal boat trip, A canal boat hire firm
icerink: An ice rink
donkey: A donkey ride, A beach donkey ride
tattoo: A tattoo parlour, A tattoo studio
vet: A vet
garage: A car garage
sofa: A furniture showroom, A furniture shop
bouncy: A bouncy castle hire firm, A party hire company
butcher: A butcher
plumber: A plumber
fortune: A psychic
paint: A decorating firm`)
/** Cards that name something better than the place does. */
const WORDS: [RegExp, string][] = [[/penguin/, 'penguin'], [/monkey/, 'monkey'], [/pony/, 'pony'], [/log flume/, 'logflume'], [/^The haunted house/, 'haunted'], [/seagull/, 'gull'], [/A gull took/, 'gull'], [/suitcase|luggage/, 'luggage'], [/the cat and/, 'cat'], [/^The gym was/, 'treadmill'], [/^The breakfast was/, 'breakfast'], [/lasagne/, 'lasagne'], [/^(The|My) soup/, 'soup'], [/bread roll/, 'breadroll']]

export const photoFor = (type: CardType, c: { prompt: string; answer: string; context?: string }) => {
  const slug = type === 'reviewed' ? ANSWER.get(c.answer) : type === 'write' ? THING.get(c.prompt) : WORDS.find(([w]) => w.test(c.prompt))?.[1] ?? PLACE.get(c.context ?? '')
  return slug && `/places/${slug}.jpg`
}
export const SLUGS = [...new Set([ANSWER, THING, PLACE].flatMap(m => [...m.values()]).concat(WORDS.map(w => w[1])))]
export const KEYS = { ANSWER: [...ANSWER.keys()], THING: [...THING.keys()], PLACE: [...PLACE.keys()] }
