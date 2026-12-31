// The city: districts, places to rent, kinds of business, suppliers and events. Used by the server and the page.
export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], SHIFTS = ['Morning', 'Afternoon', 'Evening'], SEG = ['fam', 'off', 'stu', 'tou'], WHO = { fam: 'Families', off: 'Office workers', stu: 'Students', tou: 'Tourists' };
// People passing in each shift, how busy weekends are, who they are, and how dear the rent is
export const DISTRICTS = [
  { name: 'Ang Mo Kio', foot: [900, 800, 950], end: 1.1, mix: { fam: .6, off: .1, stu: .3, tou: 0 }, rent: 1 },
  { name: 'Tampines', foot: [900, 950, 1150], end: 1.25, mix: { fam: .6, off: .15, stu: .25, tou: 0 }, rent: 1.2 },
  { name: 'Jurong East', foot: [1000, 1050, 1250], end: 1.25, mix: { fam: .45, off: .25, stu: .3, tou: 0 }, rent: 1.35 },
  { name: 'Tiong Bahru', foot: [850, 900, 850], end: 1.45, mix: { fam: .35, off: .35, stu: .1, tou: .2 }, rent: 1.3 },
  { name: 'Chinatown', foot: [950, 1200, 1250], end: 1.2, mix: { fam: .25, off: .25, stu: .1, tou: .4 }, rent: 1.7 },
  { name: 'Bugis', foot: [900, 1300, 1500], end: 1.3, mix: { fam: .1, off: .15, stu: .45, tou: .3 }, rent: 2 },
  { name: 'Raffles Place', foot: [1900, 1800, 800], end: .3, mix: { fam: 0, off: .85, stu: 0, tou: .15 }, rent: 2.3 },
  { name: 'Orchard', foot: [1100, 1900, 2100], end: 1.4, mix: { fam: .2, off: .2, stu: .2, tou: .4 }, rent: 3 }];
export const SIZES = [{ name: 'Small', rent: 70, draw: 1, crew: 2, shelf: 700, cost: 1 }, { name: 'Medium', rent: 150, draw: 1.45, crew: 4, shelf: 1600, cost: 1.9 }, { name: 'Large', rent: 300, draw: 2.2, crew: 8, shelf: 3600, cost: 3.4 }];
// Four places in each district: [size, how good the spot is]
const SPOTS = [[0, .75], [0, 1], [1, 1], [2, 1.1]], STREET = ['Back lane', 'Corner', 'Main road', 'By the MRT'];
export const UNITS = DISTRICTS.flatMap((d, k) => SPOTS.map(([size, spot], j) => ({ id: k * 4 + j, d: k, size, spot, name: STREET[j], rent: Math.round(d.rent * SIZES[size].rent * (.5 + spot / 2) / 5) * 5 })));
// want: the share of each group who would like to buy. time: morning, afternoon, evening (0 = it never opens then). speed: customers one average worker serves in a shift.
// Items: name, cost, usual price, how many of ten customers want it, and days it stays fresh (0 = it keeps; -1 = a service, no stock)
export const TYPES = [
  { key: 'kopi', name: 'Kopi shop', setup: 6000, col: '#8c5a35', want: { fam: .11, off: .2, stu: .07, tou: .09 }, time: [1.55, 1.05, 0], speed: 270, bulk: 2.2, items: [['Kopi', .6, 2.3, 9, 0], ['Kaya toast', 1, 3.6, 5, 3]] },
  { key: 'tea', name: 'Bubble tea', setup: 8000, col: '#b07ab8', want: { fam: .07, off: .1, stu: .22, tou: .08 }, time: [0, 1.4, 1.4], speed: 130, items: [['Milk tea', 1.3, 4.4, 7, 0], ['Fruit tea', 1.5, 4.8, 4, 3]] },
  { key: 'bake', name: 'Bakery', setup: 9000, col: '#d99a3d', want: { fam: .17, off: .15, stu: .09, tou: .09 }, time: [1.6, 1.15, 0], speed: 170, bulk: 1.4, items: [['Buns', .8, 2.7, 10, 2], ['Cakes', 6, 17.5, 2, 3]] },
  { key: 'rice', name: 'Chicken rice', setup: 11000, col: '#c9543f', want: { fam: .12, off: .19, stu: .13, tou: .1 }, time: [0, 1.4, 1.15], speed: 165, bulk: 1.4, items: [['Chicken rice', 2.1, 6.2, 9, 2], ['Soup', .5, 2.2, 4, 2]] },
  { key: 'mart', name: 'Minimart', setup: 12000, col: '#2f7fb8', want: { fam: .15, off: .1, stu: .12, tou: .08 }, time: [.9, .9, 1.2], speed: 125, bulk: 2.5, items: [['Snacks', 1.2, 3.2, 7, 0], ['Drinks', .7, 2.1, 8, 0], ['Household', 4, 8.6, 3, 0]] },
  { key: 'flower', name: 'Florist', setup: 12000, col: '#d65a86', want: { fam: .036, off: .039, stu: .017, tou: .017 }, time: [1.3, 1.4, 0], speed: 37, items: [['Bouquets', 14, 38, 6, 3], ['Pot plants', 7, 18, 5, 0]] },
  { key: 'phone', name: 'Phone shop', setup: 16000, col: '#475a9c', want: { fam: .015, off: .019, stu: .023, tou: .017 }, time: [0, 1.35, 1.4], speed: 35, items: [['Cases', 4, 15, 7, 0], ['Chargers', 9, 26, 5, 0], ['Repairs', 22, 75, 2, -1]] },
  { key: 'dress', name: 'Fashion shop', setup: 22000, col: '#1c8a7a', want: { fam: .028, off: .025, stu: .031, tou: .037 }, time: [0, 1.35, 1.45], speed: 40, items: [['Tops', 9, 26, 7, 0], ['Dresses', 19, 55, 4, 0]] },
  { key: 'hair', name: 'Hair salon', setup: 13000, col: '#7a5fc0', want: { fam: .03, off: .03, stu: .02, tou: .005 }, time: [0, 1.3, 1.4], speed: 15, items: [['Haircut', 3, 28, 9, -1], ['Colouring', 18, 95, 2, -1]] },
  { key: 'tutor', name: 'Tuition centre', setup: 20000, col: '#3b8f4d', want: { fam: .045, off: 0, stu: .05, tou: 0 }, time: [0, 1.3, 1.6], speed: 27, items: [['Lessons', 4, 32, 9, -1], ['Workbooks', 6, 16, 3, 0]] }];
