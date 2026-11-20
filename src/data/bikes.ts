export const CATEGORIES = ['sport', 'naked', 'cruiser', 'adventure', 'touring'] as const
export type Category = (typeof CATEGORIES)[number]

export const CATEGORY_INFO: Record<Category, { label: string; blurb: string }> = {
  sport: { label: 'Sport', blurb: 'Mostly straight roads with fewer turns and clean pavement. No gravel.' },
  naked: { label: 'Naked', blurb: 'Roads with lots of turns and some scenery mixed in.' },
  cruiser: { label: 'Cruiser', blurb: 'Smooth, scenic, relaxed roads.' },
  adventure: { label: 'Adventure', blurb: 'Scenery first. Gravel is welcome.' },
  touring: { label: 'Touring', blurb: 'Long scenic miles on good pavement.' },
}

export interface Bike {
  id: string
  make: string
  model: string
  category: Category
}

const list: Array<[string, string, Category]> = [
  ['Kawasaki', 'Ninja ZX-6R', 'sport'],
  ['Kawasaki', 'Ninja ZX-10R', 'sport'],
  ['Kawasaki', 'Ninja 400', 'sport'],
  ['Kawasaki', 'Ninja 650', 'sport'],
  ['Yamaha', 'YZF-R6', 'sport'],
  ['Yamaha', 'YZF-R1', 'sport'],
  ['Yamaha', 'YZF-R7', 'sport'],
  ['Yamaha', 'YZF-R3', 'sport'],
  ['Honda', 'CBR600RR', 'sport'],
  ['Honda', 'CBR1000RR-R', 'sport'],
  ['Honda', 'CBR650R', 'sport'],
  ['Honda', 'CBR500R', 'sport'],
  ['Suzuki', 'GSX-R600', 'sport'],
  ['Suzuki', 'GSX-R750', 'sport'],
  ['Suzuki', 'GSX-R1000', 'sport'],
  ['Ducati', 'Panigale V2', 'sport'],
  ['Ducati', 'Panigale V4', 'sport'],
  ['BMW', 'S 1000 RR', 'sport'],
  ['Aprilia', 'RS 660', 'sport'],
  ['Aprilia', 'RSV4', 'sport'],
  ['Triumph', 'Daytona 660', 'sport'],
  ['Kawasaki', 'Z900', 'naked'],
  ['Kawasaki', 'Z650', 'naked'],
  ['Yamaha', 'MT-07', 'naked'],
  ['Yamaha', 'MT-09', 'naked'],
  ['Yamaha', 'MT-10', 'naked'],
  ['Honda', 'CB650R', 'naked'],
  ['Honda', 'CB750 Hornet', 'naked'],
  ['Suzuki', 'GSX-8S', 'naked'],
  ['Suzuki', 'SV650', 'naked'],
  ['Ducati', 'Monster', 'naked'],
  ['Ducati', 'Streetfighter V4', 'naked'],
  ['KTM', '390 Duke', 'naked'],
  ['KTM', '990 Duke', 'naked'],
  ['KTM', '1390 Super Duke R', 'naked'],
  ['Triumph', 'Street Triple 765', 'naked'],
  ['Triumph', 'Speed Triple 1200', 'naked'],
  ['BMW', 'S 1000 R', 'naked'],
  ['Aprilia', 'Tuono V4', 'naked'],
  ['Harley-Davidson', 'Fat Boy', 'cruiser'],
  ['Harley-Davidson', 'Low Rider S', 'cruiser'],
  ['Harley-Davidson', 'Sportster S', 'cruiser'],
  ['Harley-Davidson', 'Nightster', 'cruiser'],
  ['Honda', 'Rebel 500', 'cruiser'],
  ['Honda', 'Rebel 1100', 'cruiser'],
  ['Honda', 'Shadow Phantom', 'cruiser'],
  ['Kawasaki', 'Vulcan S', 'cruiser'],
  ['Yamaha', 'Bolt R-Spec', 'cruiser'],
  ['Indian', 'Scout', 'cruiser'],
  ['Indian', 'Chief', 'cruiser'],
  ['Triumph', 'Bonneville Bobber', 'cruiser'],
  ['Suzuki', 'Boulevard M109R', 'cruiser'],
  ['KTM', '390 Adventure', 'adventure'],
  ['KTM', '890 Adventure', 'adventure'],
  ['KTM', '1290 Super Adventure', 'adventure'],
  ['BMW', 'R 1300 GS', 'adventure'],
  ['BMW', 'F 900 GS', 'adventure'],
  ['Honda', 'Africa Twin', 'adventure'],
  ['Honda', 'Transalp', 'adventure'],
  ['Yamaha', 'Ténéré 700', 'adventure'],
  ['Kawasaki', 'KLR 650', 'adventure'],
  ['Suzuki', 'V-Strom 650', 'adventure'],
  ['Suzuki', 'V-Strom 800DE', 'adventure'],
  ['Triumph', 'Tiger 900', 'adventure'],
  ['Harley-Davidson', 'Pan America', 'adventure'],
  ['Royal Enfield', 'Himalayan 450', 'adventure'],
  ['Harley-Davidson', 'Street Glide', 'touring'],
  ['Harley-Davidson', 'Road Glide', 'touring'],
  ['Harley-Davidson', 'Road King', 'touring'],
  ['Indian', 'Chieftain', 'touring'],
  ['Indian', 'Roadmaster', 'touring'],
  ['Honda', 'Gold Wing', 'touring'],
  ['BMW', 'R 1250 RT', 'touring'],
  ['BMW', 'K 1600 GT', 'touring'],
  ['Yamaha', 'Tracer 9 GT', 'touring'],
  ['Kawasaki', 'Versys 650', 'touring'],
  ['Kawasaki', 'Ninja 1000SX', 'touring'],
]

export const BIKES: Bike[] = list.map(([make, model, category]) => ({
  id: `${make}-${model}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
  make,
  model,
  category,
}))

export function findBike(id: string | undefined | null): Bike | undefined {
  if (!id) return undefined
  return BIKES.find((b) => b.id === id)
}

export function searchBikes(query: string): Bike[] {
  const q = query.trim().toLowerCase().replace(/[\s-]+/g, '')
  if (!q) return BIKES
  return BIKES.filter((b) => `${b.make}${b.model}`.toLowerCase().replace(/[\s-]+/g, '').includes(q))
}

export function isCategory(value: unknown): value is Category {
  return typeof value === 'string' && (CATEGORIES as readonly string[]).includes(value)
}
