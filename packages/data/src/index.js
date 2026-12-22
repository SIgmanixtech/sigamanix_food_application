// Sample data used until the FastAPI backend is connected.
// Every value here is placeholder content for design and testing.

export const CATEGORIES = ['All', 'Meals', 'South Indian', 'Chinese', 'Snacks', 'Beverages'];

export const MENU = [
  { id: 'dosa', name: 'Masala Dosa', cat: 'South Indian', station: 'Dosa', price: 70, time: 8, tag: 'Crispy, with chutneys', veg: true, c1: '#E8B85C', c2: '#C2410C', sold: 96, limit: 120 },
  { id: 'thali', name: 'Veg Thali', cat: 'Meals', station: 'North Indian', price: 120, time: 12, tag: 'Rice, 2 curries, roti', veg: true, c1: '#F2D27A', c2: '#3E8E5E', sold: 54, limit: 80 },
  { id: 'biryani', name: 'Chicken Dum Biryani', cat: 'Meals', station: 'North Indian', price: 160, time: 15, tag: 'Bestseller', veg: false, c1: '#E09B3D', c2: '#8C2F1B', sold: 61, limit: 70 },
  { id: 'vbiryani', name: 'Veg Dum Biryani', cat: 'Meals', station: 'North Indian', price: 140, time: 15, tag: "Today's special", veg: true, c1: '#E8A13A', c2: '#3E8E5E', sold: 40, limit: 40 },
  { id: 'idli', name: 'Idli Vada', cat: 'South Indian', station: 'Dosa', price: 50, time: 5, tag: 'Sambar, chutney', veg: true, c1: '#F4EEDC', c2: '#D99A3E', sold: 42, limit: 80 },
  { id: 'friedrice', name: 'Veg Fried Rice', cat: 'Chinese', station: 'Chinese', price: 90, time: 10, tag: 'Wok tossed', veg: true, c1: '#EAD49A', c2: '#3E8E5E', sold: 26, limit: 50 },
  { id: 'paneer', name: 'Chilli Paneer', cat: 'Chinese', station: 'Chinese', price: 110, time: 12, tag: 'Spicy', veg: true, c1: '#C2410C', c2: '#F4EEDC', sold: 29, limit: 40 },
  { id: 'samosa', name: 'Samosa (2 pcs)', cat: 'Snacks', station: 'Snacks', price: 30, time: 2, tag: 'Fresh batch 12:30', veg: true, c1: '#D99A3E', c2: '#8C5A1B', sold: 35, limit: 100 },
  { id: 'bajji', name: 'Mirchi Bajji', cat: 'Snacks', station: 'Snacks', price: 40, time: 4, tag: 'Hyderabad favourite', veg: true, c1: '#C98B2E', c2: '#3E8E5E', sold: 22, limit: 60 },
  { id: 'chai', name: 'Masala Chai', cat: 'Beverages', station: 'Tea & Coffee', price: 15, time: 3, tag: 'Less sugar option', veg: true, c1: '#C68B59', c2: '#F4EEDC', sold: 88, limit: 300 },
  { id: 'coffee', name: 'Filter Coffee', cat: 'Beverages', station: 'Tea & Coffee', price: 25, time: 3, tag: 'Strong decoction', veg: true, c1: '#7A4E2D', c2: '#E8D3B5', sold: 47, limit: 200 },
  { id: 'lime', name: 'Fresh Lime Soda', cat: 'Beverages', station: 'Tea & Coffee', price: 40, time: 3, tag: 'Sweet or salted', veg: true, c1: '#BFE3A8', c2: '#3E8E5E', sold: 18, limit: 80 }
];

export const SPECIAL_ID = 'vbiryani';

export const OPTIONS = {
  spice: ['No spice', 'Mild', 'Medium', 'Andhra hot'],
  sizes: [{ id: 'regular', label: 'Regular', extra: 0 }, { id: 'large', label: 'Large', extra: 30 }],
  addons: [{ id: 'chutney', label: 'Extra chutney', price: 10 }, { id: 'ghee', label: 'Ghee roast', price: 20 }, { id: 'cheese', label: 'Cheese', price: 25 }]
};

export const PLACES = [
  { id: 'desk-12', label: 'Desk 12', where: 'Floor 2 · Tower A', kind: 'desk' },
  { id: 'cabin-4', label: 'Cabin 4', where: 'Floor 3 · Tower A', kind: 'cabin' },
  { id: 'conf-b', label: 'Conference room B', where: 'Floor 3 · Tower A', kind: 'meeting' },
  { id: 'table-7', label: 'Table 7', where: 'Cafeteria', kind: 'table' }
];

