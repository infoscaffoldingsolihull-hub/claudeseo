// ORDER PIPELINE (pure; used by kiosks, drive-thru, phone app, counter, companion phone).
// create -> paid -> received -> preparing -> ready -> (out-to-car | at-counter) -> delivered
export const STATUSES = ['created', 'paid', 'received', 'preparing', 'ready', 'out-to-car', 'at-counter', 'delivered', 'cancelled'];
export const PAYMENTS = ['Card', 'Raast QR', 'Fuelink', 'DIGICASH', 'Cash at window'];
export const CHANNELS = ['kiosk', 'in-lane-kiosk', 'drive-thru', 'app', 'counter', 'companion'];

export function createOrderBook({ now = () => 0, emit = () => {}, startNo = 41 } = {}) {
  const orders = [];
  let no = startNo;
  const book = {
    orders,
    create({ channel = 'kiosk', items = [], plate = null, bay = null, customer = 'Guest', deliverTo = plate ? 'car' : 'counter' } = {}) {
      if (!CHANNELS.includes(channel)) throw new Error('bad channel');
      if (!items.length) throw new Error('empty order');
      const total = items.reduce((s, i) => s + i.price * (i.qty || 1), 0);
      const prep = Math.max(...items.map((i) => i.prep || 60));
      const o = { id: `O${++no}`, no, channel, items, plate, bay, customer, deliverTo, total, status: 'created', payment: null, created: now(), eta: prep + (deliverTo === 'car' ? 45 : 0), history: [['created', now()]], prep };
      orders.push(o); emit('order:placed', o); return o;
    },
    pay(id, method) {
      const o = book.get(id); if (!o || o.status !== 'created') return false;
      if (!PAYMENTS.includes(method)) throw new Error('bad payment');
      o.payment = method; book.set(o, 'paid'); book.set(o, 'received'); return true;
    },
    set(o, status) {
      const order = typeof o === 'string' ? book.get(o) : o;
      const from = STATUSES.indexOf(order.status), to = STATUSES.indexOf(status);
      const legal = status === 'cancelled' || to > from || (status === 'at-counter' && order.status === 'ready');
      if (!legal) return false;
      if (status === 'out-to-car' && order.deliverTo !== 'car') return false;
      if (status === 'at-counter' && order.deliverTo !== 'counter') return false;
      order.status = status; order.history.push([status, now()]);
      emit('order:status', order); if (status === 'delivered') emit('order:delivered', order);
      return true;
    },
    get: (id) => orders.find((o) => o.id === id),
    active: () => orders.filter((o) => !['delivered', 'cancelled'].includes(o.status)),
    /** Auto-advance by simulated kitchen time (used when no NPC worker claims the job). */
    tick() {
      const t = now();
      for (const o of book.active()) {
        const age = t - o.created;
        if (o.status === 'received' && age > 3) book.set(o, 'preparing');
        else if (o.status === 'preparing' && age > o.prep) book.set(o, 'ready');
      }
    },
    etaLeft(o) { return Math.max(0, Math.round(o.eta - (now() - o.created))); },
  };
  return book;
}
