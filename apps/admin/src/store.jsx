import React, { createContext, useContext, useCallback, useMemo } from 'react';
import { usePersisted } from '@foodhub/ui';
import { INVENTORY } from '@foodhub/data';
import { SEEDS, useBoard, useShared, adminOrder, resetDemo } from '@foodhub/api';

// Everything the admin portal can change. Saved in this browser until the API is connected.
const Ctx = createContext(null);
const P = 'foodhub.admin.';
// Menu, staff, companies, employees, catering, settings and admins are shared with the customer and staff apps.
const seed = {
  menu: SEEDS.menu,
  inventory: () => INVENTORY.map(i => ({ ...i, po: null })),
  staff: SEEDS.staff,
  companies: SEEDS.companies,
  employees: SEEDS.employees,
  catering: SEEDS.catering,
  wastage: () => [{ type: 'Cooked, not sold', kg: 6.4 }, { type: 'Expired stock', kg: 2.1 }, { type: 'Plate returns', kg: 3.8 }],
  settings: SEEDS.settings,
  admins: SEEDS.admins,
  plans: SEEDS.plans,
  passRules: SEEDS.passRules,
  invoices: () => ({ 'nl-Nov': 'Paid', 'sgx-Nov': 'Paid', 'bp-Nov': 'Paid', 'kd-Nov': 'Paid', 'sgx-Oct': 'Paid', 'bp-Oct': 'Paid' }),
  audit: () => []
};

export function AdminStore({ user, children }) {
  const st = {};
  for (const k of Object.keys(seed)) {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    const [v, set] = usePersisted(P + k, seed[k]);
    st[k] = v; st['set' + k[0].toUpperCase() + k.slice(1)] = set;
  }
  const { setAudit } = st;
  const log = useCallback(text => setAudit(a => [{ at: Date.now(), who: user?.name || 'system', text }, ...a].slice(0, 200)), [setAudit, user]);
  const reset = () => { resetDemo(); window.location.reload(); };

  // Orders are the live order board shared with the kitchen, counter, runners and customers.
  const [board, updateBoard] = useBoard();
  const orders = useMemo(() => [...board.tickets].sort((a, b) => b.createdAt - a.createdAt).map(adminOrder), [board]);
  const setOrders = useCallback(fn => {
    const next = fn(orders);
    updateBoard(b => ({
      ...b,
      tickets: b.tickets.map(t => {
        const n = next.find(x => x.no === t.no);
        if (!n) return t;
        const was = adminOrder(t);
        const patch = { refunded: n.refunded, history: n.history, runner: n.runner };
        if (n.status !== was.status) {
          if (n.status === 'Cancelled') patch.status = 'cancelled';
          if (n.status === 'Delayed') patch.delayed = true;
        }
        return { ...t, ...patch };
      })
    }));
  }, [orders, updateBoard]);

  // Menu with today's live sales (app orders and counter bills) and the kitchen's sold-out list.
  const [soldDelta] = useShared('sold');
  const [complaints, setComplaints] = useShared('complaints');
  const [passes] = useShared('passes'); // changed through the API (cancel, refund) so the rules are checked
  const d = id => (soldDelta || {})[id] || 0;
  const menu = useMemo(() => st.menu.map(m => ({ ...m, sold: (m.sold || 0) + d(m.id), kitchenOff: board.soldOut.includes(m.id) })), [st.menu, soldDelta, board.soldOut]); // eslint-disable-line react-hooks/exhaustive-deps
  const setMenu = useCallback(fn => st.setMenu(cur => {
    const live = cur.map(m => ({ ...m, sold: (m.sold || 0) + d(m.id) }));
    const next = typeof fn === 'function' ? fn(live) : fn;
    return next.map(({ kitchenOff, ...m }) => ({ ...m, sold: (m.sold || 0) - d(m.id) })); // eslint-disable-line no-unused-vars
  }), [st.setMenu, soldDelta]); // eslint-disable-line react-hooks/exhaustive-deps

  return <Ctx.Provider value={{ ...st, menu, setMenu, orders, setOrders, board, updateBoard, complaints, setComplaints, passes, log, reset, user }}>{children}</Ctx.Provider>;
}

export const useAdmin = () => useContext(Ctx);

export const can = (user, action) => {
  const r = user?.role;
  const rules = {
    editPrices: ['admin'], editLimits: ['admin', 'manager'], addDish: ['admin'],
    manageStaff: ['admin'], toggleDuty: ['admin', 'manager'],
    refundAny: ['admin'], refundSmall: ['admin', 'manager'], cancelOrder: ['admin', 'manager'],
    receiveStock: ['admin', 'manager'], settings: ['admin'], corporate: ['admin'], managePasses: ['admin']
  };
  return (rules[action] || []).includes(r);
};
export const REFUND_LIMIT_MANAGER = 500;