export const MEAL_CREDIT_PER_DAY = 100;
export const TAX_RATE = 0.05; // confirm the GST rate with your CA before launch

export const ORDER_HISTORY = [
  { id: 'FH-2036', date: 'Yesterday, 1:05 PM', items: [['dosa', 1], ['chai', 1]], total: 89, mode: 'Desk delivery', rated: 5 },
  { id: 'FH-1988', date: 'Mon, 12:48 PM', items: [['thali', 1]], total: 126, mode: 'Pickup', rated: 4 },
  { id: 'FH-1931', date: 'Fri, 4:10 PM', items: [['samosa', 2], ['coffee', 2]], total: 116, mode: 'Desk delivery', rated: 0 },
  { id: 'FH-1874', date: 'Thu, 1:20 PM', items: [['biryani', 1], ['lime', 1]], total: 210, mode: 'Dine-in', rated: 5 }
];

export const GROUP_MEMBERS = [
  { name: 'Aparna', items: [['thali', 1]], paid: true },
  { name: 'Venkat', items: [['biryani', 1], ['lime', 1]], paid: false },
  { name: 'Sana', items: [['dosa', 1], ['coffee', 1]], paid: true }
];

export const CATERING_PACKAGES = [
  { id: 'tea', name: 'Tea & snacks', per: 60, desc: 'Masala chai or coffee, samosa, biscuits' },
  { id: 'lunch', name: 'Working lunch', per: 140, desc: 'Veg thali or biryani, sweet, buttermilk' },
  { id: 'party', name: 'Celebration', per: 120, desc: 'Cake slice, samosa, cool drink' }
];

export const MEETING_ROOMS = ['Conference room A · Floor 2', 'Conference room B · Floor 3', 'Board room · Floor 4', 'Cabin 4 · Floor 3'];

export const KITCHEN_TICKETS = [
  { no: 'FH-2041', type: 'Desk · F2 · D12', channel: 'App', secs: 260, items: [['Masala Dosa', 1, 'Dosa', 'Large · 3 chillies · +Ghee roast', 'Extra crispy, please'], ['Masala Chai', 2, 'Tea & Coffee', 'Less sugar', '']], allergy: '' },
  { no: 'FH-2042', type: 'Pickup', channel: 'App', secs: 410, items: [['Chicken Dum Biryani', 1, 'North Indian', 'Regular · raita', ''], ['Filter Coffee', 1, 'Tea & Coffee', 'Strong', '']], allergy: '' },
  { no: 'FH-2043', type: 'Dine-in · T7', channel: 'Table QR', secs: 95, items: [['Idli Vada', 2, 'Dosa', 'Extra sambar', ''], ['Masala Dosa', 1, 'Dosa', 'Mild', '']], allergy: 'NO PEANUTS' },
  { no: 'FH-2044', type: 'Desk · F3 · Cabin 4', channel: 'Corporate', secs: 640, items: [['Veg Thali', 3, 'North Indian', 'Roti instead of rice', 'Meeting at 1 PM']], allergy: '' },
  { no: 'C-118', type: 'Counter', channel: 'POS', secs: 40, items: [['Chilli Paneer', 1, 'Chinese', 'Medium spicy', ''], ['Veg Fried Rice', 1, 'Chinese', '', '']], allergy: '' },
  { no: 'FH-2045', type: 'Pickup', channel: 'App', secs: 180, items: [['Masala Dosa', 2, 'Dosa', 'Medium', ''], ['Masala Chai', 2, 'Tea & Coffee', '', '']], allergy: '' },
  { no: 'FH-2046', type: 'Desk · F2 · D30', channel: 'App', secs: 20, items: [['Samosa (2 pcs)', 2, 'Snacks', '', 'Pack chutney separately']], allergy: '' }
];

export const STATIONS = ['All', 'Dosa', 'North Indian', 'Chinese', 'Tea & Coffee', 'Snacks'];