// cost: compared with the usual price. days: until it arrives. to: where it can deliver
export const SUPPLIERS = { cash: { name: 'Cash and carry', cost: 1, days: 0, fee: 25, min: 0, note: 'Arrives at once' }, whole: { name: 'Wholesaler', cost: .84, days: 1, fee: 0, min: 200, note: 'Arrives tomorrow' }, port: { name: 'Importer', cost: .64, days: 4, fee: 150, min: 2500, note: 'Takes four days, to your warehouse only' } };
export const STORES = [null, { name: 'Small warehouse', rent: 140, room: 6000 }, { name: 'Medium warehouse', rent: 300, room: 16000 }, { name: 'Large warehouse', rent: 620, room: 45000 }];
export const VAN = { price: 9000, load: 900, day: 95 }, OFFICE = 130, TEAM = { buyer: { name: 'Buyer', wage: 190, note: 'Sets the right stock levels for every shop each night' }, hr: { name: 'HR manager', wage: 180, note: 'Keeps staff happy, trains them and fills empty shifts' }, price: { name: 'Pricing manager', wage: 180, note: 'Adjusts prices every day' } };
export const ADS = [{ name: 'None', cost: 0, up: 0 }, { name: 'Flyers', cost: 30, up: 4 }, { name: 'Social media', cost: 90, up: 9 }, { name: 'Big campaign', cost: 260, up: 18 }];
export const RIVALS = [['Huat Holdings', '#b3452c'], ['Lion Street Retail', '#2c6e8f'], ['Auntie May Group', '#96578a'], ['Bayfront Ventures', '#4d7a3a']];
export const FIRST = ['Mei', 'Ravi', 'Siti', 'Jun', 'Farah', 'Kumar', 'Hui Min', 'Daniel', 'Aisyah', 'Wei', 'Priya', 'Amir', 'Li Ting', 'Marcus', 'Nadia', 'Jia', 'Suresh', 'Grace', 'Hafiz', 'Xin Yi'];
export const WEATHER = { sun: { name: 'Sunny', foot: 1.05 }, cloud: { name: 'Cloudy', foot: 1 }, rain: { name: 'Rain', foot: .82 }, storm: { name: 'Thunderstorm', foot: .65 } };
export const NEWS = [
  { text: 'School holidays this week. More students and families are out.', days: 7, seg: { stu: 1.35, fam: 1.15 } }, { text: 'A big race is in town. Tourists fill the city.', days: 3, seg: { tou: 1.7 } }, { text: 'Exam season. Students are staying in.', days: 7, seg: { stu: .7 } },
  { text: 'Bonus season for office workers.', days: 6, seg: { off: 1.3 } }, { text: 'Hazy skies. Fewer people are going out.', days: 4, seg: { fam: .8, off: .92, stu: .88, tou: .75 } }, { text: 'A long weekend is coming. Many are travelling.', days: 3, seg: { fam: .85, off: .8 } }, { text: 'Great Singapore weather for shopping. Everyone is out.', days: 4, seg: { fam: 1.15, off: 1.1, stu: 1.15, tou: 1.2 } }];
