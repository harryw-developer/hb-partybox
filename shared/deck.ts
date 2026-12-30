import { BLANK, MANAGER, REVIEWED, WRITE } from './deck2.ts'
import type { Card, CardType } from './types.ts'
// Starter deck: written for Partybox in the style of one-star reviews. These are NOT quotes from real people.
// Real ones come from the Google reviews tab or the host's own cards.
const d: Record<CardType, [string, string, string?][]> = {
  reviewed: [
    ['Bought this so I could relax. Took four of us to get it out of the bag and it has never gone back in.', 'pop-up tent'],
    ['Woke the whole street at 4am and then refused to do it again at 7, when I actually needed it.', 'alarm clock'],
    ['Much wetter than it looks in the pictures.', 'the sea'],
    ['My husband has not stopped wearing it. I would like to return it, and possibly him.', 'head torch'],
    ['Went round and round for ten minutes and ended up exactly where we started. £8 each.', 'carousel'],
    ['Does what it says but my cat now thinks she is in charge of it.', 'robot vacuum'],
    ['Too many steps. No lift. View was mostly of other people who had also climbed up.', 'lighthouse'],
    ['Arrived flat. Was told that is normal. Spent my birthday blowing.', 'airbed'],
    ['It just stares at me. The children are frightened and so am I.', 'garden gnome'],
    ['Very quiet, nobody would talk to me, and I was told off for eating crisps.', 'library'],
    ['The instructions said two people, one hour. We are now on day three and no longer speaking.', 'flat-pack wardrobe'],
    ['Lovely smell but it did not fill me up at all.', 'scented candle'],
    ['Lost it on the first day. Turns out it is very good at its job.', 'camouflage jacket'],
    ['I got to the middle and there was nothing there. Then I had to do it all again to leave.', 'hedge maze'],
    ['Shrunk my jumper, ate three socks and now it hums at night.', 'washing machine'],
    ['They were all asleep. I did not pay £22 to watch something sleep, I have a teenager.', 'the zoo'],
    ['Sat in it once, could not get out, had to ring my sister.', 'beanbag'],
    ['Told me to turn left into a river. Said it very politely.', 'sat nav'],
    ['Far too loud and now next door has bought a bigger one.', 'wind chimes'],
    ['Broke on the very first egg.', 'egg timer'],
  ],
  blank: [
    ['The room was lovely apart from the ____ in the bath.', 'seagull', 'A seaside hotel'],
    ['I asked for it well done and it arrived ____.', 'frozen', 'A steakhouse'],
    ['The driver spent the whole journey talking about his ____.', 'divorce', 'A taxi firm'],
    ['My haircut makes me look like a ____.', 'mushroom', 'A hair salon'],
    ['Would have been five stars but the waiter ____ at my nan.', 'winked', 'An Italian restaurant'],
    ['The soup tasted of ____.', 'pennies', 'A cafe'],
    ['Staff were friendly but the swimming pool was full of ____.', 'leaves', 'A holiday park'],
    ['We asked for a quiet table and were seated next to a ____.', 'karaoke machine', 'A pub'],
    ['The dentist hummed ____ the entire time.', 'the Jaws theme', 'A dental surgery'],
    ['Instead of a sea view we had a view of ____.', 'the bins', 'A guest house'],
    ['The magician could not find my card or his ____.', 'rabbit', "A children's entertainer"],
    ['I left with fewer ____ than I arrived with.', 'eyebrows', 'A beauty salon'],
    ['The pizza was so hard we used it as a ____.', 'doorstop', 'A takeaway'],
    ['Came for a massage, left with a ____.', 'limp', 'A spa'],
    ['The yoga teacher told me I bend like a ____.', 'fridge', 'A yoga studio'],
    ['The tour guide got us lost and then started ____.', 'crying', 'A walking tour'],
    ['They delivered my parcel to a ____.', 'hedge', 'A courier company'],
    ['The gym was fine until somebody brought in a ____.', 'horse', 'A leisure centre'],
    ['Our wedding cake was shaped like a ____.', 'shoe', 'A bakery'],
    ['The museum was mostly ____.', 'spoons', 'A local museum'],
  ],
  write: [
    ['A set of bagpipes', 'Bought for my son. Biggest mistake of my life. We are moving house and not telling him.'],
    ['A see-through shower curtain', 'Does not hide anything. Guests have stopped visiting.'],
    ['An electric toothbrush', 'So powerful it repainted the bathroom mirror. Teeth about the same.'],
    ['Stonehenge', 'Nobody has finished it. Come back when there is a roof.'],
    ['A treadmill', 'Excellent clothes horse. No idea what the buttons do.'],
    ['A trampoline', 'What goes up came down in next door’s pond.'],
    ['A jar of extra hot chilli sauce', 'I could hear colours. My lips have only just come back.'],
    ['A self-help book about patience', 'Took far too long to get to the point.'],
    ['A pair of white trousers', 'Lasted eleven minutes. There was not even any gravy nearby.'],
    ['A ghost tour', 'No ghosts. One of the guests was quite pale but he said he was from Hull.'],
    ['A bargain parachute jump', 'The instructor said it was his first time too. Landing was not where advertised.'],
    ['An inflatable hot tub', 'It is a cold paddling pool with a plug. The hedgehog likes it.'],
    ['A cactus', 'Watered it, sang to it, hugged it. Only one of those was a mistake.'],
    ['A karaoke machine', 'Works perfectly. That is the problem.'],
    ['A spa day for dogs', 'My dog came back smelling better than me and will not make eye contact.'],
  ],
  manager: [
    ['The lasagne was stone cold and there was a plaster in it.', 'We are sorry about the temperature. The plaster was a one-off and has been returned to its owner.', 'A family restaurant'],
    ['There was a pigeon in our room for the entire stay.', 'Gerald has been a guest here for six years and has asked us to say he found you noisy.', 'A city hotel'],
    ['I waited two hours for a burger.', 'You were in the furniture shop next door, sir. We did try waving.', 'A burger bar'],
    ['My hair has gone green.', 'We remember you. You brought a photograph of a parrot.', 'A hairdresser'],
    ['The bouncy castle did not bounce.', 'You had put it up on its side. It was a bouncy wall by that point.', 'A party hire company'],
    ['The staff laughed at my golf swing.', 'We have watched the footage again and we stand by the staff.', 'A golf club'],
    ['The haunted house was not scary at all.', 'That is strange, as we have been closed since March. Who let you in?', 'A theme park'],
    ['Your swimming pool is far too wet.', 'Thank you for the feedback. We have passed this on to the water.', 'A leisure centre'],
    ['My steak was so tough I could not cut it.', 'That was the coaster. Your steak is still here if you want it.', 'A steakhouse'],
    ['The taxi driver sang all the way to the airport.', 'He came third in a regional competition, and most people tip extra.', 'A taxi firm'],
  ],
}
const more: Record<CardType, string> = { reviewed: REVIEWED, blank: BLANK, write: WRITE, manager: MANAGER }
/** Pictures we have in public/places. Cards about anywhere else simply show no photo. */
const HAVE = new Set('beach burger cafe campsite caravan chippy curry guesthouse hotel pizza pool restaurant pub spa cathedral'.split(' ')), SAME: Record<string, string> = { donkey: 'beach', buffet: 'restaurant' }
const photo = (k?: string) => { const n = k && (SAME[k] ?? k); return n && HAVE.has(n) ? `/places/${n}.jpg` : undefined }
/** Photos for the first batch of cards, by position. */
const pics: Partial<Record<CardType, Record<number, string>>> = {
  reviewed: { 2: 'beach', 4: 'themepark', 6: 'lighthouse', 9: 'library', 13: 'maze', 15: 'zoo' },
  blank: { 0: 'hotel', 1: 'restaurant', 2: 'taxi', 3: 'hair', 4: 'restaurant', 5: 'cafe', 6: 'caravan', 7: 'pub', 8: 'dentist', 9: 'guesthouse', 12: 'pizza', 13: 'spa', 17: 'gym', 19: 'museum' },
  write: { 3: 'stonehenge' },
  manager: { 0: 'restaurant', 1: 'hotel', 2: 'burger', 3: 'hair', 4: 'bouncy', 5: 'golf', 6: 'haunted', 7: 'pool', 8: 'restaurant', 9: 'taxi' },
}
// Invented reviewers, so a starter card looks like any other review on screen.
const FIRST = 'Brenda,Keith,Janice,Colin,Maureen,Trevor,Sheila,Nigel,Denise,Barry,Pauline,Graham,Lorraine,Derek,Yvonne,Clive,Beryl,Roger,Glenda,Malcolm,Tina,Dougie,Hilary,Norman,Bev,Gordon,Wendy,Len,Carole,Vince'.split(','), LAST = 'ABCDFGHJLMPRSTW'
const WHEN = ['a week ago', '3 weeks ago', 'a month ago', '4 months ago', 'a year ago', '2 years ago', '6 years ago']
export const DECK: Card[] = (Object.keys(d) as CardType[]).flatMap(type => {
  const old = d[type].map(([prompt, answer, context], i) => ({ prompt, answer, context, photo: pics[type]?.[i] }))
  const add = more[type].trim().split('\n').map(l => { const x = l.split('|'); return type === 'reviewed' || type === 'write' ? { prompt: x[0]!, answer: x[1]!, context: undefined, photo: x[2] } : { prompt: x[0]!, answer: x[1]!, context: x[2], photo: x[3] } })
  return [...old, ...add].map((c, i): Card => { const n = i * 7 + type.length * 11; return { id: `s-${type}-${i}`, type, prompt: c.prompt, answer: c.answer, context: c.context, photo: photo(c.photo), source: { kind: 'original', author: `${FIRST[n % FIRST.length]} ${LAST[(n * 3 + i) % LAST.length]}`, when: WHEN[n % WHEN.length], stars: 1 } } })
})