export const RUNNER_ORDERS = [
  { no: 'FH-2039', where: 'Desk 18', name: 'Priya', items: '2 items', floor: 'Floor 2', code: '1194' },
  { no: 'FH-2041', where: 'Desk 12', name: 'Venu', items: '2 items', floor: 'Floor 2', code: '4827' },
  { no: 'FH-2046', where: 'Desk 30', name: 'Arjun', items: '1 item', floor: 'Floor 2', code: '5530' },
  { no: 'FH-2044', where: 'Cabin 4 · meeting', name: 'Sana', items: '3 thalis', floor: 'Floor 3', code: '7702' },
  { no: 'FH-2048', where: 'Desk 7', name: 'Kiran', items: '1 item', floor: 'Floor 3', code: '3318' },
  { no: 'FH-2049', where: 'Reception', name: 'Guest', items: '4 items', floor: 'Ground', code: '9021' }
];

export const STAFF = [
  { ini: 'LK', name: 'Lakshmi', role: 'Cashier', where: 'Counter 1', tint: '#FDBA4D', pin: '1111' },
  { ini: 'SR', name: 'Srinu', role: 'Head cook', where: 'Dosa station', tint: '#8FD3A8', pin: '2222' },
  { ini: 'MD', name: 'Mahesh', role: 'Cook', where: 'North Indian', tint: '#F4C08A', pin: '3333' },
  { ini: 'AN', name: 'Anil', role: 'Cook', where: 'Chinese', tint: '#CFE5D7', pin: '4444' },
  { ini: 'RV', name: 'Ravi', role: 'Runner', where: 'Floors 2–3', tint: '#E6E1F7', pin: '5555' },
  { ini: 'PD', name: 'Padma', role: 'Tea & coffee', where: 'Beverages', tint: '#FDE7BF', pin: '6666' },
  { ini: 'SK', name: 'Suresh', role: 'Shift manager', where: 'Floor', tint: '#F6DDB0', pin: '9999' }
];

export const ADMIN_ORDERS = [
  { no: 'FH-2044', cust: 'Sana · Brightpath', type: 'Desk · F3 · Cabin 4', ch: 'Corporate', status: 'Delayed', total: 378, time: '12:30', items: [['Veg Thali', 3, 360]], pay: 'Company credit ₹360 · Taxes ₹18' },
  { no: 'FH-2042', cust: 'Rahul', type: 'Pickup', ch: 'App', status: 'Preparing', total: 194, time: '12:34', items: [['Chicken Dum Biryani', 1, 160], ['Filter Coffee', 1, 25]], pay: 'UPI ₹194' },
  { no: 'FH-2041', cust: 'Venu · Sigmanix', type: 'Desk · F2 · D12', ch: 'App', status: 'Preparing', total: 116, time: '12:31', items: [['Masala Dosa', 1, 80], ['Masala Chai', 2, 30]], pay: 'Company credit ₹100 · UPI ₹16' },
  { no: 'FH-2043', cust: 'Table 7', type: 'Dine-in', ch: 'Table QR', status: 'Ready', total: 179, time: '12:39', items: [['Idli Vada', 2, 100], ['Masala Dosa', 1, 70]], pay: 'Pay at counter' },
  { no: 'C-118', cust: 'Walk-in', type: 'Counter', ch: 'POS', status: 'New', total: 210, time: '12:40', items: [['Chilli Paneer', 1, 110], ['Veg Fried Rice', 1, 90]], pay: 'Cash ₹210' },
  { no: 'FH-2039', cust: 'Priya', type: 'Desk · F2 · D18', ch: 'App', status: 'On floor run', total: 96, time: '12:22', items: [['Veg Fried Rice', 1, 90]], pay: 'UPI ₹96' },
  { no: 'FH-2036', cust: 'Arjun', type: 'Pickup', ch: 'App', status: 'Completed', total: 74, time: '12:10', items: [['Masala Dosa', 1, 70]], pay: 'UPI ₹74' },
  { no: 'FH-2031', cust: 'Kiran', type: 'Desk · F3 · D7', ch: 'App', status: 'Cancelled', total: 168, time: '11:58', items: [['Chicken Dum Biryani', 1, 160]], pay: 'Refunded to UPI' }
];

export const INVENTORY = [
  { name: 'Rice (sona masoori)', sup: 'Sri Lakshmi', qty: 42, par: 100, unit: 'kg' },
  { name: 'Dosa batter', sup: 'In-house', qty: 18, par: 30, unit: 'kg' },
  { name: 'Paneer', sup: 'Fresh Farm Dairy', qty: 2, par: 10, unit: 'kg' },
  { name: 'Milk', sup: 'Fresh Farm Dairy', qty: 24, par: 40, unit: 'L' },
  { name: 'Chicken', sup: 'Royal Poultry', qty: 9, par: 25, unit: 'kg' },
  { name: 'Onions', sup: 'Green Basket', qty: 30, par: 50, unit: 'kg' },
  { name: 'Tea leaves', sup: 'Sri Lakshmi', qty: 1.5, par: 5, unit: 'kg' },
  { name: 'Cooking oil', sup: 'Sri Lakshmi', qty: 28, par: 40, unit: 'L' }
];