// Things that need a decision: [text, [choice, what it does], [choice, what it does]]
export const ASKS = [
  ['The air conditioner at {shop} has broken down.', ['Fix it now for S$700', { cash: -700 }], ['Use fans for now', { cond: -25, rep: -6 }]], ['A food blogger wants a free sample from {shop}.', ['Give a generous one, S$150', { cash: -150, aware: 22 }], ['Say no politely', {}]],
  ['A pipe leaks at {shop}.', ['Call a plumber, S$400', { cash: -400 }], ['Put a bucket under it', { cond: -18 }]], ['{staff} asks for a pay rise.', ['Agree to 8% more', { raise: 1 }], ['Not now', { morale: -18 }]],
  ['The community club wants a sponsor. Your name goes on the banner.', ['Give S$500', { cash: -500, all: 8 }], ['Maybe next year', {}]], ['A customer at {shop} is unhappy and wants a refund.', ['Refund S$60 and say sorry', { cash: -60, rep: 3 }], ['Refuse', { rep: -7 }]],
  ['{staff} has a family matter and needs cash early.', ['Give an advance of S$200', { cash: -200, morale: 25 }], ['Say it isn’t possible', { morale: -12 }]]];
// Your own life. Needs run from 0 to 100 and fall every day
export const NEEDS = { food: 'Food', rest: 'Rest', social: 'Friends', fun: 'Fun' };
export const MEALS = [{ name: 'Skip meals', cost: 0, food: 0 }, { name: 'Instant noodles', cost: 4, food: 26 }, { name: 'Hawker food', cost: 16, food: 43, fun: 1 }, { name: 'Home cooking', cost: 11, food: 48, home: 1 }, { name: 'Restaurants', cost: 75, food: 58, fun: 5, social: 4 }];
export const HOMES = [{ name: 'Rented room', cost: 25 }, { name: 'HDB flat', cost: 75 }, { name: 'Condo', cost: 210 }, { name: 'Terrace house', cost: 600 }, { name: 'Sentosa villa', cost: 1600 }];
export const LIFE = { work: { name: 'Work in the shop', cost: 0, rest: -17, social: 2 }, nap: { name: 'Stay home and rest', cost: 0, rest: 22, fun: 3 }, park: { name: 'Walk at the park', cost: 0, fun: 16, social: 4, rest: -3 }, kopi: { name: 'Kopi with friends', cost: 12, social: 22, fun: 6, food: 6 }, movie: { name: 'Watch a movie', cost: 28, fun: 26, social: 6 }, sing: { name: 'Karaoke night', cost: 55, fun: 26, social: 24, rest: -10 }, family: { name: 'Family meal', cost: 40, social: 28, food: 14, fun: 5 }, net: { name: 'Business networking', cost: 120, social: 12, rest: -6, aware: 4 }, course: { name: 'Take a course', cost: 120, fun: -5, rest: -6, skill: .15 }, stay: { name: 'Staycation', cost: 380, rest: 30, fun: 34, social: 14, food: 12 } };
export const SICK = 8, BILL = 350, BOSS = 125; // when a need falls this low you fall ill; the clinic's bill; a shop manager's daily pay
// [text, reward, test]
export const GOALS = [['Open your first shop', 500, s => s.shops.length > 0], ['Hire your first worker', 300, s => s.staff.length > 0], ['Make S$500 profit in one day', 800, s => s.best >= 500], ['Keep all your needs above 60', 600, s => s.day > 3 && Object.values(s.me.needs).every(n => n > 60)], ['Reach a reputation of 70 in any shop', 1000, s => s.shops.some(x => x.rep >= 70)], ['Own three shops', 2000, s => s.shops.length >= 3], ['Run two different kinds of business', 1500, s => new Set(s.shops.map(x => x.type)).size >= 2], ['Move into an HDB flat', 800, s => s.me.home >= 1], ['Open an office and hire a manager', 2500, s => s.office && Object.values(s.team).some(Boolean)], ['Rent a warehouse and buy a van', 3000, s => s.store > 0 && s.vans > 0], ['Build a company worth S$150,000', 5000, (s, w) => w >= 150000], ['Own a shop in Orchard', 5000, s => s.shops.some(x => UNITS[x.unit].d === 7)], ['Own eight shops', 8000, s => s.shops.length >= 8], ['List on the stock exchange', 10000, s => s.stake < 1], ['Live in a Sentosa villa', 10000, s => s.me.home >= 4], ['Build a company worth S$1 million', 25000, (s, w) => w >= 1e6]];