export const COMPANIES = [
  { id: 'sgx', name: 'Sigmanix Tech', ini: 'SX', floor: 'Floors 2–3', emp: 64, spent: 118400, amount: 100, team: [['Training', 42600], ['Tech', 31800], ['Marketing', 24100], ['Founders office', 19900]], tint: '#FDBA4D' },
  { id: 'bp', name: 'Brightpath Analytics', ini: 'BA', floor: 'Floor 3', emp: 38, spent: 84250, amount: 120, team: [['Data', 38200], ['Sales', 26400], ['Ops', 19650]], tint: '#8FD3A8' },
  { id: 'kd', name: 'Kavya Design Studio', ini: 'KD', floor: 'Floor 4', emp: 12, spent: 18960, amount: 80, team: [['Design', 12100], ['Studio ops', 6860]], tint: '#F4C08A' },
  { id: 'nl', name: 'Northline Logistics', ini: 'NL', floor: 'Floor 1', emp: 51, spent: 102700, amount: 150, team: [['Dispatch', 48600], ['Support', 31900], ['Finance', 22200]], tint: '#CFE5D7' }
];

export const CATERING_REQUESTS = [
  { id: 'r1', title: 'Quarterly review · Conf room B', sub: '14 people · tea & snacks · Tue 4 PM', amt: 2240 },
  { id: 'r2', title: 'Client lunch · Cabin 4', sub: '6 people · veg thali · Wed 1 PM', amt: 864 },
  { id: 'r3', title: 'Team birthday · Floor 2 pantry', sub: '20 people · cake & samosa · Fri 5 PM', amt: 3100 }
];

export const DASH = {
  Today: { bars: [6, 14, 22, 18, 30, 96, 128, 74, 28, 34, 41, 20, 12, 5], kpi: ['412', '₹38,940', '7m 40s', '3.2%'], delta: ['+12% vs last Mon', '+9%', '−40s', '−0.8 pts'] },
  Week: { bars: [38, 80, 130, 104, 160, 520, 690, 410, 150, 190, 230, 120, 64, 30], kpi: ['2,286', '₹2.15 L', '7m 55s', '3.6%'], delta: ['+6% vs last week', '+5%', '−25s', '−0.4 pts'] },
  Month: { bars: [160, 340, 560, 470, 690, 2210, 2960, 1750, 640, 820, 990, 510, 270, 120], kpi: ['9,840', '₹9.3 L', '8m 05s', '4.1%'], delta: ['+18% vs Nov', '+15%', '−1m 10s', '−1.2 pts'] }
};
export const HOURS = ['8a', '9a', '10a', '11a', '12p', '1p', '2p', '3p', '4p', '5p', '6p', '7p', '8p', '9p'];

export const REPORTS = {
  October: { kpi: [['Revenue', '₹7.6 L'], ['Orders', '8,120'], ['Avg order', '₹94'], ['Repeat customers', '58%']], tax: ['₹7,23,800', '₹18,095', '₹18,095', '₹2,64,000', '8,120'] },
  November: { kpi: [['Revenue', '₹8.1 L'], ['Orders', '8,340'], ['Avg order', '₹97'], ['Repeat customers', '61%']], tax: ['₹7,71,400', '₹19,285', '₹19,285', '₹2,88,100', '8,340'] },
  December: { kpi: [['Revenue', '₹9.3 L'], ['Orders', '9,840'], ['Avg order', '₹95'], ['Repeat customers', '64%']], tax: ['₹8,85,700', '₹22,143', '₹22,143', '₹3,24,310', '9,840'] }
};

export const byId = id => MENU.find(m => m.id === id);

/* ------------------------------------------------------------------ */
/* Sign-in, roles and business rules shared by all three apps.         */
/* ------------------------------------------------------------------ */

// Which staff role may open which staff screen. A runner PIN must never open the cash POS.
export const ROLE_SCREENS = {
  'Cashier': ['pos', 'display'],
  'Head cook': ['kitchen', 'display'],
  'Cook': ['kitchen', 'display'],
  'Tea & coffee': ['kitchen', 'display'],
  'Runner': ['runner', 'display'],
  'Shift manager': ['kitchen', 'pos', 'runner', 'display']
};
export const MANAGER_ROLES = ['Shift manager'];
export const canOpenScreen = (staff, screen) => !!staff && (ROLE_SCREENS[staff.role] || []).includes(screen);
export const staffByPin = pin => STAFF.find(s => s.pin === pin && !s.inactive);
// Weak PINs are refused when an admin creates or resets a staff PIN.
export const WEAK_PINS = ['0000', '1234', '4321', '1212', '2580', '0852'];
export function pinProblem(pin, others = []) {
  if (!/^\d{4}$/.test(pin)) return 'PIN must be 4 digits';
  if (WEAK_PINS.includes(pin) || /^(\d)\1{3}$/.test(pin)) return 'Too easy to guess. Pick another PIN';
  if (others.includes(pin)) return 'Another staff member already uses this PIN';
  return '';
}

// Approved admin portal users. Anyone else is refused at sign-in.
// role: 'admin' (everything), 'manager' (day-to-day, no settings or staff PINs), 'company' (HR/finance for one company)
export const ADMIN_USERS = [
  { email: 'venu@sigmanix.com', name: 'Venu', role: 'admin', title: 'Cafeteria admin' },
  { email: 'suresh@sigmanix.com', name: 'Suresh', role: 'manager', title: 'Cafeteria manager' },
  { email: 'hr@brightpath.in', name: 'Meera', role: 'company', company: 'bp', title: 'HR · Brightpath Analytics' },
  { email: 'finance@sigmanix.com', name: 'Rohit', role: 'company', company: 'sgx', title: 'Finance · Sigmanix Tech' }
];
export const ADMIN_ROLE_SECTIONS = {
  admin: ['dashboard', 'orders', 'complaints', 'menu', 'inventory', 'staff', 'corporate', 'passes', 'reports', 'settings'],
  manager: ['dashboard', 'orders', 'complaints', 'menu', 'inventory', 'staff', 'passes', 'reports'],
  company: ['company', 'employees', 'approvals', 'invoices']
};

// Company e-mail domains. A customer who verifies a work e-mail on one of these gets that company's meal credit.
export const COMPANY_DOMAINS = { 'sigmanix.com': 'sgx', 'brightpath.in': 'bp', 'kavyadesign.in': 'kd', 'northline.co.in': 'nl' };
export const companyForEmail = email => COMPANIES.find(c => c.id === COMPANY_DOMAINS[(email.split('@')[1] || '').toLowerCase()] && c.active !== false);
// Meal credit for one customer: none if HR paused them or the company account is off.
export function companyForUser(user) {
  if (!user || !user.companyId) return null;
  const c = COMPANIES.find(x => x.id === user.companyId);
  if (!c || c.active === false) return null;
  const listed = user.email && (COMPANY_EMPLOYEES[c.id] || []).find(e => e[1].toLowerCase() === user.email.toLowerCase());
  if (listed && !listed[3]) return null;
  return c;
}

// Customers the demo already knows. Any other number is a new user and goes through sign-up.
export const KNOWN_CUSTOMERS = {
  '9876543210': { name: 'Venu', email: 'venu@sigmanix.com', companyId: 'sgx' },
  '9000000001': { name: 'Aparna', email: 'aparna@brightpath.in', companyId: 'bp' },
  '9000000002': { name: 'Kiran', email: '', companyId: null }
};

export const COMPANY_EMPLOYEES = {
  sgx: [['Venu', 'venu@sigmanix.com', 'Tech', true], ['Sana', 'sana@sigmanix.com', 'Training', true], ['Arjun', 'arjun@sigmanix.com', 'Tech', true], ['Priya', 'priya@sigmanix.com', 'Marketing', true], ['Kiran', 'kiran@sigmanix.com', 'Founders office', false]],
  bp: [['Aparna', 'aparna@brightpath.in', 'Data', true], ['Rahul', 'rahul@brightpath.in', 'Sales', true], ['Sana', 'sana@brightpath.in', 'Ops', true]],
  kd: [['Kavya', 'kavya@kavyadesign.in', 'Design', true]],
  nl: [['Ramesh', 'ramesh@northline.co.in', 'Dispatch', true], ['Divya', 'divya@northline.co.in', 'Finance', true]]
};

// Opening hours (24h clock). Ordering, slots and meal credit follow these.
export const MEAL_WINDOWS = [
  { id: 'Breakfast', from: 8 * 60, to: 10 * 60 + 30 },
  { id: 'Lunch', from: 11 * 60 + 30, to: 15 * 60 },
  { id: 'Snacks', from: 15 * 60 + 30, to: 18 * 60 + 30 },
  { id: 'Dinner', from: 19 * 60, to: 21 * 60 + 30 }
];
export const CREDIT_WINDOWS = ['Lunch', 'Snacks'];
const mins = d => d.getHours() * 60 + d.getMinutes();
export const currentWindow = (d = new Date()) => MEAL_WINDOWS.find(w => mins(d) >= w.from && mins(d) < w.to) || null;
export const nextWindow = (d = new Date()) => MEAL_WINDOWS.find(w => w.from > mins(d)) || MEAL_WINDOWS[0];
export const fmtMins = m => { const h = Math.floor(m / 60), mm = m % 60; return `${((h + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

// Settings the admin can change. @foodhub/api keeps these in step with the admin portal.
export const LIVE = { runEvery: 15, maxPer15: 40, toggles: { desk: true, express: true, preorder: true, guest: true, whatsapp: true, sms: false } };

// Floor runs leave every 15 minutes (admin setting); an order needs at least 15 minutes to cook and pack.
export const FLOOR_RUN_EVERY = 15;
export function floorRunSlots(d = new Date(), count = 3) {
  // Returns [{ at: minutes after midnight, tomorrow: bool, window }]
  const out = [];
  const every = LIVE.runEvery || FLOOR_RUN_EVERY;
  let t = Math.ceil((mins(d) + 15) / every) * every, tomorrow = false, guard = 0;
  while (out.length < count && guard++ < 200) {
    const w = MEAL_WINDOWS.find(x => t >= x.from && t < x.to);
    if (w) { out.push({ at: t, tomorrow, window: w.id }); t += every; continue; }
    const n = MEAL_WINDOWS.find(x => x.from > t);
    if (n) t = n.from + 15; else { tomorrow = true; t = MEAL_WINDOWS[0].from + 15; }
  }
  return out;
}
export const windowAt = m => (MEAL_WINDOWS.find(x => m >= x.from && m < x.to) || {}).id || null;
export const todayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const tomorrowKey = () => todayKey(new Date(Date.now() + 864e5));

// Stock rules: a dish is orderable only while it is live and under its daily limit.
export const remaining = m => Math.max(0, m.limit - m.sold);
// m.off is set when the admin takes a dish off the menu or the kitchen marks it sold out.
export const isAvailable = (m, off = {}) => !!m && !m.off && !off[m.id] && remaining(m) > 0;

// Catering rules
export const CATERING_RULES = { minPeople: 4, maxPeople: 200, leadHours: 3, approvalAbove: 1500 };

// GSTIN: 2-digit state + PAN + entity + Z + checksum
export const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const FSSAI_RE = /^\d{14}$/;

// Dish names in the menu languages
export const DISH_I18N = {
  dosa: ['మసాలా దోశ', 'मसाला डोसा'], thali: ['వెజ్ థాలీ', 'वेज थाली'], biryani: ['చికెన్ దమ్ బిర్యానీ', 'चिकन दम बिरयानी'],
  vbiryani: ['వెజ్ దమ్ బిర్యానీ', 'वेज दम बिरयानी'], idli: ['ఇడ్లీ వడ', 'इडली वडा'], friedrice: ['వెజ్ ఫ్రైడ్ రైస్', 'वेज फ्राइड राइस'],
  paneer: ['చిల్లీ పనీర్', 'चिली पनीर'], samosa: ['సమోసా (2)', 'समोसा (2)'], bajji: ['మిర్చి బజ్జీ', 'मिर्ची बज्जी'],
  chai: ['మసాలా చాయ్', 'मसाला चाय'], coffee: ['ఫిల్టర్ కాఫీ', 'फ़िल्टर कॉफ़ी'], lime: ['ఫ్రెష్ లైమ్ సోడా', 'फ्रेश लाइम सोडा']
};
export const dishName = (m, lang) => (lang === 'తెలుగు' ? DISH_I18N[m.id]?.[0] : lang === 'हिंदी' ? DISH_I18N[m.id]?.[1] : null) || m.name;

// Dishes that are not Jain-friendly (onion, garlic, root vegetables)
export const NOT_JAIN = ['dosa', 'thali', 'biryani', 'vbiryani', 'friedrice', 'paneer', 'samosa', 'bajji'];
export const HAS_ONION_GARLIC = ['dosa', 'thali', 'biryani', 'vbiryani', 'friedrice', 'paneer', 'samosa'];

export const RUNNERS = ['Ravi', 'Kiran (relief)', 'Suresh (manager)'];
export const TABLES = Array.from({ length: 12 }, (_, i) => ({ id: 'table-' + (i + 1), label: 'Table ' + (i + 1), seats: i < 8 ? 4 : 6 }));

export const newDeliveryCode = () => String(Math.floor(1000 + Math.random() * 9000));

/* ------------------------------------------------------------------ */
/* Company meal credit: one shared ledger for every channel.           */
/* ------------------------------------------------------------------ */
// Ledger entry, one per order or counter bill that used credit:
//   { order, who, companyId, day, window, amount, at, by: 'app' | 'group' | 'counter' }
// The daily allowance belongs to the employee's verified work e-mail (HR gives credit per e-mail), so two phone
// numbers linked to one e-mail share one allowance. Accounts with no e-mail fall back to the phone number.
export const creditWho = ({ email, phone } = {}) => (email ? 'e:' + email.trim().toLowerCase() : 'p:' + localPhone(phone));
export const creditUsedOn = (ledger, who, day = todayKey()) => (ledger || []).filter(e => e.who === who && e.day === day).reduce((s, e) => s + e.amount, 0);
export const creditLeftFor = (ledger, company, who, day = todayKey()) => (company ? Math.max(0, company.amount - creditUsedOn(ledger, who, day)) : 0);
export const creditWindows = company => company?.windows || CREDIT_WINDOWS;

// How much credit one order may use, or why none. Used by the screens (to show it) and by the API (to enforce it).
export function creditCheck(ledger, { company, who, day = todayKey(), window, amount }) {
  const no = why => ({ amount: 0, left: company ? creditLeftFor(ledger, company, who, day) : 0, why });
  if (!company) return no('No company meal credit on this account');
  const wins = creditWindows(company);
  if (!window || !wins.includes(window)) return no(`${company.name} credit works for ${wins.join(' and ').toLowerCase()} only`);
  const left = creditLeftFor(ledger, company, who, day);
  if (!left) return no(`No meal credit left ${day === todayKey() ? 'today' : 'that day'}`);
  if (!(amount > 0)) return no('Nothing to pay');
  return { amount: Math.min(left, amount), left, why: '' };
}

/* ------------------------------------------------------------------ */
/* Meal pass: a prepaid monthly plan the customer buys for themselves. */
/* ------------------------------------------------------------------ */
// An order in a meal time the pass covers uses one meal from it, up to that meal's value (cap); the customer pays
// the rest. At most one pass meal per meal time per day. Company meal credit is used first, then the pass.
// slots: meal time -> { meals in the pass, value each meal covers }. The admin portal edits plans and rules.
export const MEAL_PLANS = [
  { id: 'lunch12', name: 'Lunch Pass 12', price: 1350, days: 30, slots: { Lunch: { meals: 12, cap: 120 } }, blurb: 'For hybrid weeks: about 3 office days a week', active: true },
  { id: 'lunch20', name: 'Lunch Pass 20', price: 2200, days: 30, slots: { Lunch: { meals: 20, cap: 120 } }, blurb: 'Lunch on every working day of the month', tag: 'Most popular', active: true },
  { id: 'lunchsnack', name: 'Lunch + Snacks', price: 2900, days: 30, slots: { Lunch: { meals: 20, cap: 120 }, Snacks: { meals: 20, cap: 50 } }, blurb: 'Lunch and an evening snack on every working day', active: true }
];
// pauseDays: days a customer may pause in one pass (the pass ends that much later).
// refundUnused: cancelling refunds the value of the meals not yet used. renewDays: renewal opens this many days before the end.
export const PASS_RULES = { pauseDays: 5, refundUnused: true, renewDays: 3 };

export const localPhone = p => String(p || '').replace(/^\+91/, '');
export const addDays = (key, n) => { const d = new Date(key + 'T12:00:00'); d.setDate(d.getDate() + n); return todayKey(d); };
export const fmtDay = key => new Date(key + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
export const planMeals = p => Object.values(p.slots).reduce((s, x) => s + x.meals, 0);
export const planValue = p => Object.values(p.slots).reduce((s, x) => s + x.meals * x.cap, 0);

// A pass keeps its own copy of the plan (price, days, slots), so later plan edits only change new passes.
export const passEnd = p => addDays(p.start, p.days - 1 + (p.paused || []).length);
export const passUsed = (p, win) => (p.used || []).filter(u => !win || u.window === win).length;
export const passLeft = (p, win) => (win ? Math.max(0, (p.slots[win]?.meals || 0) - passUsed(p, win)) : Object.keys(p.slots).reduce((s, w) => s + passLeft(p, w), 0));
export const passLeftValue = p => Object.keys(p.slots).reduce((s, w) => s + passLeft(p, w) * p.slots[w].cap, 0);
export const passDaysLeft = (p, day = todayKey()) => Math.max(0, Math.round((new Date(passEnd(p) + 'T12:00:00') - new Date(day + 'T12:00:00')) / 864e5) + 1);

export function passStatus(p, day = todayKey()) {
  if (p.status === 'cancelled') return 'Cancelled';
  if (day < p.start) return 'Starts soon';
  if (day > passEnd(p)) return 'Expired';
  if (!passLeft(p)) return 'Used up';
  if ((p.paused || []).includes(day)) return 'Paused today';
  return 'Active';
}

// A customer's passes, newest first, and the one that counts today (or the next one, if none is running).
export const passesOf = (list, phone) => (list || []).filter(p => p.phone === localPhone(phone)).sort((a, b) => b.bought - a.bought);
export function currentPass(list, phone, day = todayKey()) {
  const mine = passesOf(list, phone).filter(p => p.status !== 'cancelled');
  return mine.find(p => p.start <= day && day <= passEnd(p)) || mine.find(p => p.start > day) || null;
}
export const nextPass = (list, phone, day = todayKey()) => passesOf(list, phone).find(p => p.status !== 'cancelled' && p.start > day) || null;

// How much of one order (after company credit) a pass pays, or why it cannot be used.
export function passCover(p, { day = todayKey(), window, amount }) {
  const no = why => ({ amount: 0, why });
  if (!p) return no('No meal pass');
  const st = passStatus(p, day);
  if (st === 'Starts soon') return no(`Your pass starts on ${fmtDay(p.start)}`);
  if (st === 'Expired' || st === 'Cancelled') return no('Your pass has ended');
  if ((p.paused || []).includes(day)) return no(`You paused your pass on ${fmtDay(day)}`);
  if (!window) return no('No meal time is open right now');
  if (!p.slots[window]) return no(`Your pass covers ${Object.keys(p.slots).join(' and ').toLowerCase()} only`);
  if (!passLeft(p, window)) return no(`No ${window.toLowerCase()} meals left on your pass`);
  if ((p.used || []).some(u => u.day === day && u.window === window)) return no(`Pass already used for ${window.toLowerCase()} ${day === todayKey() ? 'today' : 'that day'}`);
  if (amount <= 0) return no('Nothing left to pay');
  return { amount: Math.min(p.slots[window].cap, amount), why: '' };
}

// Pausing: from tomorrow, inside the pass, not on a day already used, and not when the next pass is already bought.
export function pauseProblem(p, day, list, rules = PASS_RULES) {
  if (day <= todayKey()) return 'You can pause from tomorrow onwards';
  if (day < p.start || day > passEnd(p)) return 'That day is outside your pass';
  if ((p.used || []).some(u => u.day === day)) return 'You already ordered with the pass that day';
  if ((p.paused || []).length >= rules.pauseDays) return `You can pause up to ${rules.pauseDays} days in one pass`;
  if (nextPass(list, p.phone)) return 'Your next pass is already bought, so this one cannot be moved';
  return '';
}
// Renewal opens a few days before the end, or straight away once the meals are used up.
export function canRenew(p, rules = PASS_RULES, day = todayKey()) {
  if (!p || ['Expired', 'Cancelled', 'Used up'].includes(passStatus(p, day))) return true;
  return passStatus(p, day) !== 'Starts soon' && passDaysLeft(p, day) <= rules.renewDays;
}
// A renewal starts the day after the running pass ends; a new pass starts today.
export const renewStart = (p, day = todayKey()) => (p && ['Active', 'Paused today'].includes(passStatus(p, day)) ? addDays(passEnd(p), 1) : day);
// Refund when a pass is cancelled: all of it before it starts, else the value of the unused meals.
export function passRefund(p, rules = PASS_RULES, day = todayKey()) {
  if (p.status === 'cancelled' || ['Expired', 'Used up'].includes(passStatus(p, day))) return 0;
  if (day < p.start) return p.price;
  if (!rules.refundUnused) return 0;
  return Math.round(p.price * passLeftValue(p) / planValue(p));
}
